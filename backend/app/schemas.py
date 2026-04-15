from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class MarketRequest(BaseModel):
    symbol: str = Field(default="AAPL", min_length=1, max_length=12)
    timeframe: Literal["1m", "5m", "15m", "1h", "4h", "1D"] = "15m"
    risk_tolerance: int = Field(default=55, ge=1, le=100)
    sessions: list[str] = Field(default_factory=lambda: ["london", "newyork"])


class Candle(BaseModel):
    timestamp: str
    open: float
    high: float
    low: float
    close: float
    volume: int
    session: str
    kill_zone: bool = False


class TradeSetup(BaseModel):
    signal: str
    direction: Literal["BUY", "SELL", "WAIT"]
    entry: float
    stop_loss: float
    take_profit: float
    risk_reward: float
    confidence: float
    probability_of_success: float
    risk_level: str
    rationale: list[str]


class AnalysisResponse(BaseModel):
    symbol: str
    timeframe: str
    generated_at: str
    current_price: float
    market_bias: str
    structure: dict[str, Any]
    liquidity: dict[str, Any]
    order_blocks: list[dict[str, Any]]
    fair_value_gaps: list[dict[str, Any]]
    supply_demand_zones: list[dict[str, Any]]
    ml_prediction: dict[str, Any]
    trade_setup: TradeSetup
    sessions: dict[str, Any]
    candles: list[Candle]
    alerts: list[dict[str, Any]]
    chart_context: dict[str, Any]


class BacktestRequest(MarketRequest):
    lookahead_bars: int = Field(default=16, ge=4, le=64)
    max_signals: int = Field(default=24, ge=4, le=120)


class BacktestResponse(BaseModel):
    symbol: str
    timeframe: str
    total_trades: int
    wins: int
    losses: int
    win_rate: float
    expectancy: float
    profit_factor: float
    max_drawdown: float
    sample_trades: list[dict[str, Any]]


class JournalEntryCreate(BaseModel):
    symbol: str
    direction: Literal["BUY", "SELL", "WAIT"]
    thesis: str
    entry: float
    stop_loss: float
    take_profit: float
    outcome: Literal["open", "win", "loss"] = "open"
    tags: list[str] = Field(default_factory=list)


class JournalEntry(JournalEntryCreate):
    id: str
    created_at: str


class AssistantQuestion(BaseModel):
    question: str = Field(min_length=4, max_length=500)
    symbol: str = Field(default="AAPL", min_length=1, max_length=12)
    timeframe: Literal["1m", "5m", "15m", "1h", "4h", "1D"] = "15m"
    risk_tolerance: int = Field(default=55, ge=1, le=100)
    sessions: list[str] = Field(default_factory=lambda: ["london", "newyork"])


# ── Scanner ────────────────────────────────────────────────────────────────────

class ScannerRequest(BaseModel):
    timeframe: Literal["1m", "5m", "15m", "1h", "4h", "1D"] = "1h"
    sessions: list[str] = Field(default_factory=lambda: ["london", "newyork"])
    risk_tolerance: int = Field(default=55, ge=1, le=100)


class ScannerItem(BaseModel):
    symbol: str
    price: float
    pct_change: float
    signal: str
    direction: str
    confidence: float
    probability: float
    risk_level: str
    risk_reward: float
    entry: float
    stop_loss: float
    take_profit: float
    trend: str
    structure_status: str
    ob_count: int
    active_obs: int
    sweep_count: int
    fvg_count: int
    rsi: float
    macd_hist: float
    regime: str
    kill_zone: bool
    high_24: float
    low_24: float
    volume: int
    rel_volume: float
    error: bool


class ScannerResponse(BaseModel):
    timeframe: str
    count: int
    results: list[ScannerItem]


# ── Multi-Timeframe ────────────────────────────────────────────────────────────

class MTFRequest(BaseModel):
    symbol: str = Field(default="AAPL", min_length=1, max_length=12)
    timeframe: Literal["1m", "5m", "15m", "1h", "4h", "1D"] = "1h"
    sessions: list[str] = Field(default_factory=lambda: ["london", "newyork"])
    risk_tolerance: int = Field(default=55, ge=1, le=100)


class MTFResponse(BaseModel):
    symbol: str
    base_timeframe: str
    htf: dict[str, Any]
    mtf: dict[str, Any]
    ltf: dict[str, Any]
    alignment: str
    alignment_score: float
    recommendation: str
