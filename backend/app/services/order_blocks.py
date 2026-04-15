from __future__ import annotations

import pandas as pd

from .market_structure import compute_atr


def detect_order_blocks(df: pd.DataFrame, structure: dict) -> list[dict]:
    atr = compute_atr(df)
    blocks: list[dict] = []
    for event in structure["events"]:
        direction = event["direction"]
        event_idx = event["index"]
        search_start = max(1, event_idx - 8)
        window = df.iloc[search_start:event_idx]
        if window.empty:
            continue

        if direction == "bullish":
            candidates = window[window["close"] < window["open"]]
            if candidates.empty:
                continue
            candle = candidates.iloc[-1]
            zone_low = float(candle["low"])
            zone_high = float(max(candle["open"], candle["close"]))
        else:
            candidates = window[window["close"] > window["open"]]
            if candidates.empty:
                continue
            candle = candidates.iloc[-1]
            zone_low = float(min(candle["open"], candle["close"]))
            zone_high = float(candle["high"])

        ob_idx = int(candidates.index[-1])
        mitigation = _check_mitigation(df, ob_idx, zone_low, zone_high)
        displacement = abs(float(df.iloc[event_idx]["close"] - df.iloc[event_idx]["open"])) / max(float(atr.iloc[event_idx]), 0.0001)
        freshness = max(0.0, 1 - ((len(df) - ob_idx) / len(df)))
        score = min(100.0, 45 + displacement * 16 + freshness * 25 - (12 if mitigation["mitigated"] else 0))

        blocks.append(
            {
                "index": ob_idx,
                "direction": direction,
                "zone_low": round(zone_low, 4),
                "zone_high": round(zone_high, 4),
                "origin_event": event["type"],
                "score": round(score, 1),
                "mitigated": mitigation["mitigated"],
                "mitigation_index": mitigation["mitigation_index"],
                "entry_reference": round((zone_low + zone_high) / 2, 4),
            }
        )

    deduped: list[dict] = []
    seen = set()
    for block in reversed(blocks):
        key = (block["index"], block["direction"])
        if key not in seen:
            deduped.append(block)
            seen.add(key)
    deduped.reverse()
    return deduped[-8:]


def _check_mitigation(df: pd.DataFrame, block_index: int, zone_low: float, zone_high: float) -> dict:
    subsequent = df.iloc[block_index + 1 :]
    for idx, row in subsequent.iterrows():
        if row["low"] <= zone_high and row["high"] >= zone_low:
            return {"mitigated": True, "mitigation_index": int(idx)}
    return {"mitigated": False, "mitigation_index": None}
