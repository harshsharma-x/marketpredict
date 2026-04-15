"""
Fetch 2 years of historical OHLCV data for 20 stocks + 10 forex pairs using yfinance.
Data is saved as CSV files in backend/data/stocks/.

Run this script once (or periodically to refresh):
    python3 backend/fetch_stock_data.py            # fetch everything
    python3 backend/fetch_stock_data.py 1h 1D      # fetch specific timeframes
    python3 backend/fetch_stock_data.py --forex     # fetch forex only
    python3 backend/fetch_stock_data.py --stocks    # fetch stocks only
"""

from __future__ import annotations

import sys
from pathlib import Path

import pandas as pd
import yfinance as yf

# 20 selected blue-chip / high-volume stocks
STOCKS = [
    "AAPL",  # Apple
    "MSFT",  # Microsoft
    "GOOGL", # Alphabet
    "AMZN",  # Amazon
    "NVDA",  # NVIDIA
    "TSLA",  # Tesla
    "META",  # Meta
    "JPM",   # JPMorgan Chase
    "V",     # Visa
    "JNJ",   # Johnson & Johnson
    "UNH",   # UnitedHealth
    "XOM",   # ExxonMobil
    "WMT",   # Walmart
    "PG",    # Procter & Gamble
    "MA",    # Mastercard
    "HD",    # Home Depot
    "BAC",   # Bank of America
    "CVX",   # Chevron
    "KO",    # Coca-Cola
    "NFLX",  # Netflix
]

# Forex pairs: clean_name → yfinance ticker (=X suffix)
FOREX_MAP = {
    "EURUSD": "EURUSD=X",  # Euro / US Dollar
    "GBPUSD": "GBPUSD=X",  # British Pound / US Dollar
    "USDJPY": "USDJPY=X",  # US Dollar / Japanese Yen
    "USDCHF": "USDCHF=X",  # US Dollar / Swiss Franc
    "AUDUSD": "AUDUSD=X",  # Australian Dollar / US Dollar
    "USDCAD": "USDCAD=X",  # US Dollar / Canadian Dollar
    "NZDUSD": "NZDUSD=X",  # New Zealand Dollar / US Dollar
    "EURGBP": "EURGBP=X",  # Euro / British Pound
    "EURJPY": "EURJPY=X",  # Euro / Japanese Yen
    "GBPJPY": "GBPJPY=X",  # British Pound / Japanese Yen
    "XAUUSD": "GC=F",      # Gold / US Dollar (Gold Futures)
    "XAGUSD": "SI=F",      # Silver / US Dollar (Silver Futures)
}

# Timeframe → yfinance interval + period params
TIMEFRAME_MAP = {
    "1m":  {"interval": "1m",  "period": "7d"},       # yfinance limit: 7 days for 1m
    "5m":  {"interval": "5m",  "period": "60d"},       # limit: 60 days for 5m
    "15m": {"interval": "15m", "period": "60d"},       # limit: 60 days for 15m
    "1h":  {"interval": "1h",  "period": "730d"},      # 2 years
    "4h":  {"interval": "1h",  "period": "730d"},      # resample 1h → 4h
    "1D":  {"interval": "1d",  "period": "730d"},      # 2 years daily
}

DATA_DIR = Path(__file__).parent / "data" / "stocks"
DATA_DIR.mkdir(parents=True, exist_ok=True)


def _resample_to_4h(df: pd.DataFrame) -> pd.DataFrame:
    """Resample 1h data to 4h OHLCV."""
    df = df.set_index("timestamp")
    resampled = df.resample("4h", label="left", closed="left").agg(
        open=("open", "first"),
        high=("high", "max"),
        low=("low", "min"),
        close=("close", "last"),
        volume=("volume", "sum"),
    ).dropna()
    resampled.index.name = "timestamp"
    return resampled.reset_index()


def fetch_and_save(yf_ticker: str, save_name: str, timeframe: str) -> bool:
    """Fetch and save OHLCV data. yf_ticker is the yfinance symbol, save_name is the CSV filename prefix."""
    cfg = TIMEFRAME_MAP[timeframe]
    actual_interval = cfg["interval"]
    period = cfg["period"]

    try:
        ticker = yf.Ticker(yf_ticker)
        raw = ticker.history(interval=actual_interval, period=period, auto_adjust=True)
        if raw.empty:
            print(f"  [WARN] No data for {yf_ticker} {timeframe}")
            return False

        df = raw.reset_index().rename(columns={
            "Datetime": "timestamp",
            "Date": "timestamp",
            "Open": "open",
            "High": "high",
            "Low": "low",
            "Close": "close",
            "Volume": "volume",
        })[["timestamp", "open", "high", "low", "close", "volume"]]

        # Ensure UTC-aware timestamps
        if df["timestamp"].dt.tz is None:
            df["timestamp"] = df["timestamp"].dt.tz_localize("UTC")
        else:
            df["timestamp"] = df["timestamp"].dt.tz_convert("UTC")

        if timeframe == "4h":
            df = _resample_to_4h(df)

        # Forex volume from yfinance is often 0 — fill with synthetic relative volume
        if df["volume"].sum() == 0:
            df["volume"] = 1_000_000  # nominal placeholder

        path = DATA_DIR / f"{save_name}_{timeframe}.csv"
        df.to_csv(path, index=False)
        print(f"  [OK] {save_name} ({yf_ticker}) {timeframe}: {len(df)} bars → {path.name}")
        return True

    except Exception as exc:
        print(f"  [ERROR] {yf_ticker} {timeframe}: {exc}")
        return False


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    flags = {a for a in sys.argv[1:] if a.startswith("--")}

    fetch_stocks = "--forex" not in flags   # fetch stocks unless --forex only
    fetch_forex  = "--stocks" not in flags  # fetch forex unless --stocks only

    timeframes = args if args else list(TIMEFRAME_MAP.keys())

    symbols: list[tuple[str, str]] = []  # (yf_ticker, save_name)
    if fetch_stocks:
        symbols += [(s, s) for s in STOCKS]
    if fetch_forex:
        symbols += [(yf_t, clean) for clean, yf_t in FOREX_MAP.items()]

    print(f"Fetching {len(symbols)} symbols × {len(timeframes)} timeframes …\n")
    ok = fail = 0
    for tf in timeframes:
        print(f"── Timeframe: {tf} ──")
        for yf_t, name in symbols:
            if fetch_and_save(yf_t, name, tf):
                ok += 1
            else:
                fail += 1

    print(f"\nDone. {ok} saved, {fail} failed.")
    print(f"Data directory: {DATA_DIR}")


if __name__ == "__main__":
    main()
