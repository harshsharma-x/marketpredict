from __future__ import annotations

import pandas as pd


def detect_supply_demand_zones(df: pd.DataFrame, order_blocks: list[dict], structure: dict) -> list[dict]:
    zones: list[dict] = []

    for block in order_blocks:
        touches = _count_touches(df, block["zone_low"], block["zone_high"], start_index=block["index"] + 1)
        freshness = 100 - min(60, touches * 12)
        strength = min(100.0, block["score"] * 0.6 + freshness * 0.4 + (8 if not block["mitigated"] else 0))
        zones.append(
            {
                "index": block["index"],
                "type": "demand" if block["direction"] == "bullish" else "supply",
                "zone_low": block["zone_low"],
                "zone_high": block["zone_high"],
                "strength": round(strength, 1),
                "touches": touches,
                "origin": "order_block",
            }
        )

    for point in structure["highs"][-3:]:
        zones.append(
            {
                "index": point["index"],
                "type": "supply",
                "zone_low": round(point["price"] * 0.997, 4),
                "zone_high": round(point["price"] * 1.002, 4),
                "strength": 58.0,
                "touches": 1,
                "origin": "swing_high",
            }
        )
    for point in structure["lows"][-3:]:
        zones.append(
            {
                "index": point["index"],
                "type": "demand",
                "zone_low": round(point["price"] * 0.998, 4),
                "zone_high": round(point["price"] * 1.003, 4),
                "strength": 58.0,
                "touches": 1,
                "origin": "swing_low",
            }
        )

    deduped: list[dict] = []
    seen = set()
    for zone in sorted(zones, key=lambda item: (item["index"], item["type"], item["origin"])):
        key = (zone["index"], zone["type"], zone["zone_low"], zone["zone_high"])
        if key not in seen:
            deduped.append(zone)
            seen.add(key)
    return deduped[-10:]


def _count_touches(df: pd.DataFrame, zone_low: float, zone_high: float, start_index: int) -> int:
    touches = 0
    for _, row in df.iloc[start_index:].iterrows():
        if row["low"] <= zone_high and row["high"] >= zone_low:
            touches += 1
    return touches

