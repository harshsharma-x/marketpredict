from __future__ import annotations

import zlib
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pandas as pd

# ---------------------------------------------------------------------------
# Real-data configuration
# ---------------------------------------------------------------------------

_DATA_DIR = Path(__file__).resolve().parents[2] / "data" / "stocks"

# 20 stocks + 10 forex pairs that have pre-fetched historical data
STOCK_SYMBOLS = {
    "AAPL", "MSFT", "GOOGL", "AMZN", "NVDA", "TSLA", "META",
    "JPM", "V", "JNJ", "UNH", "XOM", "WMT", "PG", "MA",
    "HD", "BAC", "CVX", "KO", "NFLX",
}

FOREX_SYMBOLS = {
    "EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD",
    "USDCAD", "NZDUSD", "EURGBP", "EURJPY", "GBPJPY",
    "XAUUSD", "XAGUSD",
}

SUPPORTED_SYMBOLS = STOCK_SYMBOLS | FOREX_SYMBOLS

# How many bars to keep per timeframe (keeps the most recent candles)
_PERIODS: dict[str, int] = {
    "1m": 320,
    "5m": 320,
    "15m": 280,
    "1h":  240,
    "4h":  210,
    "1D":  220,
}


def _load_real_data(symbol: str, timeframe: str) -> pd.DataFrame | None:
    """Load pre-fetched CSV file, return None if missing."""
    path = _DATA_DIR / f"{symbol.upper()}_{timeframe}.csv"
    if not path.exists():
        return None
    try:
        df = pd.read_csv(path, parse_dates=["timestamp"])
        # Ensure column names are lowercase
        df.columns = [c.lower() for c in df.columns]
        required = {"timestamp", "open", "high", "low", "close", "volume"}
        if not required.issubset(df.columns):
            return None
        # Ensure UTC-aware timestamps
        if df["timestamp"].dt.tz is None:
            df["timestamp"] = df["timestamp"].dt.tz_localize("UTC")
        else:
            df["timestamp"] = df["timestamp"].dt.tz_convert("UTC")
        df = df.sort_values("timestamp").reset_index(drop=True)
        # Keep only the most recent N bars
        n = _PERIODS.get(timeframe, 240)
        df = df.tail(n).reset_index(drop=True)
        numeric = ["open", "high", "low", "close"]
        df[numeric] = df[numeric].round(4)
        df["volume"] = df["volume"].fillna(0).astype(int)
        return df
    except Exception:
        return None


# ---------------------------------------------------------------------------
# Simulation fallback (unchanged logic, kept for unsupported symbols/TFs)
# ---------------------------------------------------------------------------

@dataclass(frozen=True)
class TimeframeConfig:
    freq: str
    periods: int
    sigma: float
    drift: float


TIMEFRAME_CONFIG: dict[str, TimeframeConfig] = {
    "1m": TimeframeConfig(freq="1min", periods=320, sigma=0.0031, drift=0.00008),
    "5m": TimeframeConfig(freq="5min", periods=320, sigma=0.0042, drift=0.00012),
    "15m": TimeframeConfig(freq="15min", periods=280, sigma=0.0060, drift=0.00018),
    "1h": TimeframeConfig(freq="1h", periods=240, sigma=0.0085, drift=0.00028),
    "4h": TimeframeConfig(freq="4h", periods=210, sigma=0.0105, drift=0.00034),
    "1D": TimeframeConfig(freq="1D", periods=220, sigma=0.0130, drift=0.00055),
}


def _stable_seed(symbol: str, timeframe: str) -> int:
    return zlib.crc32(f"{symbol.upper()}:{timeframe}".encode("utf-8")) & 0xFFFFFFFF


def _base_price(seed: int) -> float:
    return 90 + (seed % 160)


def _session_bias(hours: pd.Series) -> np.ndarray:
    london = np.where((hours >= 7) & (hours < 11), 1.3, 0.0)
    newyork = np.where((hours >= 13) & (hours < 17), 1.6, 0.0)
    kill_zone = np.where(((hours >= 7) & (hours < 10)) | ((hours >= 13) & (hours < 16)), 1.0, 0.0)
    return london + newyork + kill_zone


def _simulate_market_data(symbol: str, timeframe: str) -> pd.DataFrame:
    config = TIMEFRAME_CONFIG[timeframe]
    seed = _stable_seed(symbol, timeframe)
    rng = np.random.default_rng(seed)
    periods = config.periods
    trend_direction = 1 if seed % 2 == 0 else -1

    end = pd.Timestamp.utcnow().floor(config.freq)
    index = pd.date_range(end=end, periods=periods, freq=config.freq, tz="UTC")
    t = np.linspace(0, 1, periods)
    hours = pd.Series(index.hour, index=index)

    cyclical_component = np.sin(np.linspace(0, 8 * np.pi, periods)) * 0.0018
    trend_component = trend_direction * (config.drift + t * config.drift * 2.2)
    noise = rng.normal(0, config.sigma, periods)
    session_component = _session_bias(hours) * rng.normal(0.00015, 0.00008, periods)

    returns = trend_component + cyclical_component + noise + session_component
    close = _base_price(seed) * np.cumprod(1 + returns)
    close = pd.Series(close).rolling(2, min_periods=1).mean().to_numpy()

    open_ = np.concatenate([[close[0] * (1 - noise[0] * 0.3)], close[:-1]])
    base_range = np.abs(rng.normal(config.sigma * 22, config.sigma * 6, periods))
    wick_boost = 1 + (_session_bias(hours) / 4)
    high = np.maximum(open_, close) + base_range * wick_boost
    low = np.minimum(open_, close) - base_range * wick_boost

    volume = (
        120_000
        + np.abs(np.diff(np.concatenate([[close[0]], close]))) * 180_000
        + rng.integers(15_000, 60_000, periods)
    )
    volume = volume.astype(int)

    df = pd.DataFrame(
        {
            "timestamp": index,
            "open": open_,
            "high": high,
            "low": low,
            "close": close,
            "volume": volume,
        }
    )

    _inject_institutional_pattern(df, rng, trend_direction)
    df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True)
    numeric_columns = ["open", "high", "low", "close"]
    df[numeric_columns] = df[numeric_columns].round(4)
    return df


def _inject_institutional_pattern(df: pd.DataFrame, rng: np.random.Generator, trend_direction: int) -> None:
    """Add engineered equal highs/lows, displacement, and re-accumulation."""
    n = len(df)
    if n < 80:
        return

    anchor = n - 36
    price = float(df.loc[anchor, "close"])
    impulse = price * 0.014

    if trend_direction > 0:
        equal_low = price - impulse * 0.55
        for idx in (anchor, anchor + 4, anchor + 8):
            df.loc[idx, ["open", "close"]] = [equal_low + impulse * 0.10, equal_low + impulse * 0.18]
            df.loc[idx, "low"] = equal_low
            df.loc[idx, "high"] = equal_low + impulse * 0.35
        sweep_idx = anchor + 10
        df.loc[sweep_idx, ["open", "close"]] = [equal_low + impulse * 0.12, equal_low + impulse * 0.42]
        df.loc[sweep_idx, "low"] = equal_low - impulse * 0.18
        df.loc[sweep_idx, "high"] = equal_low + impulse * 0.50
        df.loc[sweep_idx : sweep_idx + 5, "close"] = np.linspace(
            equal_low + impulse * 0.42,
            equal_low + impulse * 1.65,
            6,
        )
        df.loc[sweep_idx + 1 : sweep_idx + 5, "open"] = df.loc[sweep_idx : sweep_idx + 4, "close"].to_numpy()
        df.loc[sweep_idx + 1 : sweep_idx + 5, "high"] = df.loc[sweep_idx + 1 : sweep_idx + 5, ["open", "close"]].max(axis=1) + impulse * 0.24
        df.loc[sweep_idx + 1 : sweep_idx + 5, "low"] = df.loc[sweep_idx + 1 : sweep_idx + 5, ["open", "close"]].min(axis=1) - impulse * 0.10
        retrace_idx = sweep_idx + 8
        zone_price = df.loc[sweep_idx - 1, "low"] + impulse * 0.12
        df.loc[retrace_idx : retrace_idx + 3, "low"] = zone_price + rng.normal(0, impulse * 0.02, 4)
        df.loc[retrace_idx : retrace_idx + 3, "close"] = np.linspace(
            zone_price + impulse * 0.18,
            zone_price + impulse * 0.58,
            4,
        )
        df.loc[retrace_idx : retrace_idx + 3, "high"] = df.loc[retrace_idx : retrace_idx + 3, "close"] + impulse * 0.22
        df.loc[retrace_idx : retrace_idx + 3, "open"] = df.loc[retrace_idx : retrace_idx + 3, "close"] - impulse * 0.11
        df.loc[sweep_idx : retrace_idx + 3, "volume"] *= 2
    else:
        equal_high = price + impulse * 0.55
        for idx in (anchor, anchor + 4, anchor + 8):
            df.loc[idx, ["open", "close"]] = [equal_high - impulse * 0.10, equal_high - impulse * 0.18]
            df.loc[idx, "high"] = equal_high
            df.loc[idx, "low"] = equal_high - impulse * 0.35
        sweep_idx = anchor + 10
        df.loc[sweep_idx, ["open", "close"]] = [equal_high - impulse * 0.12, equal_high - impulse * 0.42]
        df.loc[sweep_idx, "high"] = equal_high + impulse * 0.18
        df.loc[sweep_idx, "low"] = equal_high - impulse * 0.50
        df.loc[sweep_idx : sweep_idx + 5, "close"] = np.linspace(
            equal_high - impulse * 0.42,
            equal_high - impulse * 1.65,
            6,
        )
        df.loc[sweep_idx + 1 : sweep_idx + 5, "open"] = df.loc[sweep_idx : sweep_idx + 4, "close"].to_numpy()
        df.loc[sweep_idx + 1 : sweep_idx + 5, "high"] = df.loc[sweep_idx + 1 : sweep_idx + 5, ["open", "close"]].max(axis=1) + impulse * 0.10
        df.loc[sweep_idx + 1 : sweep_idx + 5, "low"] = df.loc[sweep_idx + 1 : sweep_idx + 5, ["open", "close"]].min(axis=1) - impulse * 0.24
        retrace_idx = sweep_idx + 8
        zone_price = df.loc[sweep_idx - 1, "high"] - impulse * 0.12
        df.loc[retrace_idx : retrace_idx + 3, "high"] = zone_price + rng.normal(0, impulse * 0.02, 4)
        df.loc[retrace_idx : retrace_idx + 3, "close"] = np.linspace(
            zone_price - impulse * 0.18,
            zone_price - impulse * 0.58,
            4,
        )
        df.loc[retrace_idx : retrace_idx + 3, "low"] = df.loc[retrace_idx : retrace_idx + 3, "close"] - impulse * 0.22
        df.loc[retrace_idx : retrace_idx + 3, "open"] = df.loc[retrace_idx : retrace_idx + 3, "close"] + impulse * 0.11
        df.loc[sweep_idx : retrace_idx + 3, "volume"] *= 2

    df["high"] = df[["open", "close", "high"]].max(axis=1)
    df["low"] = df[["open", "close", "low"]].min(axis=1)


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

def generate_market_data(symbol: str, timeframe: str) -> pd.DataFrame:
    """
    Return OHLCV DataFrame for the given symbol and timeframe.

    Priority:
      1. Pre-fetched real data from data/stocks/<SYMBOL>_<TF>.parquet
      2. Simulated data (fallback for unsupported symbols or missing files)
    """
    real = _load_real_data(symbol, timeframe)
    if real is not None:
        return real
    return _simulate_market_data(symbol, timeframe)
