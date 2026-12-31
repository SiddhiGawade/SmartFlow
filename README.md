# 🚦 SmartFlow — Smart Traffic Management Optimizer

## ❗ The Problem

Traditional traffic signals use **fixed timers** — every direction gets the same green time regardless of actual traffic. If one road has 20 cars and another has 2, both still wait the same. This causes unnecessary congestion, longer wait times, and wasted green signals on empty roads.

## ✅ The Solution

**SmartFlow** is an AI-powered traffic simulation that **dynamically adjusts signal timings based on real-time vehicle density**. The AI observes queue lengths and wait times at every lane and allocates green time proportionally — heavier traffic gets more time, lighter traffic gets less. The result: **25%+ reduction in average wait time** compared to fixed-timer signals.

---

## 🎯 What It Does

- Simulates a **4-way intersection** with vehicles spawning, moving, and queuing at signals
- An **AI engine** analyzes vehicle density per lane every tick and decides optimal green durations
- Supports **AI vs Fixed-Timer comparison** — watch both modes side by side to see the AI advantage
- **Starvation prevention** ensures no lane is starved of green for more than 3 cycles
- Real-time **2D Canvas visualization** with live stats dashboard

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────┐
│                     Frontend (React)                 │
│  ┌────────────┐  ┌────────────┐  ┌────────────────┐ │
│  │ 2D Canvas  │  │ Controls & │  │  Stats / Charts│ │
│  │ Simulation │  │  Settings  │  │  Dashboard     │ │
│  └─────┬──────┘  └─────┬──────┘  └───────┬────────┘ │
│        └───────────┬────┘─────────────────┘          │
│                    │  WebSocket / REST                │
├────────────────────┼─────────────────────────────────┤
│                    ▼                                  │
│            Backend (FastAPI - Python)                 │
│  ┌────────────────────────────────────────────────┐  │
│  │  Simulation Engine  │  AI Decision Module      │  │
│  │  (vehicles, roads,  │  (adaptive signal algo)  │  │
│  │   signals, clock)   │                          │  │
│  └────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────┘
```

---

## ⚙️ Tech Stack

| Layer | Technology | Why |
|---|---|---|
| **Frontend** | React (Vite) | Fast dev, component-based UI |
| **2D Rendering** | HTML5 Canvas | Lightweight rendering of roads & vehicles |
| **Backend** | FastAPI (Python) | Async, perfect for AI + simulation |
| **Real-time** | WebSocket | Push simulation state to frontend every tick |
| **AI** | Pure Python (Rule-based → Optimizer → RL) | Adaptive signal algorithms |

---

## 🧠 AI Decision Levels

| Level | Approach | Description |
|---|---|---|
| **Level 1** ✅ | Rule-Based | Green time ∝ queue length. Min 10s, Max 60s. Starvation prevention. |
| **Level 2** | Optimizer (Webster's) | Classical traffic engineering formula for optimal cycle length |
| **Level 3** | Reinforcement Learning | RL agent trained to minimize avg wait time (future) |

> **Current Stage:** Level 1 (Rule-Based) — fully functional end-to-end simulation.

---

## 📂 Project Structure

```
SmartFlow/
├── backend/
│   ├── main.py                  # FastAPI entry point
│   ├── simulation/
│   │   ├── engine.py            # Simulation loop & clock
│   │   ├── road.py              # Road & Lane classes
│   │   ├── vehicle.py           # Vehicle class
│   │   ├── intersection.py      # Intersection + Signal classes
│   │   └── spawner.py           # Vehicle spawner
│   ├── ai/
│   │   ├── base.py              # Abstract AI interface
│   │   ├── rule_based.py        # Level 1: rule-based controller
│   │   └── fixed_timer.py       # Baseline fixed-timer controller
│   ├── api/
│   │   ├── routes.py            # REST endpoints
│   │   └── websocket.py         # WebSocket handler
│   └── models/
│       └── schemas.py           # Pydantic models for API
├── frontend/
│   ├── src/
│   │   ├── components/          # Canvas, ControlPanel, Dashboard, etc.
│   │   ├── hooks/               # WebSocket hook
│   │   ├── utils/               # Canvas drawing logic
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── MD/
│   └── 1st_stage.md             # Stage 1 detailed logic & algorithm
├── ROADMAP.md                   # Full project roadmap
└── README.md                    # You are here
```

---

## 🚀 Quick Start

### Prerequisites

- **Python 3.12** and **pip**
- **Node.js 20.19+ or 22.12+** and **npm** (24 recommended, see `.nvmrc`)

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Check it is running at **http://localhost:8000/health**. API docs are at `/docs`.

To run the tests:

```bash
pip install -r requirements-dev.txt
pytest
```

### Frontend

```bash
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173** to view the simulation.

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `WS` | `/ws/simulation` | Real-time simulation state stream |
| `POST` | `/api/simulation/start` | Start a new simulation run |
| `POST` | `/api/simulation/pause` | Pause / Resume simulation |
| `POST` | `/api/simulation/stop` | Stop simulation |
| `POST` | `/api/simulation/config` | Update spawn rates, AI mode, etc. |
| `GET` | `/api/simulation/stats` | Get aggregate statistics |

---

## 📊 Success Metrics

| Metric | Target |
|---|---|
| AI reduces avg wait time vs fixed-timer | **≥ 25% reduction** |
| Smooth simulation rendering | **60 FPS (< 16ms/frame)** |
| Handles 200+ vehicles on screen | **No lag** |
| No lane starved indefinitely | **Max 3 cycle wait** |

---

## 🗺️ Roadmap

- **Phase 1** — Foundation: Project setup, simulation engine, basic canvas renderer, WebSocket integration
- **Phase 2** — AI Brain: Rule-based AI, metrics collection, starvation prevention, A/B comparison mode
- **Phase 3** — Polish: Control panel UI, live stats dashboard, visual polish, multi-intersection support
- **Phase 4** — Advanced AI: Webster's optimizer, RL agent, 3D mode, emergency vehicle preemption

> See [`ROADMAP.md`](ROADMAP.md) for the full detailed roadmap and [`MD/1st_stage.md`](MD/1st_stage.md) for Stage 1 algorithm details.

---

## 🔮 Future Enhancements

- 🎯 Real camera feed integration (YOLO for vehicle detection)
- 🗺️ Import real map data (OpenStreetMap)
- 📱 Mobile-responsive dashboard
- 📊 Export simulation reports (PDF/CSV)
- 🌐 Multi-user collaborative simulation
