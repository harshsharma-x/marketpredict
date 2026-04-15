from __future__ import annotations

import pandas as pd

from .market_structure import compute_atr


def detect_liquidity(df: pd.DataFrame, structure: dict) -> dict:
    atr = compute_atr(df)
    swing_highs = structure["highs"]
    swing_lows = structure["lows"]
    equal_highs = _cluster_equal_levels(swing_highs, atr, "bearish")
    equal_lows = _cluster_equal_levels(swing_lows, atr, "bullish")
    sweeps = _detect_sweeps(df, equal_highs, equal_lows, atr)
    inducement = _detect_inducement(structure)
    return {
        "equal_highs": equal_highs[-4:],
        "equal_lows": equal_lows[-4:],
        "sweeps": sweeps[-6:],
        "inducement_zones": inducement[-4:],
    }


def _cluster_equal_levels(points: list[dict], atr: pd.Series, sweep_direction: str) -> list[dict]:
    clusters: list[dict] = []
    if len(points) < 2:
        return clusters

    for start in range(len(points) - 1):
        p1 = points[start]
        p2 = points[start + 1]
        tolerance = float(atr.iloc[min(len(atr) - 1, p2["index"])]) * 0.15
        if abs(p1["price"] - p2["price"]) <= tolerance:
            level = round((p1["price"] + p2["price"]) / 2, 4)
            clusters.append(
                {
                    "start_index": p1["index"],
                    "end_index": p2["index"],
                    "level": level,
                    "touches": 2,
                    "bias": sweep_direction,
                }
            )
    return clusters


def _detect_sweeps(
    df: pd.DataFrame,
    equal_highs: list[dict],
    equal_lows: list[dict],
    atr: pd.Series,
) -> list[dict]:
    sweeps: list[dict] = []
    for cluster in equal_highs:
        level = cluster["level"]
        for idx in range(cluster["end_index"] + 1, min(cluster["end_index"] + 20, len(df))):
            tol = float(atr.iloc[idx]) * 0.08
            if df.iloc[idx]["high"] > level + tol and df.iloc[idx]["close"] < level:
                sweeps.append(
                    {
                        "index": idx,
                        "direction": "bearish",
                        "level": level,
                        "price": float(df.iloc[idx]["high"]),
                        "strength": round((float(df.iloc[idx]["high"]) - level) / max(float(atr.iloc[idx]), 0.0001), 2),
                    }
                )
                break

    for cluster in equal_lows:
        level = cluster["level"]
        for idx in range(cluster["end_index"] + 1, min(cluster["end_index"] + 20, len(df))):
            tol = float(atr.iloc[idx]) * 0.08
            if df.iloc[idx]["low"] < level - tol and df.iloc[idx]["close"] > level:
                sweeps.append(
                    {
                        "index": idx,
                        "direction": "bullish",
                        "level": level,
                        "price": float(df.iloc[idx]["low"]),
                        "strength": round((level - float(df.iloc[idx]["low"])) / max(float(atr.iloc[idx]), 0.0001), 2),
                    }
                )
                break

    return sorted(sweeps, key=lambda item: item["index"])


def _detect_inducement(structure: dict) -> list[dict]:
    inducement: list[dict] = []
    highs = structure["highs"]
    lows = structure["lows"]
    trend = structure["trend"]

    if trend == "bullish" and len(lows) >= 2:
        for point in lows[-3:-1]:
            inducement.append(
                {
                    "index": point["index"],
                    "price": point["price"],
                    "direction": "bullish",
                    "type": "inducement",
                }
            )
    elif trend == "bearish" and len(highs) >= 2:
        for point in highs[-3:-1]:
            inducement.append(
                {
                    "index": point["index"],
                    "price": point["price"],
                    "direction": "bearish",
                    "type": "inducement",
                }
            )
    return inducement

