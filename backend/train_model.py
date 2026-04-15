"""
Train a Random Forest + Gradient Boosting ensemble on all historical CSV data.

Usage:
    python3 backend/train_model.py

Saves:
    backend/app/models/signal_model.pkl   — trained ensemble
    backend/app/models/scaler.pkl         — StandardScaler
    backend/app/models/model_meta.json    — accuracy report
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

# Make sure we can import from backend/
sys.path.insert(0, str(Path(__file__).parent))

from app.services.market_structure import detect_market_structure, compute_atr
from app.services.liquidity import detect_liquidity
from app.services.order_blocks import detect_order_blocks
from app.services.fvg import detect_fair_value_gaps
from app.services.sessions import label_sessions

DATA_DIR = Path(__file__).parent / "data" / "stocks"
MODEL_DIR = Path(__file__).parent / "app" / "models"
MODEL_DIR.mkdir(exist_ok=True)

LOOKAHEAD = 10   # bars to look ahead for labelling
MIN_MOVE  = 0.003  # 0.3% minimum move to call it up/down (else skip)


# ── Feature extraction (mirrors ml_engine.py logic but batch-vectorised) ──────

def _rsi(s: pd.Series, w=14) -> pd.Series:
    d = s.diff(); g = d.clip(lower=0).rolling(w, min_periods=1).mean()
    l = -d.clip(upper=0).rolling(w, min_periods=1).mean()
    return (100 - 100 / (1 + g / l.replace(0, np.nan))).fillna(50)

def _macd_hist(s: pd.Series) -> pd.Series:
    e12 = s.ewm(span=12, adjust=False).mean()
    e26 = s.ewm(span=26, adjust=False).mean()
    m = e12 - e26; sig = m.ewm(span=9, adjust=False).mean(); return m - sig

def _bb_pct(s: pd.Series, w=20) -> pd.Series:
    mid = s.rolling(w, min_periods=1).mean(); std = s.rolling(w, min_periods=1).std().fillna(0)
    upper = mid + 2*std; lower = mid - 2*std
    return (s - lower) / (upper - lower + 1e-8)

def _williams_r(df: pd.DataFrame, w=14) -> pd.Series:
    hm = df["high"].rolling(w, min_periods=1).max(); lm = df["low"].rolling(w, min_periods=1).min()
    return -100 * (hm - df["close"]) / (hm - lm).replace(0, np.nan)

def _cci(df: pd.DataFrame, w=20) -> pd.Series:
    tp = (df["high"]+df["low"]+df["close"])/3
    rm = tp.rolling(w, min_periods=1).mean()
    mad = tp.rolling(w, min_periods=1).apply(lambda x: np.mean(np.abs(x-x.mean())), raw=True)
    return ((tp - rm) / (0.015 * mad.replace(0, np.nan))).fillna(0)

def _stoch_k(df: pd.DataFrame, w=14) -> pd.Series:
    lm = df["low"].rolling(w, min_periods=1).min(); hm = df["high"].rolling(w, min_periods=1).max()
    return 100*(df["close"]-lm) / (hm-lm).replace(0, np.nan)

def _atr(df: pd.DataFrame, w=14) -> pd.Series:
    hl = df["high"]-df["low"]
    hc = (df["high"]-df["close"].shift()).abs()
    lc = (df["low"]-df["close"].shift()).abs()
    return pd.concat([hl, hc, lc], axis=1).max(axis=1).rolling(w, min_periods=1).mean()

def extract_features(df: pd.DataFrame) -> pd.DataFrame:
    f = pd.DataFrame(index=df.index)
    c = df["close"]
    atr = _atr(df).replace(0, np.nan)

    f["ema9"]  = c.ewm(span=9,  adjust=False).mean()
    f["ema21"] = c.ewm(span=21, adjust=False).mean()
    f["ema50"] = c.ewm(span=50, adjust=False).mean()
    f["ema200"]= c.ewm(span=200,adjust=False).mean()

    f["ema_spread"]  = (f["ema9"] - f["ema21"]) / c
    f["ema50_bias"]  = (c - f["ema50"]) / c
    f["ema200_bias"] = (c - f["ema200"]) / c
    f["momentum5"]   = c.pct_change(5)
    f["momentum20"]  = c.pct_change(20)

    f["rsi"]      = _rsi(c)
    f["rsi_bias"] = (f["rsi"] - 50) / 50
    f["rsi_ext"]  = np.where(f["rsi"] > 78, -0.3, np.where(f["rsi"] < 22, 0.3, 0.0))

    hist = _macd_hist(c)
    f["macd_norm"] = (hist / atr.fillna(1)).clip(-2, 2)

    f["bb_pct"]    = _bb_pct(c)
    f["bb_bias"]   = f["bb_pct"] - 0.5
    f["wr"]        = _williams_r(df).fillna(-50)
    f["wr_bias"]   = -(f["wr"] + 50) / 50
    f["cci"]       = _cci(df).clip(-200, 200)
    f["cci_bias"]  = (f["cci"] / 100).clip(-2, 2)
    f["stoch"]     = _stoch_k(df).fillna(50)
    f["stoch_bias"]= (f["stoch"] - 50) / 50

    vol_ma = df["volume"].rolling(20, min_periods=1).mean().replace(0, np.nan)
    f["vol_z"] = ((df["volume"] - vol_ma) / vol_ma).clip(-3, 3).fillna(0)
    f["range_ratio"] = ((df["high"]-df["low"]) / atr.fillna(1)).clip(0, 3)

    high20 = df["high"].rolling(20, min_periods=1).max()
    low20  = df["low"].rolling(20, min_periods=1).min()
    rng20  = (high20 - low20).replace(0, np.nan)
    f["price_pos"] = ((c - low20) / rng20 - 0.5).fillna(0)

    # Hour of day (session proxy)
    if hasattr(df["timestamp"].iloc[0], "hour"):
        hour = df["timestamp"].dt.hour
    else:
        hour = pd.to_datetime(df["timestamp"], utc=True).dt.hour
    f["london"]   = ((hour >= 7) & (hour < 12)).astype(float)
    f["newyork"]  = ((hour >= 13) & (hour < 18)).astype(float)
    f["killzone"] = (((hour >= 7) & (hour < 10)) | ((hour >= 13) & (hour < 16))).astype(float)

    return f.drop(columns=["ema9","ema21","ema50","ema200","rsi","wr","cci","stoch","bb_pct"])


def label_direction(df: pd.DataFrame, lookahead: int, min_move: float) -> pd.Series:
    """1=UP, 0=DOWN, -1=skip (ambiguous)."""
    future = df["close"].shift(-lookahead)
    change = (future - df["close"]) / df["close"]
    labels = np.where(change > min_move, 1, np.where(change < -min_move, 0, -1))
    return pd.Series(labels, index=df.index)


def load_all_data(timeframe: str = "1h") -> tuple[np.ndarray, np.ndarray]:
    X_parts, y_parts = [], []
    csv_files = list(DATA_DIR.glob(f"*_{timeframe}.csv"))
    print(f"  Loading {len(csv_files)} files for {timeframe}...")

    for path in csv_files:
        try:
            df = pd.read_csv(path, parse_dates=["timestamp"])
            df.columns = [c.lower() for c in df.columns]
            if len(df) < 50:
                continue
            if df["timestamp"].dt.tz is None:
                df["timestamp"] = df["timestamp"].dt.tz_localize("UTC")

            labels = label_direction(df, LOOKAHEAD, MIN_MOVE)
            feat   = extract_features(df)

            mask = labels != -1
            feat_valid = feat[mask].dropna()
            lab_valid  = labels[mask].reindex(feat_valid.index)

            if len(feat_valid) < 30:
                continue

            X_parts.append(feat_valid.values)
            y_parts.append(lab_valid.values)
        except Exception as e:
            print(f"  [skip] {path.name}: {e}")

    if not X_parts:
        raise RuntimeError("No valid data loaded.")

    X = np.vstack(X_parts)
    y = np.concatenate(y_parts)
    return X.astype(np.float32), y.astype(np.int32)


def main():
    from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier, VotingClassifier
    from sklearn.preprocessing import StandardScaler
    from sklearn.model_selection import train_test_split
    from sklearn.metrics import accuracy_score, classification_report
    import joblib

    print("\n=== MarketPredict ML Trainer ===\n")

    # Load 1h + 4h + 1D data for richer training
    Xs, ys = [], []
    for tf in ["1h", "4h", "1D"]:
        try:
            X, y = load_all_data(tf)
            Xs.append(X); ys.append(y)
            print(f"  {tf}: {len(X)} samples")
        except Exception as e:
            print(f"  {tf}: skipped ({e})")

    X_all = np.vstack(Xs)
    y_all = np.concatenate(ys)

    # Remove any remaining NaN/inf
    mask = np.isfinite(X_all).all(axis=1)
    X_all, y_all = X_all[mask], y_all[mask]

    print(f"\nTotal samples: {len(X_all)} | UP: {(y_all==1).sum()} | DOWN: {(y_all==0).sum()}")

    X_train, X_test, y_train, y_test = train_test_split(
        X_all, y_all, test_size=0.2, random_state=42, stratify=y_all
    )

    scaler = StandardScaler()
    X_train = scaler.fit_transform(X_train)
    X_test  = scaler.transform(X_test)

    print("\nTraining ensemble (RF + GBM)...")

    rf = RandomForestClassifier(
        n_estimators=200, max_depth=12, min_samples_leaf=8,
        class_weight="balanced", n_jobs=-1, random_state=42
    )
    gbm = GradientBoostingClassifier(
        n_estimators=150, max_depth=5, learning_rate=0.05,
        subsample=0.8, random_state=42
    )

    ensemble = VotingClassifier(
        estimators=[("rf", rf), ("gbm", gbm)],
        voting="soft", weights=[1, 1.5]
    )
    ensemble.fit(X_train, y_train)

    y_pred = ensemble.predict(X_test)
    acc = accuracy_score(y_test, y_pred)
    print(f"\nTest Accuracy: {acc*100:.1f}%")
    print(classification_report(y_test, y_pred, target_names=["DOWN", "UP"]))

    # Save
    joblib.dump(ensemble, MODEL_DIR / "signal_model.pkl")
    joblib.dump(scaler,   MODEL_DIR / "scaler.pkl")

    meta = {
        "accuracy": round(acc * 100, 2),
        "n_samples": len(X_all),
        "n_features": X_all.shape[1],
        "timeframes": ["1h", "4h", "1D"],
        "lookahead_bars": LOOKAHEAD,
        "min_move_pct": MIN_MOVE * 100,
    }
    with open(MODEL_DIR / "model_meta.json", "w") as f:
        json.dump(meta, f, indent=2)

    print(f"\n✓ Model saved to {MODEL_DIR}/")
    print(f"  Accuracy: {acc*100:.1f}%")


if __name__ == "__main__":
    main()
