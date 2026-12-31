# 🚦 SmartFlow — Smart Traffic Management Optimizer

## ❗ The Problem

Traditional traffic signals use **fixed timers** — every direction gets the same green time regardless of actual traffic. If one road has 20 cars and another has 2, both still wait the same. This causes unnecessary congestion, longer wait times, and wasted green signals on empty roads.

## ✅ The Solution

**SmartFlow** is a traffic simulation whose signals **adapt to the vehicles that are actually there**. The controller watches every approach: a green lasts while vehicles keep arriving and ends once the road is clear and someone is waiting on the other. In simulation this cuts average waiting time by **24% to 90%** compared with a 30-second fixed timer, depending on traffic.

---

## 🎯 What It Does

- Simulates a **4-way intersection** with vehicles spawning, moving, and queuing at signals
- An **AI engine** analyzes vehicle density per lane every tick and decides optimal green durations
- Supports **AI vs Fixed-Timer comparison** — watch both modes side by side to see the AI advantage
- **Starvation prevention**: a road with waiting vehicles is held for at most 40 seconds before the signal starts to change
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

## 🧠 Signal Control Modes

| Mode | Approach | Description |
|---|---|---|
| **`adaptive`** (default) | Rule-based | Ends a green when its road is clear and someone is waiting on the other. 5 s minimum; the other road never waits more than 40 s for a switch. |
| **`fixed`** | Fixed timer | 30 s for each direction, whatever the traffic. The baseline for comparison. |

This is actuated signal control, not machine learning. In simulation it cuts average waiting time by 24% to 90% compared with the fixed timer, depending on traffic. See [the full results](MD/FIX_PLAN.md#4-the-ai-fix-and-its-results), or reproduce them:

```bash
cd backend
python benchmark.py
```

---

## 📂 Project Structure

```
SmartFlow/
├── backend/
│   ├── main.py                  # FastAPI entry point
│   ├── benchmark.py             # Adaptive vs fixed-timer comparison
│   ├── tests/                   # Automated tests
│   ├── simulation/
│   │   ├── engine.py            # Simulation loop, shared by all stages
│   │   ├── stage1.py            # Single intersection
│   │   ├── stage2.py            # Highway with service roads
│   │   ├── comparison.py        # Fixed vs adaptive, side by side
│   │   ├── road.py              # Lanes, turns & merging
│   │   ├── vehicle.py           # Vehicle movement
│   │   ├── intersection.py      # Intersection + Signal classes
│   │   └── spawner.py           # Vehicle spawner
│   ├── ai/
│   │   ├── base.py              # Controller interface
│   │   ├── adaptive.py          # Adaptive controller
│   │   └── fixed_timer.py       # Baseline fixed-timer controller
│   └── api/
│       ├── routes.py            # Endpoints
│       ├── session.py           # One private simulation per visitor
│       └── messages.py          # Commands the browser can send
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

Every WebSocket connection gets its own private simulation, which ends when the connection closes.

| Endpoint | Simulation |
|---|---|
| `WS /ws/stage1` | Single 4-way intersection (also used by the Problem and Ambulance pages) |
| `WS /ws/stage2` | Highway with three service-road crossings |
| `WS /ws/compare` | Fixed timer and adaptive signals side by side, on identical traffic |
| `GET /health` | Server status |

Control it by sending JSON:

```json
{"action": "start", "settings": {"ai_mode": "adaptive", "spawn_rate": 0.12}}
```

| Action | Effect |
|---|---|
| `start` | Begin a new run with the given settings |
| `pause`, `resume`, `stop` | Control the run |
| `configure` | Change settings while running |
| `ambulance` | Send an ambulance |

| Setting | Values |
|---|---|
| `ai_mode` | `adaptive` or `fixed` |
| `traffic` | `balanced`, `east_west_heavy` or `north_south_heavy` (Stage 1) |
| `spawn_rate` | Vehicles per second on a normal lane, 0 to 0.5 |
| `speed_multiplier` | 0.25 to 5 (up to 20 for the comparison) |
| `ambulance_interval` | Seconds between automatic ambulances, 20 to 600, or `null` |
| `seed` | Any whole number, to repeat the same traffic |

The server answers with a `layout` message, then about ten `state` messages per second.

---

## 📊 Success Metrics

| Metric | Target |
|---|---|
| AI reduces avg wait time vs fixed-timer | **≥ 25% reduction** |
| Smooth simulation rendering | **60 FPS (< 16ms/frame)** |
| Handles 200+ vehicles on screen | **No lag** |
| No lane starved indefinitely | **Longest wait under 90 s** at the benchmarked loads |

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
