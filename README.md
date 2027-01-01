# 🚦 SmartFlow — Smart Traffic Management Optimizer

## ❗ The Problem

Traditional traffic signals use **fixed timers** — every direction gets the same green time regardless of actual traffic. If one road has 20 cars and another has 2, both still wait the same. This causes unnecessary congestion, longer wait times, and wasted green signals on empty roads.

## ✅ The Solution

**SmartFlow** is a simulated city whose signals **react to the vehicles that are actually there**. Simulated cameras watch every road, and simple rules decide how long a green lasts. In simulation this cuts average waiting time by **23% to 90%** compared with a 30-second fixed timer, depending on traffic.

---

## 🎯 What It Does

- Simulates a **4-way intersection** with vehicles spawning, moving, and queuing at signals
- **Simple rules** end a green when its road is clear and someone is coming on the other one, based only on what the cameras see (60 m)
- The cameras are part of the simulation: they get their counts from it, and **no video is analysed**. On a real road, computer vision would do the counting
- A **highway with three crossings**, and **ambulance priority** at a junction
- Supports **Smart Signal vs Fixed-Timer comparison** — run both on the same traffic, live, on the Analytics page
- **Starvation prevention**: a road with waiting vehicles is held for at most 40 seconds before the signal starts to change
- Real-time **3D view** with live figures, all coming from the same backend simulation

---

## 🏗️ Architecture

```
┌──────────────────────────────────────────────────────┐
│                     Frontend (React)                 │
│  ┌────────────┐  ┌────────────┐  ┌────────────────┐ │
│  │ 3D scene   │  │ Controls & │  │  Stats / Charts│ │
│  │ Simulation │  │  Settings  │  │  Dashboard     │ │
│  └─────┬──────┘  └─────┬──────┘  └───────┬────────┘ │
│        └───────────┬────┘─────────────────┘          │
│                    │  WebSocket                       │
├────────────────────┼─────────────────────────────────┤
│                    ▼                                  │
│            Backend (FastAPI - Python)                 │
│  ┌────────────────────────────────────────────────┐  │
│  │  Simulation Engine  │  Signal Decision Module  │  │
│  │  (vehicles, roads,  │  (adaptive rules)        │  │
│  │   signals, clock)   │                          │  │
│  └────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────┘
```

---

## ⚙️ Tech Stack

| Layer | Technology | Why |
|---|---|---|
| **Frontend** | React (Vite) | Fast dev, component-based UI |
| **3D Rendering** | React Three Fiber (three.js) | 3D roads and vehicles |
| **Backend** | FastAPI (Python) | Async, a good fit for live simulations |
| **Real-time** | WebSocket | Sends the simulation state to the browser about 10 times a second |
| **Signal logic** | Adaptive rules in pure Python | Fast, free to run and easy to explain |
| **Training** | NumPy | Runs on a laptop, see `training/` |

---

## 🧠 Signal Control Modes

| Mode | Approach | Description |
|---|---|---|
| **`adaptive`** (default, used by the website) | Simple rules | Ends a green when its road is clear and someone is coming on the other. |
| **`fixed`** | Fixed timer | 30 s for each direction, whatever the traffic. The baseline for comparison. |
| **`ai`** (not used by the website) | Neural network inside fixed rules | Chooses when a green ends. It learned in the simulation by trying green times and seeing how long vehicles waited. |

With the adaptive rules, a green lasts at least 5 s, a green nobody is using ends when someone comes on the other road, a waiting road gets its turn after 40 s at most, and an ambulance gets the next green.

In simulation they cut average waiting time by 23% to 90% at one junction, and by 24% to 62% on the highway, compared with the fixed timer, depending on traffic. The trained AI does only slightly better, so the website uses the simpler rules. See [the comparison](MD/AI_PLAN.md#update-1-january-2027-the-website-uses-the-rules), or reproduce it:

```bash
cd backend
python benchmark.py
```

To train the AI again (about an hour each on a laptop):

```bash
pip install -r training/requirements.txt
python training/train.py junction
python training/train.py highway
```

---

## 📂 Project Structure

```
SmartFlow/
├── backend/
│   ├── main.py                  # FastAPI entry point
│   ├── benchmark.py             # Rules, AI and fixed timer compared
│   ├── tests/                   # Automated tests
│   ├── simulation/
│   │   ├── engine.py            # Simulation loop, shared by all stages
│   │   ├── stage1.py            # Single intersection
│   │   ├── stage2.py            # Highway with service roads
│   │   ├── comparison.py        # Fixed timer and rules, side by side
│   │   ├── road.py              # Lanes, turns & merging
│   │   ├── vehicle.py           # Vehicle movement
│   │   ├── camera.py            # What each camera sees
│   │   ├── intersection.py      # Intersection + Signal classes
│   │   └── spawner.py           # Vehicle spawner
│   ├── ai/
│   │   ├── base.py              # Controller interface
│   │   ├── smart.py             # The AI, kept for comparison
│   │   ├── network.py           # Runs the trained neural network
│   │   ├── models/              # The trained networks
│   │   ├── adaptive.py          # The rules the website uses
│   │   └── fixed_timer.py       # Baseline fixed-timer controller
│   └── api/
│       ├── routes.py            # Endpoints
│       ├── session.py           # One private simulation per visitor
│       ├── origins.py           # Which websites may use the server
│       └── messages.py          # Commands the browser can send
├── frontend/
│   ├── src/
│   │   ├── pages/               # One file per page
│   │   ├── components/          # Control panel, menu, shared page layout
│   │   ├── scene/               # The 3D scene, shared by every simulation page
│   │   ├── simulation/          # Backend connection, smooth movement, road geometry
│   │   ├── config.js            # Address of the backend
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── training/
│   └── train.py                 # Trains the AI in the simulation
├── MD/                          # Plans and background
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

Open **http://localhost:5173** to view the simulation. It connects to the backend on port 8000. To use another backend, set `VITE_BACKEND_URL` (see `frontend/.env.example`).

### Tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest

cd ../frontend
npm test
npm run lint
```

---

## 🔌 API Endpoints

Every WebSocket connection gets its own private simulation, which ends when the connection closes.

| Endpoint | Simulation |
|---|---|
| `WS /ws/stage1` | Single 4-way intersection (also used by the Problem and Ambulance pages) |
| `WS /ws/stage2` | Highway with three service-road crossings |
| `WS /ws/compare` | Fixed timer and smart signal side by side, on identical traffic |
| `GET /health` | Server status |

On Render the server accepts connections only from the live site and its Vercel previews. If the site moves to a new address, update `backend/api/origins.py`.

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
| `ai_mode` | `adaptive`, `fixed` or `ai` |
| `traffic` | `balanced`, `east_west_heavy` or `north_south_heavy` (Stage 1) |
| `spawn_rate` | Vehicles per second on a normal lane, 0 to 0.5 |
| `speed_multiplier` | 0.25 to 5 (up to 20 for the comparison) |
| `ambulance_interval` | Seconds between automatic ambulances, 20 to 600, or `null` |
| `seed` | Any whole number, to repeat the same traffic |

The server answers with a `layout` message, then about ten `state` messages per second. A run begins with some traffic already on the roads.

---

## 📊 Success Metrics

| Metric | Target |
|---|---|
| Smart signal reduces avg wait time vs fixed-timer | **≥ 25% reduction** |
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

---

## 🙏 Credits

The 3D vehicles come from [Poly Pizza](https://poly.pizza). Everything else in the city is made in code.

| File | Model | Creator | Licence | Changes |
|---|---|---|---|---|
| `Van.glb` | [Van](https://poly.pizza/m/aT_24cDaW1a) | Poly by Google | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Size |
| `Truck.glb` | [Truck](https://poly.pizza/m/EWp0hGvZPV) | Zsky | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Size and colours |
| `Ambulance.glb` | [Ambulance Car](https://poly.pizza/m/4JxDoxLnRd) | Zsky | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Size and colours |
| `Car.glb` | [Car](https://poly.pizza/m/Cz6yDaUcM9) | Quaternius | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Size and colours |

The landing page shows the same credits. Keep them there: CC BY requires it.
