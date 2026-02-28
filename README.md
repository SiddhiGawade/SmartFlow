# 🚦 SmartFlow — Smart Traffic Management Optimizer

A web-based simulation of an intelligent traffic system where AI dynamically adjusts traffic signal timings based on real-time vehicle density.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React (Vite) + HTML5 Canvas |
| Backend | FastAPI (Python) |
| Real-time | WebSocket |
| AI | Rule-based → Optimizer → RL Agent |

## Quick Start

### Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** to view the simulation.

## Project Structure

```
SmartFlow/
├── backend/
│   ├── main.py              # FastAPI entry point
│   ├── simulation/          # Engine, vehicles, roads, signals
│   ├── ai/                  # AI controllers (rule-based, fixed, optimizer)
│   ├── api/                 # REST routes & WebSocket handler
│   └── models/              # Pydantic schemas
├── frontend/                # React + Vite app
└── ROADMAP.md               # Full project roadmap
```

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `WS` | `/ws/simulation` | Real-time simulation state stream |
| `POST` | `/api/simulation/start` | Start new simulation |
| `POST` | `/api/simulation/pause` | Pause / Resume |
| `POST` | `/api/simulation/stop` | Stop simulation |
| `POST` | `/api/simulation/config` | Update settings |
| `GET` | `/api/simulation/stats` | Current statistics |

## Contributors

- **Backend & AI** — You
- **Frontend** — Your Teammate
