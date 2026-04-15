"""
Multi-Timeframe (MTF) Analysis Service.

Runs full SMC + ML analysis on three timeframes for the same symbol and
synthesises an overall HTF/MTF/LTF directional alignment score.
"""
from __future__ import annotations

import time
from concurrent.futures import ThreadPoolExecutor, as_completed

from .data_provider import generate_market_data
from .fvg import detect_fair_value_gaps
from .fusion import build_trade_setup
from .liquidity import detect_liquidity
from .market_structure import detect_market_structure
from .ml_engine import predict_direction
from .order_blocks import detect_order_blocks
from .sessions import label_sessions, summarize_sessions
from .zones import detect_supply_demand_zones

# ── Cache ──────────────────────────────────────────────────────────────────────
_mtf_cache: dict[str, dict] = {}
_mtf_ts: dict[str, float] = {}
MTF_CACHE_TTL = 60  # seconds

# ── Timeframe groups ───────────────────────────────────────────────────────────
MTF_GROUPS: dict[str, tuple[str, str, str]] = {
    "1m":  ("15m", "1h",  "4h"),
    "5m":  ("15m", "1h",  "4h"),
    "15m": ("1h",  "4h",  "1D"),
    "1h":  ("4h",  "1D",  "1D"),
    "4h":  ("1D",  "1D",  "1D"),
    "1D":  ("1D",  "1D",  "1D"),
}


# ── Per-timeframe snapshot ─────────────────────────────────────────────────────

def _snapshot(
    symbol: str,
    timeframe: str,
    sessions: list[str],
    risk_tolerance: int,
) -> dict:
    """Run full analysis for one timeframe and return a compact snapshot."""
    try:
        df = label_sessions(generate_market_data(symbol, timeframe))
        structure = detect_market_structure(df)
        liquidity = detect_liquidity(df, structure)
        order_blocks = detect_order_blocks(df, structure)
        gaps = detect_fair_value_gaps(df)
        zones = detect_supply_demand_zones(df, order_blocks, structure)
        session_summary = summarize_sessions(df, sessions)
        ml = predict_direction(df, structure, liquidity, order_blocks, gaps, session_summary)
        setup = build_trade_setup(
            df, structure, liquidity, order_blocks, gaps, zones, ml, risk_tolerance, session_summary
        )
        latest = df.iloc[-1]
        return {
            "timeframe": timeframe,
            "price": round(float(latest["close"]), 4),
            "trend": structure["trend"],
            "status": structure["status"],
            "signal": setup["signal"],
            "direction": ml["direction"],
            "confidence": ml["confidence"],
            "probability_up": ml["probability_up"],
            "regime": ml["regime"],
            "indicators": ml["indicators"],
            "ob_count": len(order_blocks),
            "sweep_count": len(liquidity.get("sweeps", [])),
            "fvg_count": len(gaps),
            "events": structure["events"][-3:],
            "last_event": structure["internal_state"].get("last_event"),
            "kill_zone": session_summary.get("kill_zone", False),
            "error": False,
        }
    except Exception as exc:  # noqa: BLE001
        return {
            "timeframe": timeframe,
            "price": 0.0,
            "trend": "neutral",
            "status": "N/A",
            "signal": "ERROR",
            "direction": "UP",
            "confidence": 0.0,
            "probability_up": 50.0,
            "regime": "unknown",
            "indicators": {},
            "ob_count": 0,
            "sweep_count": 0,
            "fvg_count": 0,
            "events": [],
            "last_event": None,
            "kill_zone": False,
            "error": True,
            "error_msg": str(exc),
        }


def _alignment_score(snaps: list[dict]) -> tuple[str, float, str]:
    """
    Compute overall directional alignment across timeframes.
    Returns (alignment_label, score_0_to_100, recommendation).
    """
    bull_score = 0.0
    bear_score = 0.0
    weights = [0.5, 0.3, 0.2]  # HTF, MTF, LTF weight

    for snap, w in zip(snaps, weights):
        trend = snap.get("trend", "neutral")
        conf = snap.get("confidence", 0) / 100
        if trend == "bullish":
            bull_score += w * (0.5 + conf * 0.5)
        elif trend == "bearish":
            bear_score += w * (0.5 + conf * 0.5)

    total = bull_score + bear_score or 1.0
    bull_pct = bull_score / total * 100
    bear_pct = bear_score / total * 100

    if bull_pct >= 70:
        label = "BULLISH ALIGNED"
        rec = "High-confidence long setups. Look for pullbacks into demand zones."
    elif bear_pct >= 70:
        label = "BEARISH ALIGNED"
        rec = "High-confidence short setups. Look for retracements into supply zones."
    elif bull_pct >= 55:
        label = "BULLISH BIAS"
        rec = "Lean long. Wait for HTF confirmation on LTF pullback."
    elif bear_pct >= 55:
        label = "BEARISH BIAS"
        rec = "Lean short. Wait for HTF confirmation on LTF retracement."
    else:
        label = "MIXED / NEUTRAL"
        rec = "Timeframes are not aligned. Stand aside or reduce position size."

    score = max(bull_pct, bear_pct)
    return label, round(score, 1), rec


# ── Public API ─────────────────────────────────────────────────────────────────

def analyse_mtf(
    symbol: str,
    base_timeframe: str,
    sessions: list[str],
    risk_tolerance: int = 55,
) -> dict:
    """
    Return HTF / MTF / LTF analysis for the given symbol.
    The three timeframes are derived from *base_timeframe* via MTF_GROUPS.
    """
    cache_key = f"{symbol}:{base_timeframe}:{'|'.join(sorted(sessions))}"
    if cache_key in _mtf_cache and (time.time() - _mtf_ts.get(cache_key, 0)) < MTF_CACHE_TTL:
        return _mtf_cache[cache_key]

    htf_tf, mtf_tf, ltf_tf = MTF_GROUPS.get(base_timeframe, ("1D", "4h", "1h"))

    # Deduplicate timeframes to avoid redundant calls
    tf_set = list(dict.fromkeys([htf_tf, mtf_tf, ltf_tf]))

    with ThreadPoolExecutor(max_workers=3) as pool:
        future_map = {
            pool.submit(_snapshot, symbol, tf, sessions, risk_tolerance): tf
            for tf in tf_set
        }
        snaps_by_tf: dict[str, dict] = {}
        for future in as_completed(future_map):
            snap = future.result()
            snaps_by_tf[snap["timeframe"]] = snap

    htf_snap = snaps_by_tf.get(htf_tf, snaps_by_tf.get(tf_set[0]))
    mtf_snap = snaps_by_tf.get(mtf_tf, snaps_by_tf.get(tf_set[min(1, len(tf_set) - 1)]))
    ltf_snap = snaps_by_tf.get(ltf_tf, snaps_by_tf.get(tf_set[min(2, len(tf_set) - 1)]))

    ordered = [htf_snap, mtf_snap, ltf_snap]
    alignment, alignment_score, recommendation = _alignment_score(ordered)

    result = {
        "symbol": symbol.upper(),
        "base_timeframe": base_timeframe,
        "htf": htf_snap,
        "mtf": mtf_snap,
        "ltf": ltf_snap,
        "alignment": alignment,
        "alignment_score": alignment_score,
        "recommendation": recommendation,
    }
    _mtf_cache[cache_key] = result
    _mtf_ts[cache_key] = time.time()
    return result
