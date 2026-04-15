from __future__ import annotations

import math
from pathlib import Path

import numpy as np
import pandas as pd

from .market_structure import compute_atr

# ── Load trained model if available ──────────────────────────────────────────
_MODEL_DIR = Path(__file__).resolve().parents[1] / "models"
_trained_model = None
_trained_scaler = None

try:
    import joblib
    if (_MODEL_DIR / "signal_model.pkl").exists():
        _trained_model = joblib.load(_MODEL_DIR / "signal_model.pkl")
        _trained_scaler = joblib.load(_MODEL_DIR / "scaler.pkl")
        print(f"[ML] Loaded trained model from {_MODEL_DIR}")
except Exception as _e:
    print(f"[ML] No trained model found — using rule-based engine ({_e})")


# ─────────────────────────────────────────────────────────────────────────────
# Technical Indicator Library
# ─────────────────────────────────────────────────────────────────────────────

def _rsi(series: pd.Series, window: int = 14) -> pd.Series:
    delta = series.diff()
    gain = delta.clip(lower=0).rolling(window, min_periods=1).mean()
    loss = -delta.clip(upper=0).rolling(window, min_periods=1).mean()
    rs = gain / loss.replace(0, np.nan)
    return (100 - (100 / (1 + rs))).fillna(50)


def _macd(series: pd.Series) -> tuple[pd.Series, pd.Series, pd.Series]:
    """Returns (macd_line, signal_line, histogram)."""
    ema12 = series.ewm(span=12, adjust=False).mean()
    ema26 = series.ewm(span=26, adjust=False).mean()
    macd_line = ema12 - ema26
    signal = macd_line.ewm(span=9, adjust=False).mean()
    hist = macd_line - signal
    return macd_line, signal, hist


def _bollinger_bands(series: pd.Series, window: int = 20, num_std: float = 2.0) -> tuple[pd.Series, pd.Series, pd.Series]:
    """Returns (upper, mid, lower)."""
    mid = series.rolling(window, min_periods=1).mean()
    std = series.rolling(window, min_periods=1).std().fillna(0)
    return mid + num_std * std, mid, mid - num_std * std


def _williams_r(df: pd.DataFrame, window: int = 14) -> pd.Series:
    high_max = df["high"].rolling(window, min_periods=1).max()
    low_min = df["low"].rolling(window, min_periods=1).min()
    wr = -100 * (high_max - df["close"]) / (high_max - low_min).replace(0, np.nan)
    return wr.fillna(-50)


def _cci(df: pd.DataFrame, window: int = 20) -> pd.Series:
    tp = (df["high"] + df["low"] + df["close"]) / 3
    rolling_mean = tp.rolling(window, min_periods=1).mean()
    rolling_mad = tp.rolling(window, min_periods=1).apply(lambda x: np.mean(np.abs(x - x.mean())), raw=True)
    return ((tp - rolling_mean) / (0.015 * rolling_mad.replace(0, np.nan))).fillna(0)


def _zscore(series: pd.Series, window: int = 20) -> pd.Series:
    mean = series.rolling(window, min_periods=1).mean()
    std = series.rolling(window, min_periods=1).std().replace(0, np.nan)
    return ((series - mean) / std).fillna(0)


def _stochastic(df: pd.DataFrame, k_window: int = 14, d_window: int = 3) -> tuple[pd.Series, pd.Series]:
    low_min = df["low"].rolling(k_window, min_periods=1).min()
    high_max = df["high"].rolling(k_window, min_periods=1).max()
    k = 100 * (df["close"] - low_min) / (high_max - low_min).replace(0, np.nan)
    k = k.fillna(50)
    d = k.rolling(d_window, min_periods=1).mean()
    return k, d


def _volume_trend(volume: pd.Series, window: int = 10) -> float:
    """Positive = rising volume, negative = falling."""
    if len(volume) < window:
        return 0.0
    recent = volume.iloc[-window:]
    slope = np.polyfit(range(len(recent)), recent.values, 1)[0]
    mean_vol = recent.mean()
    return float(np.clip(slope / max(mean_vol, 1), -1, 1))


def _price_position_in_range(close: float, high_20: float, low_20: float) -> float:
    """0 = at 20-bar low, 1 = at 20-bar high."""
    rng = high_20 - low_20
    if rng < 1e-8:
        return 0.5
    return (close - low_20) / rng


# ─────────────────────────────────────────────────────────────────────────────
# SMC context helpers
# ─────────────────────────────────────────────────────────────────────────────

def _recent_sweep_bias(liquidity: dict) -> float:
    sweeps = liquidity.get("sweeps", [])
    if not sweeps:
        return 0.0
    latest = sweeps[-1]
    strength = min(float(latest.get("strength", 1.0)), 3.0) / 3.0
    return (0.9 + strength * 0.1) if latest["direction"] == "bullish" else -(0.9 + strength * 0.1)


def _zone_bias(
    close: float,
    zones: list[dict],
    direction_key: str,
    low_key: str = "zone_low",
    high_key: str = "zone_high",
) -> float:
    if not zones:
        return 0.0
    for zone in reversed(zones):
        if zone[low_key] <= close <= zone[high_key]:
            direction = zone[direction_key]
            score_mult = min(float(zone.get("score", zone.get("strength", 60))) / 60, 1.5)
            base = 0.95 * score_mult
            return base if direction in {"bullish", "demand"} else -base
    nearest = min(
        zones,
        key=lambda item: min(abs(close - item[low_key]), abs(close - item[high_key])),
    )
    direction = nearest[direction_key]
    return 0.32 if direction in {"bullish", "demand"} else -0.32


def _choch_bias(structure: dict) -> float:
    """Give extra weight to a recent CHOCH — signals trend reversal."""
    events = structure.get("events", [])
    if not events:
        return 0.0
    last = events[-1]
    if last["type"] == "CHOCH":
        return 0.7 if last["direction"] == "bullish" else -0.7
    return 0.0


def _multi_ob_confluence(close: float, order_blocks: list[dict]) -> float:
    """Score rises if price sits inside multiple aligned OBs."""
    bull_inside = sum(
        1 for ob in order_blocks
        if ob["direction"] == "bullish" and ob["zone_low"] <= close <= ob["zone_high"]
    )
    bear_inside = sum(
        1 for ob in order_blocks
        if ob["direction"] == "bearish" and ob["zone_low"] <= close <= ob["zone_high"]
    )
    return (bull_inside - bear_inside) * 0.3


# ─────────────────────────────────────────────────────────────────────────────
# Main prediction function
# ─────────────────────────────────────────────────────────────────────────────

def predict_direction(
    df: pd.DataFrame,
    structure: dict,
    liquidity: dict,
    order_blocks: list[dict],
    gaps: list[dict],
    session_summary: dict,
) -> dict:
    frame = df.copy()

    # Core EMAs
    frame["ema_fast"] = frame["close"].ewm(span=9, adjust=False).mean()
    frame["ema_slow"] = frame["close"].ewm(span=21, adjust=False).mean()
    frame["ema_50"] = frame["close"].ewm(span=50, adjust=False).mean()
    frame["ema_200"] = frame["close"].ewm(span=200, adjust=False).mean()

    # Momentum
    frame["returns_5"] = frame["close"].pct_change(5)
    frame["returns_20"] = frame["close"].pct_change(20)
    frame["range"] = frame["high"] - frame["low"]

    # RSI
    frame["rsi"] = _rsi(frame["close"])

    # MACD
    macd_line, macd_signal, macd_hist = _macd(frame["close"])
    frame["macd_hist"] = macd_hist

    # Bollinger Bands
    bb_upper, bb_mid, bb_lower = _bollinger_bands(frame["close"])
    frame["bb_upper"] = bb_upper
    frame["bb_lower"] = bb_lower
    frame["bb_pct"] = (frame["close"] - bb_lower) / (bb_upper - bb_lower + 1e-8)

    # Williams %R
    frame["williams_r"] = _williams_r(frame)

    # CCI
    frame["cci"] = _cci(frame)

    # Stochastic
    stoch_k, stoch_d = _stochastic(frame)
    frame["stoch_k"] = stoch_k
    frame["stoch_d"] = stoch_d

    # 20-bar range
    frame["high_20"] = frame["high"].rolling(20, min_periods=1).max()
    frame["low_20"] = frame["low"].rolling(20, min_periods=1).min()

    atr = compute_atr(frame)
    latest = frame.iloc[-1]
    close = float(latest["close"])
    atr_latest = max(float(atr.iloc[-1]), 0.0001)

    # ── Primary features ──────────────────────────────────────────────────────
    ema_spread = (float(latest["ema_fast"] - latest["ema_slow"])) / close
    ema_50_bias = (close - float(latest["ema_50"])) / close          # above = bullish
    ema_200_bias = (close - float(latest["ema_200"])) / close        # golden/death cross proxy

    momentum = float(latest["returns_5"]) + float(latest["returns_20"]) * 0.5
    rsi_val = float(latest["rsi"])
    rsi_bias = (rsi_val - 50) / 50
    rsi_extreme = -0.3 if rsi_val > 78 else (0.3 if rsi_val < 22 else 0.0)  # mean-reversion push

    macd_signal_val = float(latest["macd_hist"]) / (atr_latest * 0.5)  # normalise
    macd_signal_val = float(np.clip(macd_signal_val, -2, 2))

    bb_pct = float(latest["bb_pct"])  # 0 = lower band, 1 = upper band
    bb_bias = bb_pct - 0.5  # negative = lower half (bearish space)

    wr_val = float(latest["williams_r"])
    wr_bias = -(wr_val + 50) / 50  # WR ranges -100..0; near 0 = overbought

    cci_val = float(latest["cci"])
    cci_bias = float(np.clip(cci_val / 100, -2, 2))

    stoch_bias = (float(latest["stoch_k"]) - 50) / 50
    vol_trend = _volume_trend(frame["volume"])
    volatility_regime = min(2.0, float(latest["range"]) / atr_latest)
    volume_z = float(np.clip(_zscore(frame["volume"]).iloc[-1], -2, 2))
    price_position = _price_position_in_range(close, float(latest["high_20"]), float(latest["low_20"])) - 0.5

    # ── SMC features ─────────────────────────────────────────────────────────
    structure_bias = 0.9 if structure["trend"] == "bullish" else (-0.9 if structure["trend"] == "bearish" else 0.0)
    choch_bias = _choch_bias(structure)
    sweep_bias = _recent_sweep_bias(liquidity)
    ob_bias = _zone_bias(close, order_blocks, "direction")
    ob_confluence = _multi_ob_confluence(close, order_blocks)
    gap_bias = _zone_bias(close, gaps, "direction", low_key="zone_low", high_key="zone_high")
    session_bias = 0.3 if session_summary["institutional_window"] else -0.05
    kill_zone_boost = 0.2 if session_summary.get("kill_zone") else 0.0

    # ── Weighted scoring ──────────────────────────────────────────────────────
    feature_weights = {
        "ema_spread":       2.2,
        "ema_50_bias":      1.2,
        "ema_200_bias":     0.8,
        "momentum":         2.8,
        "rsi_bias":         1.0,
        "rsi_extreme":      0.8,
        "macd_signal":      1.4,
        "bb_bias":          0.7,
        "wr_bias":          0.6,
        "cci_bias":         0.5,
        "stoch_bias":       0.6,
        "vol_trend":        0.5,
        "price_position":   0.4,
        "structure_bias":   1.8,
        "choch_bias":       1.2,
        "sweep_bias":       1.5,
        "ob_bias":          2.0,
        "ob_confluence":    1.1,
        "gap_bias":         0.9,
        "volume_z":         0.4,
        "session_bias":     0.6,
        "kill_zone_boost":  0.4,
        "volatility_regime": -0.20,
    }
    features = {
        "ema_spread":       ema_spread,
        "ema_50_bias":      float(np.clip(ema_50_bias * 10, -2, 2)),
        "ema_200_bias":     float(np.clip(ema_200_bias * 10, -2, 2)),
        "momentum":         momentum,
        "rsi_bias":         rsi_bias,
        "rsi_extreme":      rsi_extreme,
        "macd_signal":      macd_signal_val,
        "bb_bias":          bb_bias,
        "wr_bias":          wr_bias,
        "cci_bias":         cci_bias,
        "stoch_bias":       stoch_bias,
        "vol_trend":        vol_trend,
        "price_position":   price_position,
        "structure_bias":   structure_bias,
        "choch_bias":       choch_bias,
        "sweep_bias":       sweep_bias,
        "ob_bias":          ob_bias,
        "ob_confluence":    ob_confluence,
        "gap_bias":         gap_bias,
        "volume_z":         volume_z,
        "session_bias":     session_bias,
        "kill_zone_boost":  kill_zone_boost,
        "volatility_regime": volatility_regime,
    }

    raw_score = sum(features[name] * weight for name, weight in feature_weights.items())
    rule_prob_up = 1 / (1 + math.exp(-raw_score))

    # ── Use trained model if available, blend with rule-based ────────────────
    if _trained_model is not None and _trained_scaler is not None:
        try:
            feat_vec = np.array([[
                ema_spread,
                float(np.clip(ema_50_bias * 10, -2, 2)),
                float(np.clip(ema_200_bias * 10, -2, 2)),
                momentum,
                rsi_bias,
                rsi_extreme,
                macd_signal_val,
                bb_bias,
                wr_bias,
                cci_bias,
                stoch_bias,
                vol_trend,
                price_position,
                structure_bias,
                choch_bias,
                sweep_bias,
                ob_bias,
                ob_confluence,
                gap_bias,
                volume_z,
                session_bias,
                kill_zone_boost,
                volatility_regime,
                # extra features not in rule weights but in trainer
                momentum,                                  # momentum5 ≈ momentum
                float(latest["returns_20"]) if "returns_20" in latest else momentum * 0.5,
                float(np.clip(latest["rsi"] - 50, -50, 50) / 50) if "rsi" in frame.columns else rsi_bias,
                wr_bias,
                cci_bias,
                stoch_bias,
                vol_trend,
                volatility_regime,
                0.0,  # london placeholder
                0.0,  # newyork placeholder
                kill_zone_boost,
            ]], dtype=np.float32)

            # Pad or trim to match scaler n_features
            n_expected = _trained_scaler.n_features_in_
            n_actual = feat_vec.shape[1]
            if n_actual < n_expected:
                feat_vec = np.pad(feat_vec, ((0,0),(0, n_expected - n_actual)))
            elif n_actual > n_expected:
                feat_vec = feat_vec[:, :n_expected]

            feat_scaled = _trained_scaler.transform(feat_vec)
            ml_proba = _trained_model.predict_proba(feat_scaled)[0]
            ml_prob_up = float(ml_proba[1])

            # Blend: 55% trained model, 45% rule-based
            probability_up = 0.55 * ml_prob_up + 0.45 * rule_prob_up
        except Exception:
            probability_up = rule_prob_up
    else:
        probability_up = rule_prob_up

    direction = "UP" if probability_up >= 0.5 else "DOWN"
    confidence = abs(probability_up - 0.5) * 200

    top_contributors = sorted(
        (
            {
                "feature": key,
                "value": round(value, 4),
                "impact": round(value * feature_weights[key], 4),
            }
            for key, value in features.items()
        ),
        key=lambda item: abs(item["impact"]),
        reverse=True,
    )[:6]

    # Extra analytics
    regime = "trending" if abs(ema_spread) > 0.003 else "ranging"
    regime = "high-vol" if volatility_regime > 1.5 else regime

    return {
        "direction": direction,
        "probability_up": round(probability_up * 100, 2),
        "probability_down": round((1 - probability_up) * 100, 2),
        "confidence": round(confidence, 1),
        "model": "Adaptive SMC-aware directional ensemble v2",
        "top_contributors": top_contributors,
        "regime": regime,
        "indicators": {
            "rsi": round(rsi_val, 1),
            "macd_hist": round(float(latest["macd_hist"]), 4),
            "bb_pct": round(bb_pct * 100, 1),
            "williams_r": round(wr_val, 1),
            "cci": round(cci_val, 1),
            "stoch_k": round(float(latest["stoch_k"]), 1),
            "stoch_d": round(float(latest["stoch_d"]), 1),
            "volume_trend": round(vol_trend * 100, 1),
        },
    }
