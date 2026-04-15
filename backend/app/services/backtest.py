from __future__ import annotations

import pandas as pd

from .fusion import build_trade_setup
from .fvg import detect_fair_value_gaps
from .liquidity import detect_liquidity
from .market_structure import detect_market_structure
from .ml_engine import predict_direction
from .sessions import summarize_sessions
from .zones import detect_supply_demand_zones
from .order_blocks import detect_order_blocks


def run_backtest(df: pd.DataFrame, risk_tolerance: int, selected_sessions: list[str], lookahead_bars: int, max_signals: int) -> dict:
    trades: list[dict] = []
    start = max(80, len(df) // 3)
    step = max(4, lookahead_bars // 2)

    for end_idx in range(start, len(df) - lookahead_bars, step):
        if len(trades) >= max_signals:
            break
        sample = df.iloc[:end_idx].reset_index(drop=True)
        structure = detect_market_structure(sample)
        liquidity = detect_liquidity(sample, structure)
        order_blocks = detect_order_blocks(sample, structure)
        gaps = detect_fair_value_gaps(sample)
        zones = detect_supply_demand_zones(sample, order_blocks, structure)
        session_summary = summarize_sessions(sample, selected_sessions)
        ml_prediction = predict_direction(sample, structure, liquidity, order_blocks, gaps, session_summary)
        setup = build_trade_setup(
            sample,
            structure,
            liquidity,
            order_blocks,
            gaps,
            zones,
            ml_prediction,
            risk_tolerance,
            session_summary,
        )

        if setup["signal"] == "WAIT":
            continue

        future = df.iloc[end_idx : end_idx + lookahead_bars]
        outcome = _evaluate_trade(future, setup)
        trade = {
            "index": end_idx,
            "signal": setup["signal"],
            "direction": setup["direction"],
            "entry": setup["entry"],
            "stop_loss": setup["stop_loss"],
            "take_profit": setup["take_profit"],
            "risk_reward": setup["risk_reward"],
            **outcome,
        }
        trades.append(trade)

    wins = sum(1 for trade in trades if trade["outcome"] == "win")
    losses = sum(1 for trade in trades if trade["outcome"] == "loss")
    total = len(trades)
    pnl = [trade["pnl_r"] for trade in trades]
    equity = pd.Series(pnl).cumsum() if pnl else pd.Series(dtype=float)
    rolling_peak = equity.cummax() if not equity.empty else equity
    drawdown = ((rolling_peak - equity).max()) if not equity.empty else 0.0

    gross_profit = sum(value for value in pnl if value > 0)
    gross_loss = abs(sum(value for value in pnl if value < 0))
    profit_factor = gross_profit / gross_loss if gross_loss else gross_profit

    return {
        "total_trades": total,
        "wins": wins,
        "losses": losses,
        "win_rate": round((wins / total) * 100, 1) if total else 0.0,
        "expectancy": round(sum(pnl) / total, 2) if total else 0.0,
        "profit_factor": round(profit_factor, 2) if total else 0.0,
        "max_drawdown": round(float(drawdown), 2),
        "sample_trades": trades[:8],
    }


def _evaluate_trade(future: pd.DataFrame, setup: dict) -> dict:
    direction = setup["direction"]
    for _, candle in future.iterrows():
        if direction == "BUY":
            if candle["low"] <= setup["stop_loss"]:
                return {"outcome": "loss", "pnl_r": -1.0}
            if candle["high"] >= setup["take_profit"]:
                return {"outcome": "win", "pnl_r": round(setup["risk_reward"], 2)}
        if direction == "SELL":
            if candle["high"] >= setup["stop_loss"]:
                return {"outcome": "loss", "pnl_r": -1.0}
            if candle["low"] <= setup["take_profit"]:
                return {"outcome": "win", "pnl_r": round(setup["risk_reward"], 2)}
    return {"outcome": "timeout", "pnl_r": 0.0}

