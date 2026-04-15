from __future__ import annotations

from dataclasses import dataclass
import pandas as pd


@dataclass
class SwingPoint:
    index: int
    price: float
    kind: str
    label: str


def compute_atr(df: pd.DataFrame, window: int = 14) -> pd.Series:
    high_low = df["high"] - df["low"]
    high_close = (df["high"] - df["close"].shift(1)).abs()
    low_close = (df["low"] - df["close"].shift(1)).abs()
    tr = pd.concat([high_low, high_close, low_close], axis=1).max(axis=1)
    return tr.rolling(window, min_periods=1).mean()


def find_swings(df: pd.DataFrame, left: int = 3, right: int = 3) -> tuple[list[SwingPoint], list[SwingPoint]]:
    highs: list[SwingPoint] = []
    lows: list[SwingPoint] = []
    for idx in range(left, len(df) - right):
        high_window = df["high"].iloc[idx - left : idx + right + 1]
        low_window = df["low"].iloc[idx - left : idx + right + 1]
        current_high = df.iloc[idx]["high"]
        current_low = df.iloc[idx]["low"]

        if current_high == high_window.max() and high_window.reset_index(drop=True).idxmax() == left:
            highs.append(SwingPoint(index=idx, price=float(current_high), kind="high", label="SH"))
        if current_low == low_window.min() and low_window.reset_index(drop=True).idxmin() == left:
            lows.append(SwingPoint(index=idx, price=float(current_low), kind="low", label="SL"))

    _label_swings(highs, high_label="HH", low_label="LH")
    _label_swings(lows, high_label="HL", low_label="LL")
    return highs, lows


def _label_swings(points: list[SwingPoint], high_label: str, low_label: str) -> None:
    for idx in range(1, len(points)):
        prev = points[idx - 1]
        current = points[idx]
        current.label = high_label if current.price > prev.price else low_label


def detect_market_structure(df: pd.DataFrame) -> dict:
    swings_high, swings_low = find_swings(df)
    atr = compute_atr(df)
    events: list[dict] = []
    bias = "neutral"

    high_map = {s.index: s for s in swings_high}
    low_map = {s.index: s for s in swings_low}
    active_highs = [s for s in swings_high]
    active_lows = [s for s in swings_low]
    broken_highs: set[int] = set()
    broken_lows: set[int] = set()

    for idx in range(len(df)):
        close = float(df.iloc[idx]["close"])
        candidate_highs = [s for s in active_highs if s.index < idx and s.index not in broken_highs]
        candidate_lows = [s for s in active_lows if s.index < idx and s.index not in broken_lows]

        if candidate_highs:
            recent_high = candidate_highs[-1]
            if close > recent_high.price + float(atr.iloc[idx]) * 0.05:
                event_type = "BOS" if bias in {"neutral", "bullish"} else "CHOCH"
                bias = "bullish"
                broken_highs.add(recent_high.index)
                events.append(
                    {
                        "index": idx,
                        "price": close,
                        "type": event_type,
                        "direction": "bullish",
                        "broken_level": recent_high.price,
                    }
                )

        if candidate_lows:
            recent_low = candidate_lows[-1]
            if close < recent_low.price - float(atr.iloc[idx]) * 0.05:
                event_type = "BOS" if bias in {"neutral", "bearish"} else "CHOCH"
                bias = "bearish"
                broken_lows.add(recent_low.index)
                events.append(
                    {
                        "index": idx,
                        "price": close,
                        "type": event_type,
                        "direction": "bearish",
                        "broken_level": recent_low.price,
                    }
                )

    recent_events = sorted(events, key=lambda item: item["index"])[-10:]
    last_high_label = swings_high[-1].label if swings_high else "SH"
    last_low_label = swings_low[-1].label if swings_low else "SL"
    last_event = recent_events[-1] if recent_events else None

    if last_event:
        bias = last_event["direction"]
    elif last_high_label == "HH" and last_low_label == "HL":
        bias = "bullish"
    elif last_high_label == "LH" and last_low_label == "LL":
        bias = "bearish"
    else:
        bias = "neutral"

    structure_points = [
        {"index": s.index, "price": s.price, "kind": s.kind, "label": s.label}
        for s in (swings_high[-8:] + swings_low[-8:])
    ]
    structure_points.sort(key=lambda item: item["index"])

    return {
        "trend": bias,
        "highs": [s.__dict__ for s in swings_high[-12:]],
        "lows": [s.__dict__ for s in swings_low[-12:]],
        "events": recent_events,
        "points": structure_points,
        "status": f"{bias.upper()} | {last_high_label}/{last_low_label}",
        "internal_state": {
            "last_high_label": last_high_label,
            "last_low_label": last_low_label,
            "last_event": last_event,
        },
    }
