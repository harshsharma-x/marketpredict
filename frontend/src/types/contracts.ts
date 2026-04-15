export type Timeframe = "1m" | "5m" | "15m" | "1h" | "4h" | "1D";
export type SessionName = "london" | "newyork";
export type Direction = "BUY" | "SELL" | "WAIT";
export type Outcome = "open" | "win" | "loss";

export interface MarketFilters {
  symbol: string;
  timeframe: Timeframe;
  risk_tolerance: number;
  sessions: SessionName[];
}

export interface Candle {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  session: string;
  kill_zone: boolean;
}

export interface StructurePoint {
  index: number;
  price: number;
  kind: string;
  label: string;
}

export interface StructureEvent {
  index: number;
  price: number;
  type: string;
  direction: string;
  broken_level: number;
}

export interface StructureData {
  trend: string;
  highs: StructurePoint[];
  lows: StructurePoint[];
  events: StructureEvent[];
  points: StructurePoint[];
  status: string;
  internal_state: {
    last_high_label: string;
    last_low_label: string;
    last_event?: StructureEvent | null;
  };
}

export interface LiquidityCluster {
  start_index: number;
  end_index: number;
  level: number;
  touches: number;
  bias: string;
}

export interface LiquiditySweep {
  index: number;
  direction: string;
  level: number;
  price: number;
  strength: number;
}

export interface LiquidityZone {
  index: number;
  price: number;
  direction: string;
  type: string;
}

export interface LiquidityData {
  equal_highs: LiquidityCluster[];
  equal_lows: LiquidityCluster[];
  sweeps: LiquiditySweep[];
  inducement_zones: LiquidityZone[];
}

export interface OrderBlock {
  index: number;
  direction: string;
  zone_low: number;
  zone_high: number;
  origin_event: string;
  score: number;
  mitigated: boolean;
  mitigation_index?: number | null;
  entry_reference: number;
}

export interface FairValueGap {
  index: number;
  direction: string;
  zone_low: number;
  zone_high: number;
  filled: boolean;
  fill_index?: number | null;
  fill_pct: number;
  score: number;
}

export interface SupplyDemandZone {
  index: number;
  type: string;
  zone_low: number;
  zone_high: number;
  strength: number;
  touches: number;
  origin: string;
}

export interface TradeSetup {
  signal: string;
  direction: Direction;
  entry: number;
  stop_loss: number;
  take_profit: number;
  risk_reward: number;
  confidence: number;
  probability_of_success: number;
  risk_level: string;
  rationale: string[];
}

export interface MLIndicators {
  rsi: number;
  macd_hist: number;
  bb_pct: number;
  williams_r: number;
  cci: number;
  stoch_k: number;
  stoch_d: number;
  volume_trend: number;
}

export interface MLPrediction {
  direction: "UP" | "DOWN";
  probability_up: number;
  probability_down: number;
  confidence: number;
  model: string;
  regime: string;
  top_contributors: Array<{
    feature: string;
    value: number;
    impact: number;
  }>;
  indicators: MLIndicators;
}

export interface SessionSummary {
  active_session: string;
  kill_zone: boolean;
  session_focus: boolean;
  selected_sessions: string[];
  institutional_window: boolean;
}

export interface AlertItem {
  symbol: string;
  timeframe: string;
  signal: string;
  message: string;
  timestamp: string;
}

export interface ChartContext {
  visible_start_index: number;
  visible_end_index: number;
  total_candles: number;
}

export interface AnalysisResponse {
  symbol: string;
  timeframe: string;
  generated_at: string;
  current_price: number;
  market_bias: string;
  structure: StructureData;
  liquidity: LiquidityData;
  order_blocks: OrderBlock[];
  fair_value_gaps: FairValueGap[];
  supply_demand_zones: SupplyDemandZone[];
  ml_prediction: MLPrediction;
  trade_setup: TradeSetup;
  sessions: SessionSummary;
  candles: Candle[];
  alerts: AlertItem[];
  chart_context?: ChartContext;
}

export interface BacktestTrade {
  index: number;
  signal: string;
  direction: string;
  entry: number;
  stop_loss: number;
  take_profit: number;
  risk_reward: number;
  outcome: string;
  pnl_r: number;
}

export interface BacktestResponse {
  symbol: string;
  timeframe: string;
  total_trades: number;
  wins: number;
  losses: number;
  win_rate: number;
  expectancy: number;
  profit_factor: number;
  max_drawdown: number;
  sample_trades: BacktestTrade[];
}

export interface JournalEntry {
  id: string;
  created_at: string;
  symbol: string;
  direction: Direction;
  thesis: string;
  entry: number;
  stop_loss: number;
  take_profit: number;
  outcome: Outcome;
  tags: string[];
}

export interface AssistantResponse {
  question: string;
  verdict: string;
  reasoning: string[];
  next_action: string;
}

// ── Scanner types ──────────────────────────────────────────────────────────────

export interface ScannerItem {
  symbol: string;
  price: number;
  pct_change: number;
  signal: string;
  direction: string;
  confidence: number;
  probability: number;
  risk_level: string;
  risk_reward: number;
  entry: number;
  stop_loss: number;
  take_profit: number;
  trend: string;
  structure_status: string;
  ob_count: number;
  active_obs: number;
  sweep_count: number;
  fvg_count: number;
  rsi: number;
  macd_hist: number;
  regime: string;
  kill_zone: boolean;
  high_24: number;
  low_24: number;
  volume: number;
  rel_volume: number;
  error: boolean;
}

export interface ScannerResponse {
  timeframe: string;
  count: number;
  results: ScannerItem[];
}

// ── Multi-Timeframe types ──────────────────────────────────────────────────────

export interface MTFSnapshot {
  timeframe: string;
  price: number;
  trend: string;
  status: string;
  signal: string;
  direction: string;
  confidence: number;
  probability_up: number;
  regime: string;
  indicators: MLIndicators;
  ob_count: number;
  sweep_count: number;
  fvg_count: number;
  events: StructureEvent[];
  last_event: StructureEvent | null;
  kill_zone: boolean;
  error: boolean;
}

export interface MTFResponse {
  symbol: string;
  base_timeframe: string;
  htf: MTFSnapshot;
  mtf: MTFSnapshot;
  ltf: MTFSnapshot;
  alignment: string;
  alignment_score: number;
  recommendation: string;
}
