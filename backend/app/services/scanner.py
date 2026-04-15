"""
Multi-stock scanner — runs full SMC + ML analysis on all 20 supported symbols
in parallel threads and returns ranked trade opportunities.

Results are cached for CACHE_TTL seconds to avoid hammering the analysis pipeline.
"""
from __future__ import annotations

import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

from .data_provider import SUPPORTED_SYMBOLS, generate_market_data
from .fvg import detect_fair_value_gaps
from .fusion import build_trade_setup
from .liquidity import detect_liquidity
from .market_structure import detect_market_structure
from .ml_engine import predict_direction
from .order_blocks import detect_order_blocks
from .sessions import label_sessions, summarize_sessions
from .zones import detect_supply_demand_zones

# ── Cache ─────────────────────────────────────────────────────────────────────
_cache: dict[str, Any] = {}
_cache_ts: dict[str, float] = {}
CACHE_TTL = 90  # seconds


def _cache_key(timeframe: str, sessions: list[str]) -> str:
    return f"{timeframe}:{'|'.join(sorted(sessions))}"


def _is_fresh(key: str) -> bool:
    return key in _cache and (time.time() - _cache_ts.get(key, 0)) < CACHE_TTL


# ── Signal rank for sorting ───────────────────────────────────────────────────
_SIGNAL_RANK = {
    "STRONG BUY": 0,
    "STRONG SELL": 1,
    "BUY": 2,
    "SELL": 3,
    "WAIT": 4,
}


# ── Per-symbol analysis ───────────────────────────────────────────────────────

def _analyse_symbol(
    symbol: str,
    timeframe: str,
    sessions: list[str],
    risk_tolerance: int,
) -> dict:
    """Full SMC+ML analysis for a single symbol. Returns a compact scan record."""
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
        prev = df.iloc[-2] if len(df) > 1 else latest
        price = float(latest["close"])
        prev_price = float(prev["close"])
        pct_change = (price - prev_price) / max(abs(prev_price), 1e-8) * 100
        high_24 = float(df["high"].iloc[-24:].max()) if len(df) >= 24 else float(df["high"].max())
        low_24 = float(df["low"].iloc[-24:].min()) if len(df) >= 24 else float(df["low"].min())
        volume_latest = int(latest["volume"])
        avg_volume = int(df["volume"].iloc[-20:].mean()) if len(df) >= 20 else volume_latest

        return {
            "symbol": symbol,
            "price": round(price, 2),
            "pct_change": round(pct_change, 3),
            "signal": setup["signal"],
            "direction": setup["direction"],
            "confidence": setup["confidence"],
            "probability": setup["probability_of_success"],
            "risk_level": setup["risk_level"],
            "risk_reward": setup["risk_reward"],
            "entry": setup["entry"],
            "stop_loss": setup["stop_loss"],
            "take_profit": setup["take_profit"],
            "trend": structure["trend"],
            "structure_status": structure["status"],
            "ob_count": len(order_blocks),
            "active_obs": sum(1 for ob in order_blocks if not ob.get("mitigated", False)),
            "sweep_count": len(liquidity.get("sweeps", [])),
            "fvg_count": len(gaps),
            "rsi": ml["indicators"]["rsi"],
            "macd_hist": ml["indicators"]["macd_hist"],
            "regime": ml["regime"],
            "kill_zone": session_summary.get("kill_zone", False),
            "high_24": round(high_24, 2),
            "low_24": round(low_24, 2),
            "volume": volume_latest,
            "rel_volume": round(volume_latest / max(avg_volume, 1), 2),
            "error": False,
        }
    except Exception as exc:  # noqa: BLE001
        return {
            "symbol": symbol,
            "price": 0.0,
            "pct_change": 0.0,
            "signal": "ERROR",
            "direction": "WAIT",
            "confidence": 0.0,
            "probability": 0.0,
            "risk_level": "unknown",
            "risk_reward": 0.0,
            "entry": 0.0,
            "stop_loss": 0.0,
            "take_profit": 0.0,
            "trend": "neutral",
            "structure_status": "N/A",
            "ob_count": 0,
            "active_obs": 0,
            "sweep_count": 0,
            "fvg_count": 0,
            "rsi": 50.0,
            "macd_hist": 0.0,
            "regime": "unknown",
            "kill_zone": False,
            "high_24": 0.0,
            "low_24": 0.0,
            "volume": 0,
            "rel_volume": 0.0,
            "error": True,
            "error_msg": str(exc),
        }


# ── Public API ────────────────────────────────────────────────────────────────

def scan_all_stocks(
    timeframe: str,
    sessions: list[str],
    risk_tolerance: int = 55,
) -> list[dict]:
    """
    Scan all 20 supported symbols and return ranked results.

    Results are cached for CACHE_TTL seconds per (timeframe, sessions) combo.
    """
    key = _cache_key(timeframe, sessions)
    if _is_fresh(key):
        return _cache[key]

    symbols = sorted(SUPPORTED_SYMBOLS)
    results: list[dict] = []

    with ThreadPoolExecutor(max_workers=10) as pool:
        future_map = {
            pool.submit(_analyse_symbol, sym, timeframe, sessions, risk_tolerance): sym
            for sym in symbols
        }
        for future in as_completed(future_map):
            results.append(future.result())

    # Sort: strong signals first, then by confidence descending, errors last
    results.sort(
        key=lambda r: (
            0 if r["error"] else 1,              # errors to bottom
            _SIGNAL_RANK.get(r["signal"], 5),
            -r["confidence"],
        )
    )
    # Reverse error sort so errors go to bottom
    results.sort(key=lambda r: r["error"])

    _cache[key] = results
    _cache_ts[key] = time.time()
    return results
