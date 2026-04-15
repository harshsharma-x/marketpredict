from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter

from app.schemas import (
    AnalysisResponse,
    AssistantQuestion,
    BacktestRequest,
    BacktestResponse,
    JournalEntry,
    JournalEntryCreate,
    MarketRequest,
    MTFRequest,
    MTFResponse,
    ScannerRequest,
    ScannerResponse,
)
from app.services.assistant import answer_question
from app.services.backtest import run_backtest
from app.services.data_provider import generate_market_data
from app.services.fusion import build_trade_setup
from app.services.fvg import detect_fair_value_gaps
from app.services.journal import create_journal_entry, list_alerts, list_journal_entries, persist_alerts
from app.services.liquidity import detect_liquidity
from app.services.market_structure import detect_market_structure
from app.services.ml_engine import predict_direction
from app.services.mtf import analyse_mtf
from app.services.order_blocks import detect_order_blocks
from app.services.scanner import scan_all_stocks
from app.services.sessions import label_sessions, summarize_sessions
from app.services.zones import detect_supply_demand_zones

router = APIRouter(prefix="/api", tags=["smc-ai"])


# ── Core analysis pipeline ─────────────────────────────────────────────────────

def _run_analysis(payload: MarketRequest) -> dict:
    frame = generate_market_data(payload.symbol, payload.timeframe)
    frame = label_sessions(frame)
    structure = detect_market_structure(frame)
    liquidity = detect_liquidity(frame, structure)
    order_blocks = detect_order_blocks(frame, structure)
    gaps = detect_fair_value_gaps(frame)
    zones = detect_supply_demand_zones(frame, order_blocks, structure)
    session_summary = summarize_sessions(frame, payload.sessions)
    ml_prediction = predict_direction(frame, structure, liquidity, order_blocks, gaps, session_summary)
    trade_setup = build_trade_setup(
        frame,
        structure,
        liquidity,
        order_blocks,
        gaps,
        zones,
        ml_prediction,
        payload.risk_tolerance,
        session_summary,
    )

    alerts = _build_alerts(payload.symbol, payload.timeframe, frame, trade_setup, structure, liquidity)
    persisted_alerts = persist_alerts(alerts)

    return {
        "symbol": payload.symbol.upper(),
        "timeframe": payload.timeframe,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "current_price": round(float(frame.iloc[-1]["close"]), 4),
        "market_bias": f"{ml_prediction['direction']} / {structure['trend'].upper()}",
        "structure": structure,
        "liquidity": liquidity,
        "order_blocks": order_blocks,
        "fair_value_gaps": gaps,
        "supply_demand_zones": zones,
        "ml_prediction": ml_prediction,
        "trade_setup": trade_setup,
        "sessions": session_summary,
        "candles": [
            {
                "timestamp": row["timestamp"].isoformat(),
                "open": float(row["open"]),
                "high": float(row["high"]),
                "low": float(row["low"]),
                "close": float(row["close"]),
                "volume": int(row["volume"]),
                "session": row["session"],
                "kill_zone": bool(row["kill_zone"]),
            }
            for _, row in frame.tail(180).iterrows()
        ],
        "alerts": persisted_alerts,
        "chart_context": {
            "visible_start_index": max(0, len(frame) - 180),
            "visible_end_index": len(frame) - 1,
            "total_candles": len(frame),
        },
    }


def _build_alerts(symbol: str, timeframe: str, frame, setup: dict, structure: dict, liquidity: dict) -> list[dict]:
    alerts: list[dict] = []
    latest_event = structure["internal_state"]["last_event"]
    timestamp = frame.iloc[-1]["timestamp"].isoformat()

    if setup["signal"] != "WAIT":
        alerts.append(
            {
                "symbol": symbol.upper(),
                "timeframe": timeframe,
                "signal": setup["signal"],
                "message": f"{setup['signal']} confluence detected with {setup['confidence']}% confidence.",
                "timestamp": timestamp,
            }
        )
    if latest_event:
        alerts.append(
            {
                "symbol": symbol.upper(),
                "timeframe": timeframe,
                "signal": latest_event["type"],
                "message": f"{latest_event['type']} {latest_event['direction']} confirmed at {latest_event['price']:.2f}.",
                "timestamp": timestamp,
            }
        )
    if liquidity.get("sweeps"):
        latest_sweep = liquidity["sweeps"][-1]
        alerts.append(
            {
                "symbol": symbol.upper(),
                "timeframe": timeframe,
                "signal": "LIQUIDITY SWEEP",
                "message": f"{latest_sweep['direction'].upper()} sweep tapped {latest_sweep['level']:.2f}.",
                "timestamp": timestamp,
            }
        )
    return alerts


# ── Routes ─────────────────────────────────────────────────────────────────────

@router.post("/market/analysis", response_model=AnalysisResponse)
def market_analysis(payload: MarketRequest) -> AnalysisResponse:
    return AnalysisResponse(**_run_analysis(payload))


@router.post("/backtest/run", response_model=BacktestResponse)
def backtest_run(payload: BacktestRequest) -> BacktestResponse:
    frame = label_sessions(generate_market_data(payload.symbol, payload.timeframe))
    results = run_backtest(frame, payload.risk_tolerance, payload.sessions, payload.lookahead_bars, payload.max_signals)
    return BacktestResponse(symbol=payload.symbol.upper(), timeframe=payload.timeframe, **results)


@router.post("/scanner/run", response_model=ScannerResponse)
def scanner_run(payload: ScannerRequest) -> ScannerResponse:
    results = scan_all_stocks(payload.timeframe, payload.sessions, payload.risk_tolerance)
    return ScannerResponse(
        timeframe=payload.timeframe,
        count=len(results),
        results=results,
    )


@router.post("/mtf/analysis", response_model=MTFResponse)
def mtf_analysis(payload: MTFRequest) -> MTFResponse:
    result = analyse_mtf(payload.symbol, payload.timeframe, payload.sessions, payload.risk_tolerance)
    return MTFResponse(**result)


@router.get("/journal", response_model=list[JournalEntry])
def journal_list() -> list[JournalEntry]:
    return [JournalEntry(**entry) for entry in list_journal_entries()]


@router.post("/journal", response_model=JournalEntry)
def journal_create(payload: JournalEntryCreate) -> JournalEntry:
    return JournalEntry(**create_journal_entry(payload.model_dump()))


@router.get("/alerts")
def alerts_list() -> list[dict]:
    return list_alerts()


@router.post("/assistant")
def assistant_query(payload: AssistantQuestion) -> dict:
    analysis = _run_analysis(
        MarketRequest(
            symbol=payload.symbol,
            timeframe=payload.timeframe,
            risk_tolerance=payload.risk_tolerance,
            sessions=payload.sessions,
        )
    )
    return answer_question(payload.question, analysis)
