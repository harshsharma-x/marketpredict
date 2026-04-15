from __future__ import annotations

import pandas as pd

from .market_structure import compute_atr


def build_trade_setup(
    df: pd.DataFrame,
    structure: dict,
    liquidity: dict,
    order_blocks: list[dict],
    gaps: list[dict],
    zones: list[dict],
    ml_prediction: dict,
    risk_tolerance: int,
    session_summary: dict,
) -> dict:
    latest = df.iloc[-1]
    current_price = float(latest["close"])
    atr = compute_atr(df)
    atr_latest = max(float(atr.iloc[-1]), 0.0001)

    bullish_ob = _locate_zone(current_price, order_blocks, "bullish")
    bearish_ob = _locate_zone(current_price, order_blocks, "bearish")
    bullish_gap = _locate_zone(current_price, gaps, "bullish")
    bearish_gap = _locate_zone(current_price, gaps, "bearish")
    demand_zone = _locate_zone(current_price, zones, "demand", direction_key="type")
    supply_zone = _locate_zone(current_price, zones, "supply", direction_key="type")
    recent_sweep = liquidity.get("sweeps", [])[-1] if liquidity.get("sweeps") else None
    last_event = structure["internal_state"]["last_event"]

    ml_up = ml_prediction["direction"] == "UP"
    ml_down = not ml_up
    trend = structure["trend"]
    in_session = session_summary["session_focus"]

    buy_factors = [
        ("ML directional edge", ml_up),
        ("Bullish structure", trend == "bullish"),
        ("Price inside bullish order block", bullish_ob is not None),
        ("Recent bullish liquidity sweep", recent_sweep is not None and recent_sweep["direction"] == "bullish"),
        ("Bullish FVG support", bullish_gap is not None),
        ("Demand zone alignment", demand_zone is not None),
        ("Institutional session window", in_session),
    ]
    sell_factors = [
        ("ML directional edge", ml_down),
        ("Bearish structure", trend == "bearish"),
        ("Price inside bearish order block", bearish_ob is not None),
        ("Recent bearish liquidity sweep", recent_sweep is not None and recent_sweep["direction"] == "bearish"),
        ("Bearish FVG supply", bearish_gap is not None),
        ("Supply zone alignment", supply_zone is not None),
        ("Institutional session window", in_session),
    ]

    buy_score = sum(_factor_weight(name) for name, present in buy_factors if present)
    sell_score = sum(_factor_weight(name) for name, present in sell_factors if present)

    direction = "WAIT"
    signal = "WAIT"
    active_zone = None
    rationale = []

    if ml_up and bullish_ob and recent_sweep and recent_sweep["direction"] == "bullish":
        direction = "BUY"
        signal = "STRONG BUY"
        active_zone = bullish_ob or demand_zone or bullish_gap
    elif ml_down and bearish_ob and last_event and last_event["type"] in {"BOS", "CHOCH"} and last_event["direction"] == "bearish":
        direction = "SELL"
        signal = "STRONG SELL"
        active_zone = bearish_ob or supply_zone or bearish_gap
    elif buy_score > sell_score and buy_score >= 4.3:
        direction = "BUY"
        signal = "BUY"
        active_zone = bullish_ob or demand_zone or bullish_gap
    elif sell_score > buy_score and sell_score >= 4.3:
        direction = "SELL"
        signal = "SELL"
        active_zone = bearish_ob or supply_zone or bearish_gap

    if direction == "BUY":
        entry = active_zone["entry_reference"] if active_zone and "entry_reference" in active_zone else current_price
        stop_loss = min(
            [current_price - atr_latest * (1.35 + (100 - risk_tolerance) / 120)]
            + [zone["zone_low"] - atr_latest * 0.18 for zone in [bullish_ob, demand_zone, bullish_gap] if zone]
        )
        target_zone = _next_zone(zones, current_price, direction="up") or _next_gap(gaps, current_price, direction="up")
        take_profit = (
            target_zone["zone_high"] if target_zone else current_price + atr_latest * (2.8 + risk_tolerance / 45)
        )
        minimum_rr = 2.6 if signal == "STRONG BUY" else 1.9
        take_profit = max(take_profit, entry + abs(entry - stop_loss) * minimum_rr)
        rationale = [name for name, present in buy_factors if present]
    elif direction == "SELL":
        entry = active_zone["entry_reference"] if active_zone and "entry_reference" in active_zone else current_price
        stop_loss = max(
            [current_price + atr_latest * (1.35 + (100 - risk_tolerance) / 120)]
            + [zone["zone_high"] + atr_latest * 0.18 for zone in [bearish_ob, supply_zone, bearish_gap] if zone]
        )
        target_zone = _next_zone(zones, current_price, direction="down") or _next_gap(gaps, current_price, direction="down")
        take_profit = (
            target_zone["zone_low"] if target_zone else current_price - atr_latest * (2.8 + risk_tolerance / 45)
        )
        minimum_rr = 2.6 if signal == "STRONG SELL" else 1.9
        take_profit = min(take_profit, entry - abs(entry - stop_loss) * minimum_rr)
        rationale = [name for name, present in sell_factors if present]
    else:
        entry = current_price
        stop_loss = current_price - atr_latest if trend != "bearish" else current_price + atr_latest
        take_profit = current_price + atr_latest if trend != "bearish" else current_price - atr_latest
        rationale = [
            "Directional model and SMC confluence are not fully aligned.",
            "Waiting for price to trade back into a premium order block or trigger a clean BOS/CHOCH confirmation.",
        ]

    risk = abs(entry - stop_loss)
    reward = abs(take_profit - entry)
    rr = reward / max(risk, 0.0001)
    confluence_score = max(buy_score, sell_score) * 13
    confidence = min(99.0, ml_prediction["confidence"] * 0.58 + confluence_score * 0.42)
    probability = min(98.0, confidence * 0.94 + (4 if signal.startswith("STRONG") else 0))
    risk_level = _risk_bucket(risk_tolerance, atr_latest / current_price, rr)

    return {
        "signal": signal,
        "direction": direction,
        "entry": round(entry, 4),
        "stop_loss": round(stop_loss, 4),
        "take_profit": round(take_profit, 4),
        "risk_reward": round(rr, 2),
        "confidence": round(confidence, 1),
        "probability_of_success": round(probability, 1),
        "risk_level": risk_level,
        "rationale": rationale,
    }


def _factor_weight(name: str) -> float:
    weights = {
        "ML directional edge": 1.15,
        "Bullish structure": 1.0,
        "Bearish structure": 1.0,
        "Price inside bullish order block": 1.45,
        "Price inside bearish order block": 1.45,
        "Recent bullish liquidity sweep": 1.35,
        "Recent bearish liquidity sweep": 1.35,
        "Bullish FVG support": 0.8,
        "Bearish FVG supply": 0.8,
        "Demand zone alignment": 0.8,
        "Supply zone alignment": 0.8,
        "Institutional session window": 0.55,
    }
    return weights.get(name, 0.4)


def _locate_zone(price: float, zones: list[dict], direction: str, direction_key: str = "direction") -> dict | None:
    candidates = [zone for zone in zones if zone[direction_key] == direction]
    if not candidates:
        return None
    inside = [zone for zone in candidates if zone["zone_low"] <= price <= zone["zone_high"]]
    if inside:
        return max(inside, key=lambda item: item.get("score", item.get("strength", 50)))
    nearest = min(
        candidates,
        key=lambda item: min(abs(price - item["zone_low"]), abs(price - item["zone_high"])),
    )
    distance = min(abs(price - nearest["zone_low"]), abs(price - nearest["zone_high"]))
    width = max(nearest["zone_high"] - nearest["zone_low"], 0.0001)
    return nearest if distance <= width * 1.2 else None


def _next_zone(zones: list[dict], price: float, direction: str) -> dict | None:
    if direction == "up":
        candidates = [zone for zone in zones if zone["zone_high"] > price and zone["type"] == "supply"]
        return min(candidates, key=lambda item: item["zone_high"], default=None)
    candidates = [zone for zone in zones if zone["zone_low"] < price and zone["type"] == "demand"]
    return max(candidates, key=lambda item: item["zone_low"], default=None)


def _next_gap(gaps: list[dict], price: float, direction: str) -> dict | None:
    if direction == "up":
        candidates = [gap for gap in gaps if gap["zone_high"] > price and gap["direction"] == "bearish"]
        return min(candidates, key=lambda item: item["zone_high"], default=None)
    candidates = [gap for gap in gaps if gap["zone_low"] < price and gap["direction"] == "bullish"]
    return max(candidates, key=lambda item: item["zone_low"], default=None)


def _risk_bucket(risk_tolerance: int, volatility_ratio: float, rr: float) -> str:
    if volatility_ratio > 0.025 or rr < 1.5:
        return "elevated"
    if risk_tolerance <= 35 or rr >= 2.8:
        return "conservative"
    if risk_tolerance >= 75 and volatility_ratio < 0.015:
        return "aggressive"
    return "balanced"
