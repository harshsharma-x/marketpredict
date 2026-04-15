# MarketPredict: Institutional SMC + AI Trading Intelligence

Professional-grade trading intelligence platform that fuses:

- Smart Money Concepts
- Machine learning direction prediction
- Price action and session-based execution logic

## Stack

- Frontend: React, Vite, Tailwind CSS, Framer Motion, React Three Fiber
- Backend: FastAPI, Pandas, NumPy

## Backend modules

- Market Structure Detector: BOS, CHOCH, HH, HL, LH, LL
- Liquidity Engine: equal highs/lows, sweeps, inducement zones
- Order Block Engine: bullish/bearish OB discovery with mitigation status
- FVG Engine: imbalance detection and fill tracking
- Supply/Demand Engine: zone scoring and freshness
- AI Fusion Engine: ML bias + SMC confluence + trade plan generation
- Backtesting Engine
- Trade Journal storage
- Smart alert generation
- AI trading assistant endpoint

## Run the backend

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
.venv/bin/uvicorn app.main:app --reload --app-dir backend
```

## Run the frontend

```bash
cd frontend
npm install
npm run dev
```

## API endpoints

- `POST /api/market/analysis`
- `POST /api/backtest/run`
- `GET /api/journal`
- `POST /api/journal`
- `GET /api/alerts`
- `POST /api/assistant`
- `GET /health`

## Notes

- The frontend falls back to a polished demo dataset if the backend is offline.
- Journal and alert data persist to `backend/data/`.
