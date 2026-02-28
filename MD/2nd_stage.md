# 🛣️ Stage 2 — Highway with Service Roads (Smart Signal Management)

> A horizontal highway corridor with 3 service road intersections. Highway traffic gets priority, service roads use round-robin to prevent starvation.

---

## 1. Road Layout (Matching Your Diagram)

```
        Service Road    Service Road    Service Road
            ↓               ↓               ↓
     ┌──────┤──┐      ┌─────┤──┐      ┌─────┤──┐
     │  🚦  │  │      │  🚦 │  │      │  🚦 │  │
─────┤      │  ├──────┤     │  ├──────┤     │  ├─────→  HIGHWAY (Top Lane)
─────┤      │  ├──────┤     │  ├──────┤     │  ├─────←  HIGHWAY (Bottom Lane)
     │  🚦  │  │      │  🚦 │  │      │  🚦 │  │
     └──────┤──┘      └─────┤──┘      └─────┤──┘
            ↑               ↑               ↑
        Service Road    Service Road    Service Road
```

### What the layout shows:
- **1 horizontal highway** running left → right (2 lanes: one per direction)
- **3 vertical service roads** crossing the highway at equal intervals
- **Each crossing = 1 intersection** with traffic signals (🚦)
- **6 service road segments** (3 from top, 3 from bottom)
- **Signals at each crossing** control whether highway or service road traffic passes

### Key differences from Stage 1:
| Feature | Stage 1 | Stage 2 |
|---------|---------|---------|
| Layout | 4-way single intersection | Linear highway + 3 crossings |
| Directions | N, S, E, W | Highway (East/West) + Service (North/South) per crossing |
| Priority | Equal | Highway > Service Roads |
| Intersections | 1 | 3 |
| Phases | 2 (NS, EW) | 2 per intersection (Highway, Service) |

---

## 2. Visual Design — Road Coloring

### Signal-Based Road Coloring
The road surface under vehicles changes color based on the signal state:

| Signal State | Road Color | Meaning |
|---|---|---|
| **GREEN** | 🟩 Semi-transparent green overlay | Vehicles can pass freely |
| **RED** | 🟥 Semi-transparent red overlay | Vehicles must stop and wait |
| **YELLOW** | 🟨 Semi-transparent yellow overlay | Transitioning — vehicles stop |

### How coloring works:
```
When signal is RED for service road:
  → Service road approach area = RED tint
  → Highway lanes at that crossing = GREEN tint

When signal is GREEN for service road:
  → Service road approach area = GREEN tint
  → Highway lanes at that crossing = RED tint (highway stops briefly)
```

### Signal Poles (Standing Signals)
- Each intersection has **4 signal poles** (one per approach direction)
- Signals rendered as **vertical poles with 3 stacked circles** (Red, Yellow, Green)
- Only the active signal light is bright; others are dimmed
- Poles positioned at the corners of each intersection

```
Signal Pole Design (Canvas):

    ┌───┐
    │ 🔴│  ← Red (bright when active, dim otherwise)
    │ 🟡│  ← Yellow
    │ 🟢│  ← Green
    └─┬─┘
      │     ← Pole (vertical line)
      │
   ───┘     ← Ground level
```

---

## 3. Signal Logic — Priority + Round Robin

### Priority System

```
Priority Level 1 (HIGHEST): Highway traffic (East ↔ West)
Priority Level 2 (LOWER):   Service road traffic (North ↔ South)
```

### How Priority Works:

1. **Highway gets GREEN by default** at all 3 intersections
2. **Service road gets GREEN only when:**
   - Highway has low/no traffic at that specific crossing, OR
   - Service road has been waiting too long (starvation prevention)
3. **When service road gets green:**
   - Highway gets RED at that crossing only
   - Other crossings remain independent
4. **Service road green time is shorter** than highway green time

### Round Robin (Starvation Prevention)

```
Even though highway has priority, no service road waits forever:

   ┌──────────────────────────────────────────────────────┐
   │  IF service_road.cycles_since_green >= MAX_STARVATION │
   │  THEN → FORCE green for that service road            │
   │  EVEN IF highway has traffic                          │
   │  Duration: MIN_SERVICE_GREEN (shorter than highway)   │
   └──────────────────────────────────────────────────────┘
```

### Phase Table (Per Intersection)

| Phase | GREEN | RED | Duration |
|-------|-------|-----|----------|
| **Phase 1** (Default) | Highway (E ↔ W) | Service (N ↔ S) | 20s–60s (proportional to traffic) |
| **Phase 2** (On demand) | Service (N ↔ S) | Highway (E ↔ W) | 10s–30s (shorter, lower priority) |
| **Yellow** | Transition | Transition | 3s |

---

## 4. AI Decision Algorithm — Stage 2

### Per-Intersection Decision Flow

```mermaid
flowchart TD
    A["Tick: Collect Metrics at Crossing N"] --> B{"Service road starved?\n(waited ≥ MAX_STARVATION)"}
    B -->|Yes| C["FORCE service road GREEN\n(MIN_SERVICE_GREEN)"]
    B -->|No| D["Calculate Highway demand\nCalculate Service demand"]
    D --> E{"Service demand > threshold\nAND highway demand < threshold?"}
    E -->|Yes| F["Give Service road GREEN\n(proportional, capped)"]
    E -->|No| G["Keep Highway GREEN\n(proportional time)"]
    F --> H["Apply constraints:\nMIN_GREEN ≤ time ≤ MAX_GREEN"]
    G --> H
    C --> H
    H --> I["YELLOW 3s transition"]
    I --> J["Switch phase"]
```

### Algorithm in Plain English

```
FOR EACH intersection (crossing_1, crossing_2, crossing_3):

  1. COLLECT metrics:
     - highway_queue   = vehicles waiting on highway at this crossing
     - service_queue   = vehicles waiting on service roads (top + bottom)
     - service_starved = how many cycles service road has been RED

  2. CHECK STARVATION:
     - If service_starved >= 4 cycles → FORCE service green (15s minimum)

  3. PRIORITY CHECK:
     - If highway_queue > 0 AND service_queue == 0:
       → Keep highway GREEN (extend if needed)
     - If highway_queue > 0 AND service_queue > 0:
       → Highway gets priority (longer GREEN)
       → Service waits (starvation counter increments)
     - If highway_queue == 0 AND service_queue > 0:
       → Give service road GREEN immediately

  4. CALCULATE GREEN TIMES:
     - Highway base:  CYCLE_BUDGET × 0.70 (70% default share)
     - Service base:  CYCLE_BUDGET × 0.30 (30% default share)
     - Adjust by actual demand ratio
     - Clamp: Highway [15s–60s], Service [10s–30s]

  5. EXECUTE phase switch
```

### Example Scenarios

#### Scenario A — Heavy Highway, Light Service
```
Highway: 25 vehicles     Service: 3 vehicles
→ Highway GREEN: 50s     Service GREEN: 10s (minimum)
→ Service starvation counter: 0 (it got green)
```

#### Scenario B — Empty Highway, Heavy Service
```
Highway: 0 vehicles      Service: 18 vehicles
→ Service GREEN immediately: 30s (maximum for service)
→ Highway RED: 30s (no vehicles anyway)
```

#### Scenario C — Starvation Prevention
```
Highway has been heavy for 4 consecutive cycles
Service has been RED for 4 cycles with 8 vehicles waiting
→ FORCE Service GREEN: 15s (starvation override)
→ Highway pauses briefly, then resumes priority
```

---

## 5. Data Model — Stage 2

### New Direction Enum

```python
# Stage 2 adds highway-specific direction naming
class HighwayDirection(str, Enum):
    HIGHWAY_EAST = "highway_east"    # Highway → right
    HIGHWAY_WEST = "highway_west"    # Highway ← left
    SERVICE_NORTH = "service_north"  # Service road ↑
    SERVICE_SOUTH = "service_south"  # Service road ↓
```

### Intersection Data (Per Crossing)

```python
@dataclass
class HighwayIntersection:
    intersection_id: str          # "crossing_1", "crossing_2", "crossing_3"
    x: float                      # canvas x position
    y: float                      # canvas y position (center of highway)
    signals: Dict[str, TrafficSignal]    # 4 signals per crossing
    highway_lanes: Dict[str, Lane]       # east/west lanes
    service_lanes: Dict[str, Lane]       # north/south service road segments
    priority: str = "highway"            # which direction has priority
```

### State Snapshot (What Frontend Receives)

```json
{
  "tick": 85,
  "stage": "highway",
  "intersections": {
    "crossing_1": {
      "x": 200, "y": 300,
      "signals": {
        "highway_east":  { "state": "green", "timer": 35 },
        "highway_west":  { "state": "green", "timer": 35 },
        "service_north": { "state": "red",   "timer": 0  },
        "service_south": { "state": "red",   "timer": 0  }
      },
      "lanes": {
        "highway_east":  { "queue_length": 8  },
        "highway_west":  { "queue_length": 5  },
        "service_north": { "queue_length": 3  },
        "service_south": { "queue_length": 2  }
      }
    },
    "crossing_2": { ... },
    "crossing_3": { ... }
  },
  "vehicles": {
    "v1": {
      "lane_id": "highway_east_1",
      "direction": "highway_east",
      "crossing": "crossing_1",
      "position": 150.0,
      "is_waiting": false,
      "wait_ticks": 0
    }
  },
  "stats": {
    "total_spawned": 180,
    "total_passed": 120,
    "avg_wait_time": 8.5,
    "highway_avg_wait": 5.2,
    "service_avg_wait": 14.8,
    "active_vehicles": 60
  }
}
```

---

## 6. Key Constants & Tuning Parameters

| Parameter | Default | Range | Description |
|-----------|---------|-------|-------------|
| `NUM_CROSSINGS` | 3 | 2–5 | Number of service road intersections |
| `HIGHWAY_PRIORITY` | 0.70 | 0.5–0.9 | Highway's share of cycle time |
| `SERVICE_PRIORITY` | 0.30 | 0.1–0.5 | Service road's share |
| `MIN_HIGHWAY_GREEN` | 15s | 10–30s | Shortest highway green |
| `MAX_HIGHWAY_GREEN` | 60s | 40–90s | Longest highway green |
| `MIN_SERVICE_GREEN` | 10s | 5–15s | Shortest service road green |
| `MAX_SERVICE_GREEN` | 30s | 20–45s | Longest service road green |
| `MAX_SERVICE_STARVATION` | 4 cycles | 3–6 | Force service green after this |
| `YELLOW_DURATION` | 3s | 2–5s | Buffer between switches |
| `HIGHWAY_SPAWN_RATE` | 0.4 | 0.0–1.0 | Vehicle spawn rate on highway |
| `SERVICE_SPAWN_RATE` | 0.2 | 0.0–1.0 | Vehicle spawn rate on each service road |
| `CROSSING_SPACING` | 250m | 150–400m | Distance between crossings |

---

## 7. Navbar / Page Structure

The frontend will have a **navigation bar** with 3 pages:

```
┌────────────────────────────────────────────────────────────┐
│  🚦 SmartFlow   │  Problem (Simulation)  │  Solution Stage 1  │  Solution Stage 2  │
└────────────────────────────────────────────────────────────┘
```

| Nav Item | Description | Route |
|----------|-------------|-------|
| **Problem (Simulation)** | Shows the traffic problem without smart signals (fixed timer chaos) | `/problem` |
| **Solution Stage 1** | Current 4-way intersection with AI signals | `/stage1` |
| **Solution Stage 2** | Highway + Service Roads with priority-based AI | `/stage2` |

---

## 8. Frontend — Canvas Rendering Plan

### Canvas Layout (1200×600px)

```
┌──────────────────────────── 1200px ────────────────────────────┐
│                                                                 │
│    Service Rd 1        Service Rd 2        Service Rd 3         │
│        │                   │                   │                │
│    ┌───┤───┐           ┌───┤───┐           ┌───┤───┐          │
│    │🚦 │ 🚦│           │🚦 │ 🚦│           │🚦 │ 🚦│          │
│ ═══╪═══╪═══╪═══════════╪═══╪═══╪═══════════╪═══╪═══╪═══  HWY │
│ ═══╪═══╪═══╪═══════════╪═══╪═══╪═══════════╪═══╪═══╪═══  HWY │
│    │🚦 │ 🚦│           │🚦 │ 🚦│           │🚦 │ 🚦│          │
│    └───┤───┘           └───┤───┘           └───┤───┘          │
│        │                   │                   │                │
│    Service Rd 1        Service Rd 2        Service Rd 3         │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

### Rendering Steps:
1. **Draw background** (dark green/grass)
2. **Draw highway** (2 horizontal lanes spanning full width)
3. **Draw 3 service roads** (vertical roads crossing highway)
4. **Draw road color overlays** (red/green based on signals)
5. **Draw intersection boxes** (where roads cross)
6. **Draw signal poles** (standing signals at each corner of intersections)
7. **Draw vehicles** (rectangles moving along lanes)
8. **Draw lane markings** (dashed white center lines, solid stop lines)

---

## 9. Backend — Files to Create/Modify

### New Files

| File | Purpose |
|------|---------|
| `backend/simulation/highway_engine.py` | Simulation engine for Stage 2 highway layout |
| `backend/simulation/highway_intersection.py` | Highway-specific intersection with priority logic |
| `backend/simulation/highway_road.py` | Highway and service road lane definitions |
| `backend/ai/highway_rule_based.py` | Priority-aware AI controller for highway |
| `backend/static/stage2.html` | Frontend page for Stage 2 (canvas + controls) |

### Modified Files

| File | Change |
|------|--------|
| `backend/main.py` | Add route for Stage 2 page (`/stage2`) |
| `backend/api/routes.py` | Add Stage 2 start/config endpoints (or parameterize existing) |
| `backend/api/websocket.py` | Support Stage 2 engine alongside Stage 1 |
| `backend/static/index.html` | Add navbar with links to Problem, Stage 1, Stage 2 |

---

## 10. Simulation Tick Cycle (Stage 2)

```
┌─── TICK START ─────────────────────────────────────────────────┐
│                                                                 │
│  1. SPAWN vehicles                                              │
│     - Highway lanes: spawn at left/right edges (higher rate)    │
│     - Service roads: spawn at top/bottom edges (lower rate)     │
│                                                                 │
│  2. MOVE vehicles                                               │
│     - Highway vehicles: move along horizontal lanes             │
│     - Service vehicles: move along vertical lanes               │
│     - Stop at RED signals (at crossing stop lines)              │
│     - Pass through GREEN signals                                │
│     - Highway vehicles pass through all 3 crossings             │
│                                                                 │
│  3. UPDATE signal timers (per crossing independently)           │
│     - Each crossing has its own signal cycle                    │
│     - Decrement active timers by 1                              │
│     - If timer expires → trigger AI decision for that crossing  │
│                                                                 │
│  4. AI DECISION (per crossing, when timer expires)              │
│     - Collect queue lengths for highway + service at crossing   │
│     - Apply priority algorithm (highway first)                  │
│     - Check starvation for service roads                        │
│     - Set new GREEN/RED + timers                                │
│                                                                 │
│  5. BROADCAST state to frontend via WebSocket                   │
│     - All vehicle positions                                     │
│     - All 3 crossings' signal states & timers                   │
│     - Stats (separate for highway vs service roads)             │
│                                                                 │
└─── TICK END ──────────────────────────────────────────────────┘
```

---

## 11. Vehicle Behavior — Highway vs Service

### Highway Vehicles
```python
# Highway vehicle moves along the horizontal lane
# Must stop at each crossing if that crossing's signal is RED for highway

for crossing in [crossing_1, crossing_2, crossing_3]:
    if vehicle.position is near crossing.stop_line:
        if crossing.signal_highway == RED:
            vehicle.stop()
        else:
            vehicle.pass_through()

# After passing all crossings → vehicle exits at the other end → removed
```

### Service Road Vehicles
```python
# Service vehicle moves along a single vertical segment
# Only interacts with 1 crossing (the one it's approaching)

if vehicle.position >= crossing.stop_line:
    if crossing.signal_service == RED:
        vehicle.stop()
    else:
        vehicle.pass_through()
        vehicle.exit()  # remove after crossing
```

---

## 12. Comparison — Stage 1 vs Stage 2

| Aspect | Stage 1 | Stage 2 |
|--------|---------|---------|
| **Intersection count** | 1 | 3 |
| **Priority** | None (equal) | Highway > Service |
| **Green time allocation** | Proportional | Priority-weighted proportional |
| **Starvation threshold** | 3 cycles | 4 cycles (service can wait longer) |
| **Vehicle path** | Single intersection | Highway vehicles cross 3 intersections |
| **Canvas size** | 600×600 | 1200×600 (wider for highway) |
| **Signal display** | Circles on canvas | 3D-like standing poles |
| **Road coloring** | None | Red/Green overlay based on signal |

---

## 13. Edge Cases

| Edge Case | How It's Handled |
|-----------|------------------|
| **All service roads empty** | Highway stays GREEN indefinitely at all crossings |
| **Highway empty, service heavy** | Service gets GREEN immediately at relevant crossings |
| **One service road very heavy** | Only that crossing switches; others stay highway-green |
| **Highway vehicle at RED crossing** | Stops at that crossing's stop line, waits for green |
| **Multiple crossings RED** | Highway vehicles queue at first red crossing |
| **All lanes empty** | Default round-robin with equal split |
| **Burst on service road** | Next cycle gives service road proportional extra time |

---

> [!TIP]
> **Stage 2 reuses the same AI interface** (`BaseAIController.decide()`) from Stage 1. The only difference is the lane metrics have more data (highway priority flag, more directions). The architecture is designed to be plug-and-play.

> [!IMPORTANT]
> **Each crossing operates independently.** Crossing 1 can have highway GREEN while crossing 2 has service GREEN. This is intentional — it matches real-world highway behavior where each intersection has its own signal controller.
