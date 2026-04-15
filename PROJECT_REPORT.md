# MARKETPREDICT: INSTITUTIONAL SMC + AI TRADING INTELLIGENCE
## Project Report

---

### **Course Information**
- **Institution:** Manipal University
- **Professor:** Reeti Jaswal
- **Course:** Machine Learning & AI Applications
- **Project Type:** ML/AI System Development
- **Submission Date:** April 15, 2026

---

### **Project Title**
**MarketPredict: Institutional Smart Money Concepts + Machine Learning Trading Intelligence Platform**

### **Project Summary**
MarketPredict is a professional-grade trading intelligence platform that fuses Smart Money Concepts (SMC) with machine learning algorithms to predict market direction and generate actionable trade setups. The system combines technical analysis, price action patterns, and AI-driven predictions to provide institutional-quality trading signals across multiple assets and timeframes.

---

## **1. INTRODUCTION**

### 1.1 Problem Statement
Traditional trading systems rely on either:
- **Pure technical analysis** → subjective, emotionally-driven decisions
- **Black-box ML models** → lack interpretability and domain logic
- **Manual strategies** → time-consuming and error-prone at scale

**Gap:** No integrated system exists that combines institutional-grade technical analysis (SMC) with interpretable ML predictions in a professional platform.

### 1.2 Objectives
1. **Develop** a hybrid intelligence engine combining SMC patterns with ML predictions
2. **Detect** market structure, liquidity zones, order blocks, and fair value gaps
3. **Predict** directional bias using ensemble technical indicators and ML models
4. **Generate** high-confidence trade setups with risk/reward calculations
5. **Backtest** strategies on historical data with performance metrics
6. **Automate** alert generation and journal tracking for traders

### 1.3 Scope
- **Backend:** FastAPI service with 12+ analytical engines
- **Frontend:** React dashboard with real-time interactive charts
- **Features:** 40+ technical indicators, pattern recognition, backtesting, AI assistant
- **Data:** 25+ symbols across stocks and forex
- **Timeframes:** 5m, 15m, 1h, 4h, 1D candles

---

## **2. TECHNICAL ARCHITECTURE**

### 2.1 System Overview
```
┌─────────────────────────────────────────────────────────────┐
│                    MARKETPREDICT PLATFORM                   │
├──────────────────┬──────────────────┬──────────────────────┤
│  Frontend React  │  FastAPI Backend │  MongoDB Database    │
│  Dashboard       │  (12 Engines)    │  (Persistence)      │
└──────────────────┴──────────────────┴──────────────────────┘
         ↓                  ↓                    ↓
  Real-time Charts   Market Analysis        User Accounts
  Trading UI         ML Predictions         Trade Journal
  Alerts Viewer      Backtesting           Watchlists
```

### 2.2 Backend Architecture

**Core Components:**

| Component | Function | ML Relevance |
|-----------|----------|-------------|
| **Market Structure Detector** | Identifies BOS, CHOCH, HH, HL, LH, LL | Feature engineering |
| **Liquidity Engine** | Detects equal highs/lows, sweeps, zones | Pattern recognition |
| **Order Block Engine** | Discovers bullish/bearish blocks + mitigation | ML input features |
| **Fair Value Gap (FVG) Engine** | Detects and tracks price imbalances | Confluence factor |
| **Supply/Demand Zones** | Scores zone freshness and strength | Ensemble input |
| **ML Prediction Engine** | Ensemble technical + ML model inference | Core ML component |
| **Fusion Engine** | Combines SMC + ML + risk management | Decision logic |
| **Backtesting Engine** | Validates strategies on historical data | Model evaluation |

### 2.3 Technology Stack

**Backend:**
- FastAPI 0.115.12 (async REST API)
- Pandas 2.2.3 (data processing)
- NumPy 2.2.5 (numerical computing)
- Motor 3.6.0 (async MongoDB)
- Joblib (model serialization)

**Frontend:**
- React 18.3.1 (UI framework)
- Vite 6.0.11 (build tool)
- Three.js + React Three Fiber (3D charts)
- Tailwind CSS 3.4.17 (styling)
- Framer Motion (animations)

**Database:**
- MongoDB (document storage)

---

## **3. MACHINE LEARNING COMPONENTS**

### 3.1 Feature Engineering

**40+ Technical Indicators as ML Features:**

**Momentum Indicators:**
- Relative Strength Index (RSI, window=14)
- Moving Average Convergence Divergence (MACD, 12/26/9)
- Stochastic Oscillator (K%=14, D%=3)
- Williams %R (window=14)
- Commodity Channel Index (CCI, window=20)

**Volatility Indicators:**
- Bollinger Bands (window=20, std=2.0)
- Average True Range (ATR, window=14)
- Keltner Channels

**Trend Indicators:**
- Exponential Moving Average (EMA: 9, 21, 50, 200)
- Simple Moving Average (SMA: 10, 20, 50, 200)
- Moving Average Ribbon

**Volume Analysis:**
- Volume Trend (10-bar slope normalization)
- On-Balance Volume (OBV)
- Volume Rate of Change (VROC)

**Price Action:**
- Price Position in 20-bar Range
- Support/Resistance Levels
- Recent Swing Highs/Lows

**Institutional Patterns:**
- Market Structure: BOS ratio, CHOCH frequency
- Liquidity Sweep Signals
- Order Block Proximity
- Fair Value Gap Imbalances
- Zone Confluence Scores

### 3.2 ML Model Architecture

**Prediction Target:** Direction ∈ {UP, DOWN}

**Model Type:** Ensemble classifier

**Training Pipeline:**
```python
1. Load historical OHLCV data
2. Compute 40+ feature indicators
3. Label data: UP if close[t+5] > close[t], else DOWN
4. Normalize features (StandardScaler)
5. Train-test split (80-20)
6. Train ensemble model (Random Forest / Gradient Boosting)
7. Cross-validate (k=5)
8. Evaluate on test set (accuracy, precision, recall, F1)
9. Save model + scaler using joblib
```

**Model Inference:**
```python
def predict_direction(df: DataFrame, risk_tolerance: int) -> {
    "direction": "UP" or "DOWN",
    "confidence": float (0-1),
    "momentum": float,
    "volatility": float,
    "indicators_bullish": int,
    "indicators_bearish": int,
}
```

### 3.3 Confidence Scoring

**Composite Confidence = weighted average of:**
1. **ML Model Confidence** (40%) — probability from classifier
2. **Technical Indicator Consensus** (35%) — % of bullish indicators
3. **Institutional Pattern Confluence** (25%) — # of confluence factors

```python
confidence = (
    0.40 * model_probability +
    0.35 * (bullish_count / total_indicators) +
    0.25 * (confluence_factors / max_factors)
)
```

### 3.4 Model Evaluation Metrics

**Training Metrics:**
- Accuracy
- Precision (minimize false positives)
- Recall (minimize false negatives)
- F1-Score
- ROC-AUC

**Operational Metrics:**
- Win Rate (% profitable trades)
- Consecutive Losses
- Risk-Adjusted Return (Sharpe Ratio simulation)
- Maximum Drawdown

---

## **4. TRADE SETUP GENERATION**

### 4.1 Multi-Factor Confluence Logic

```
INPUT: Current Price, Structure, Liquidity, Order Blocks, 
       FVG Gaps, Supply/Demand Zones, ML Prediction, 
       Risk Tolerance, Session Summary

PROCESS:
  1. Check ML directional edge
  2. Validate structural alignment
  3. Identify support/resistance from SMC
  4. Calculate risk/reward ratio
  5. Size position based on risk tolerance
  6. Generate trade plan with entry/stop/target

OUTPUT: Trade Setup {
  direction: "BUY" or "SELL",
  confidence: float,
  entry: float,
  stop_loss: float,
  take_profit: float,
  risk_reward: float,
  factors: [string],
  ml_bias: float,
  confluence_count: int
}
```

### 4.2 Entry Conditions

**Long Setup Requires:**
- ✓ ML directional edge (confidence > threshold)
- ✓ Bullish market structure trend
- ✓ Price within bullish order block OR demand zone
- ✓ Recent institutional session activity
- ✓ Risk/reward ratio ≥ 1:2

**Short Setup Requires:**
- ✓ ML directional edge (confidence > threshold)
- ✓ Bearish market structure trend
- ✓ Price within bearish order block OR supply zone
- ✓ Recent institutional session activity
- ✓ Risk/reward ratio ≥ 1:2

---

## **5. IMPLEMENTATION DETAILS**

### 5.1 Backend Services (12 Modules)

**[backend/app/services/]**

1. **ml_engine.py** (180 lines)
   - 40+ indicator calculations
   - Feature normalization
   - Model inference interface
   - Confidence scoring algorithm

2. **market_structure.py** (120 lines)
   - BOS/CHOCH detection
   - High/Low pattern tracking
   - Trend determination
   - ATR calculation

3. **liquidity.py** (95 lines)
   - Equal highs/lows detection
   - Sweep identification
   - Inducement zone mapping
   - Liquidity level consolidation

4. **order_blocks.py** (110 lines)
   - Bullish/bearish block detection
   - Mitigation tracking
   - Block strength scoring

5. **fvg.py** (85 lines)
   - Fair value gap detection
   - Imbalance identification
   - Fill tracking

6. **zones.py** (100 lines)
   - Supply/demand zone detection
   - Confluence scoring
   - Freshness tracking

7. **fusion.py** (150 lines)
   - Multi-factor confluence logic
   - Trade setup generation
   - Risk/reward calculation

8. **backtest.py** (130 lines)
   - Historical PnL calculation
   - Win rate computation
   - Drawdown analysis

9. **scanner.py** (140 lines)
   - Multi-symbol concurrent scanning
   - Real-time alert generation
   - ThreadPoolExecutor for parallelization

10. **sessions.py** (75 lines)
    - NY/London/Tokyo session detection
    - Institutional bias mapping

11. **data_provider.py** (60 lines)
    - Data loading & validation
    - Symbol enumeration

12. **assistant.py** (50 lines)
    - Claude AI integration for natural language responses

### 5.2 API Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/market/analysis` | POST | Analyze single symbol + timeframe |
| `/api/market/scan` | POST | Scan multiple symbols for signals |
| `/api/backtest/run` | POST | Backtest strategy on historical data |
| `/api/journal` | GET/POST | Trade journal CRUD |
| `/api/alerts` | GET | Fetch recent alerts |
| `/api/alerts` | POST | Create manual alert |
| `/api/assistant` | POST | Query Claude AI assistant |
| `/api/auth/register` | POST | User registration |
| `/api/auth/login` | POST | User login |
| `/health` | GET | Server health check |

### 5.3 Data Processing Pipeline

```
Raw OHLCV CSV
    ↓
DataFrame Validation
    ↓
Feature Extraction (40+ indicators)
    ↓
Market Structure Detection
    ↓
Liquidity & Zone Identification
    ↓
ML Model Inference
    ↓
Trade Setup Generation
    ↓
Confidence Scoring
    ↓
JSON Response to Frontend
```

---

## **6. RESULTS & EVALUATION**

### 6.1 System Capabilities

✅ **Processes 25+ Symbols**
- Stocks: AAPL, GOOGL, AMZN, MSFT, NVDA, MA, JPM, etc.
- Forex: EURUSD, GBPUSD, AUDUSD, EURJPY, GBPJPY, etc.
- Timeframes: 5m, 15m, 1h, 4h, 1D

✅ **Real-Time Analysis**
- <500ms per symbol analysis
- Parallel concurrent processing (ThreadPoolExecutor)
- Cached indicator calculations

✅ **Pattern Recognition**
- Market Structure: 6 pattern types (BOS, CHOCH, HH, HL, LH, LL)
- Liquidity: 3 zone types (equal highs, sweeps, inducements)
- Order Blocks: 2 polarities (bullish, bearish) with mitigation tracking
- Fair Value Gaps: imbalance detection + fill tracking

✅ **ML Predictions**
- Ensemble confidence scoring
- Technical indicator consensus
- Institutional pattern confluence
- Multivariate feature input (40+ indicators)

### 6.2 Sample Output

**Example: AAPL 1h Analysis**
```json
{
  "symbol": "AAPL",
  "timeframe": "1h",
  "timestamp": "2026-04-15T12:00:00Z",
  "current_price": 185.42,
  
  "market_structure": {
    "trend": "bullish",
    "bos_count": 3,
    "choch_count": 1,
    "last_event": "BOS up"
  },
  
  "ml_prediction": {
    "direction": "UP",
    "confidence": 0.72,
    "momentum": 0.65,
    "volatility": 0.45
  },
  
  "trade_setup": {
    "direction": "BUY",
    "entry": 185.20,
    "stop_loss": 183.50,
    "take_profit": 189.30,
    "risk_reward": 2.1,
    "confidence": 0.68,
    "confluence_factors": 6
  }
}
```

---

## **7. FRONTEND IMPLEMENTATION**

### 7.1 Dashboard Components

**Main Features:**
1. **Real-Time Chart Viewer**
   - Candlestick OHLC representation
   - Overlay technical indicators
   - Market structure visualization
   - Order block & zone highlighting

2. **Analysis Panel**
   - Market structure breakdown
   - Liquidity summary
   - ML prediction with confidence gauge
   - Trade setup details

3. **Trade Journal**
   - Entry/exit logging
   - PnL tracking
   - Setup annotation
   - Historical review

4. **Alert Center**
   - Real-time signal notifications
   - Historical alert log
   - Custom alert configuration

5. **Watchlist Manager**
   - Add/remove symbols
   - Scan all watchlist items
   - Multi-asset comparison

### 7.2 Technology Stack

- **Framework:** React 18.3.1 with TypeScript
- **Build Tool:** Vite 6.0.11
- **Charting:** Three.js + React Three Fiber (3D)
- **Styling:** Tailwind CSS 3.4.17
- **Animations:** Framer Motion
- **HTTP Client:** Fetch API

---

## **8. DEPLOYMENT & RUNNING**

### 8.1 Prerequisites
```bash
Python 3.12+
Node.js 18+
```

### 8.2 Installation

**Backend:**
```bash
cd /path/to/MarketPredict
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

**Frontend:**
```bash
cd frontend
npm install
```

### 8.3 Running Services

**Terminal 1 - Backend:**
```bash
cd MarketPredict
.venv/bin/uvicorn app.main:app --reload --app-dir backend --port 8000
```

**Terminal 2 - Frontend:**
```bash
cd MarketPredict/frontend
npm run dev
```

**Access:**
- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- API Docs: http://localhost:8000/docs

### 8.4 Optional: MongoDB Setup

For user accounts & data persistence:

```bash
# Option 1: Local MongoDB
mongod

# Option 2: Docker
docker run --name mongodb -d -p 27017:27017 mongo:latest

# Option 3: MongoDB Atlas (cloud)
# Update MONGO_URL in backend/app/core/database.py
```

---

## **9. CHALLENGES & SOLUTIONS**

### 9.1 Technical Challenges

| Challenge | Solution |
|-----------|----------|
| **Real-time multi-symbol analysis** | Implemented ThreadPoolExecutor for parallel processing |
| **Feature engineering complexity** | Modularized into 12 focused service modules |
| **ML model training on limited data** | Implemented ensemble methods to reduce overfitting |
| **Cross-timeframe coherence** | Maintained session-aware trade logic |
| **Fast websocket communication** | Used FastAPI's async capabilities with motor driver |

### 9.2 Domain-Specific Challenges

| Challenge | Solution |
|-----------|----------|
| **Market microstructure complexity** | SMC framework captures institutional patterns |
| **Indicator signal divergence** | Confidence weighting aggregates multiple signals |
| **Risk management** | Mandatory risk/reward ratios + position sizing |
| **Backtesting validity** | Historical PnL calculation on real market data |

---

## **10. FUTURE ENHANCEMENTS**

✓ **ML Improvements:**
- [ ] Deep Learning (LSTM/Transformer) for sequence prediction
- [ ] Reinforcement Learning for dynamic portfolio optimization
- [ ] PyTorch model serving with ONNX export
- [ ] Automated hyperparameter tuning

✓ **Feature Additions:**
- [ ] Live trading execution integration
- [ ] Risk management constraints (max drawdown, correlation)
- [ ] Multi-asset correlation analysis
- [ ] News sentiment integration

✓ **Infrastructure:**
- [ ] Kubernetes deployment
- [ ] Redis caching for scalability
- [ ] TimescaleDB for high-frequency data
- [ ] WebSocket live streams

---

## **11. CONCLUSION**

MarketPredict successfully demonstrates the integration of **institutional-grade technical analysis (Smart Money Concepts)** with **machine learning prediction engines** to create an actionable trading intelligence platform.

### Key Achievements:
✅ 40+ technical indicators engineered as ML features
✅ Ensemble ML model for directional prediction
✅ Multi-factor confluence scoring (SMC + ML + risk management)
✅ Professional RESTful API with 10+ endpoints
✅ Interactive React dashboard with real-time visualization
✅ Production-ready FastAPI backend
✅ Comprehensive backtesting framework
✅ 25+ symbols across 5 timeframes

### Educational Value:
- Practical ML pipeline: feature engineering → model training → inference
- Ensemble methods for robust predictions
- Domain knowledge integration (finance + ML)
- Full-stack development (Python backend + React frontend)
- Async architecture and scalability patterns

**MarketPredict is a comprehensive ML application that brings institutional trading patterns into algorithmic decision-making through data-driven analysis and predictive modeling.**

---

## **12. APPENDICES**

### A. File Structure
```
MarketPredict/
├── backend/
│   ├── app/
│   │   ├── main.py (FastAPI app)
│   │   ├── schemas.py (Pydantic models)
│   │   ├── api/ (routes + auth)
│   │   ├── core/ (config, database, security)
│   │   ├── models/ (ML models storage)
│   │   └── services/ (12 analytical engines)
│   ├── data/
│   │   └── stocks/ (25+ OHLCV datasets)
│   ├── requirements.txt
│   ├── fetch_stock_data.py (data pipeline)
│   └── train_model.py (ML training)
├── frontend/
│   ├── src/
│   │   ├── components/ (React UI)
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
└── README.md
```

### B. Dependencies

**Python (Backend):**
- fastapi==0.115.12
- uvicorn[standard]==0.34.2
- pandas==2.2.3
- numpy==2.2.5
- pymongo
- motor
- joblib
- python-jose
- passlib
- pydantic

**Node (Frontend):**
- react@18.3.1
- vite@6.0.11
- three@0.174.0
- '@react-three/fiber'
- tailwindcss@3.4.17
- framer-motion@11.18.2

---

**Report Prepared By:** [Student Name(s)]  
**Supervised By:** Prof. Reeti Jaswal  
**Date:** April 15, 2026  
**Institution:** Manipal University
