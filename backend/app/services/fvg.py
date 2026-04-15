from __future__ import annotations

import pandas as pd

from .market_structure import compute_atr


def detect_fair_value_gaps(df: pd.DataFrame) -> list[dict]:
    atr = compute_atr(df)
    gaps: list[dict] = []

    for idx in range(1, len(df) - 1):
        prev_candle = df.iloc[idx - 1]
        current = df.iloc[idx]
        next_candle = df.iloc[idx + 1]
        displacement = abs(float(current["close"] - current["open"])) / max(float(atr.iloc[idx]), 0.0001)

        if prev_candle["high"] < next_candle["low"] and displacement > 0.9:
            zone_low = float(prev_candle["high"])
            zone_high = float(next_candle["low"])
            gaps.append(_make_gap(df, idx, "bullish", zone_low, zone_high, displacement))

        if prev_candle["low"] > next_candle["high"] and displacement > 0.9:
            zone_low = float(next_candle["high"])
            zone_high = float(prev_candle["low"])
            gaps.append(_make_gap(df, idx, "bearish", zone_low, zone_high, displacement))

    return gaps[-10:]


def _make_gap(df: pd.DataFrame, idx: int, direction: str, zone_low: float, zone_high: float, displacement: float) -> dict:
    future = df.iloc[idx + 2 :]
    filled = False
    fill_pct = 0.0
    fill_index = None
    width = max(zone_high - zone_low, 0.0001)

    for future_idx, row in future.iterrows():
        if row["low"] <= zone_high and row["high"] >= zone_low:
            overlap_low = max(zone_low, float(row["low"]))
            overlap_high = min(zone_high, float(row["high"]))
            fill_pct = max(fill_pct, ((overlap_high - overlap_low) / width) * 100)
            if row["low"] <= zone_low and row["high"] >= zone_high:
                filled = True
                fill_pct = 100.0
                fill_index = int(future_idx)
                break
            fill_index = int(future_idx)

    return {
        "index": idx,
        "direction": direction,
        "zone_low": round(zone_low, 4),
        "zone_high": round(zone_high, 4),
        "filled": filled,
        "fill_index": fill_index,
        "fill_pct": round(fill_pct, 1),
        "score": round(min(100.0, 40 + displacement * 18 - fill_pct * 0.12), 1),
    }

