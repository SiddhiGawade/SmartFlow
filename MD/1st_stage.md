# 🚦 Stage 1 — Smart Traffic Management Logic (4-Way Intersection)

> Based on a standard 4-way intersection with single-lane roads from each direction (North, South, East, West).

---

## 1. Intersection Layout

```
                 ║  ↓  ║  ↑  ║
                 ║ IN  ║ OUT ║
                 ║(S)  ║(N)  ║
     ════════════╬═════╬═════╬════════════
      OUT (W) ←  ║           ║  ← IN (E)
     ────────────║  JUNCTION  ║────────────
      IN  (W) →  ║           ║  → OUT (E)
     ════════════╬═════╬═════╬════════════
                 ║ OUT ║ IN  ║
                 ║(S)  ║(N)  ║
                 ║  ↓  ║  ↑  ║
```

### What the image shows:
- **4 roads** meeting at a central junction
- Each road has **1 incoming lane** (towards junction) and **1 outgoing lane** (away from junction)
- **Dashed white lines** = lane dividers / centre markings
- **No turn lanes** — vehicles can only go straight or turn (simplified)
- **Green patches** = surrounding area (sidewalks/grass)

---

## 2. Core Concept — How Smart Signals Work

### Traditional (Fixed Timer) ❌
```
North-South GREEN for 30s → Yellow 5s → East-West GREEN for 30s → Yellow 5s → repeat
```
**Problem:** If North has 20 cars and East has 2 cars, East still gets 30s of green — WASTED time.

### Smart (AI-Driven) ✅
```
AI sees: North=20 cars, South=15 cars, East=2 cars, West=5 cars
AI decides: NS gets 50s green, EW gets 20s green
Next cycle: AI re-evaluates and adjusts again
```
**Result:** More vehicles pass through, less average waiting.

---

## 3. Signal Phase Design

A "phase" = a combination of directions that get GREEN simultaneously.

### Phase Table

| Phase | GREEN Directions | RED Directions | Why Together? |
|-------|-----------------|----------------|---------------|
| **Phase 1** | North + South | East + West | No conflict — they run parallel |
| **Phase 2** | East + West | North + South | No conflict — they run parallel |

> [!NOTE]
> In Stage 1, we only have **2 phases** because there are no dedicated turn lanes. North & South are parallel (no collision), same for East & West.

### Yellow Transition
Between every phase switch, there is a **3-second YELLOW buffer**:
```
Phase 1 (GREEN) → YELLOW (3s) → Phase 2 (GREEN) → YELLOW (3s) → Phase 1 ...
```

---

## 4. Data Model — What AI Sees Every Tick

Every simulation tick (1 second), the AI receives this data:

```python
lane_metrics = {
    "north": {
        "queue_length": 12,        # vehicles waiting at red
        "incoming_rate": 3,        # vehicles arriving per 10 ticks
        "avg_wait_time": 25.4,     # avg seconds waiting (queued vehicles)
        "cycles_since_green": 1,   # how many full cycles since last green
    },
    "south": { ... },
    "east":  { ... },
    "west":  { ... },
}
```

---

## 5. AI Decision Algorithm (Rule-Based — Level 1)

### Step-by-Step Flow

```mermaid
flowchart TD
    A["Tick: Collect Lane Metrics"] --> B{"Any lane starved?\n(waited ≥ 3 cycles)"}
    B -->|Yes| C["FORCE green for starved pair"]
    B -->|No| D["Calculate NS total queue\nCalculate EW total queue"]
    D --> E["Green time ∝ queue ratio"]
    E --> F{"Clamp to MIN/MAX\n(10s ≤ green ≤ 60s)"}
    F --> G["Give GREEN to heavier pair"]
    G --> H["YELLOW 3s transition"]
    H --> I["Switch to other pair"]
    C --> H
```

### The Algorithm in Plain English

```
1. COLLECT metrics from all 4 lanes

2. CHECK STARVATION:
   - If any direction has been RED for 3+ full cycles
   - → FORCE green for that direction's pair (+ its opposite)
   - This prevents any road from being ignored forever

3. CALCULATE DEMAND:
   - NS_demand = north.queue + south.queue
   - EW_demand = east.queue + west.queue
   - total_demand = NS_demand + EW_demand

4. ALLOCATE GREEN TIME:
   - If total_demand == 0 → equal split (30s each)
   - Otherwise:
     - heavier_pair gets: (its_demand / total_demand) × CYCLE_BUDGET
     - lighter_pair gets: remaining time

5. APPLY CONSTRAINTS:
   - Minimum green = 10 seconds (too short = unsafe)
   - Maximum green = 60 seconds (too long = unfair)
   - Yellow buffer = 3 seconds (always between switches)

6. EXECUTE:
   - Set signals for heavier pair → GREEN (calculated time)
   - Set signals for lighter pair → RED
   - When timer expires → YELLOW 3s → switch
```

### Example Scenarios

#### Scenario A — Heavy North-South Traffic
```
North: 18 vehicles    South: 14 vehicles
East:  3 vehicles     West:  5 vehicles

NS_demand = 32    EW_demand = 8    total = 40
NS_ratio  = 32/40 = 0.80
EW_ratio  = 8/40  = 0.20

Cycle budget = 80s
NS_green = 0.80 × 80 = 64 → clamped to MAX 60s
EW_green = 0.20 × 80 = 16 → clamped to MIN 10s? No, 16 > 10, so 16s

Result: NS gets 60s GREEN, EW gets 16s GREEN
```

#### Scenario B — Balanced Traffic
```
North: 10    South: 8    East: 9    West: 11

NS_demand = 18    EW_demand = 20    total = 38
NS_ratio  = 0.47    EW_ratio = 0.53

NS_green = 0.47 × 80 = 38s
EW_green = 0.53 × 80 = 42s

Result: Almost equal — slight favor to EW
```

#### Scenario C — Starvation Prevention
```
East has been RED for 3 consecutive cycles (other traffic was heavier)
→ AI FORCES East-West GREEN for 30s regardless of queue
→ Prevents East from waiting indefinitely
```

---

## 6. Simulation Tick Cycle

What happens every second in the backend:

```
┌─── TICK START ─────────────────────────────────────────────┐
│                                                            │
│  1. SPAWN vehicles (random, based on spawn_rate)           │
│     - Each lane has a probability of getting a new car     │
│                                                            │
│  2. MOVE vehicles                                          │
│     - Cars advance towards intersection                    │
│     - Cars near intersection + RED signal → STOP & WAIT    │
│     - Cars near intersection + GREEN signal → PASS through │
│     - Cars that pass → REMOVED from simulation + stats     │
│                                                            │
│  3. UPDATE signal timers                                   │
│     - Decrement active timers by 1                         │
│     - If GREEN timer hits 0 → trigger AI decision          │
│                                                            │
│  4. AI DECISION (only when a timer expires)                │
│     - Collect queue lengths from all 4 lanes               │
│     - Run algorithm (see Section 5)                        │
│     - Set new GREEN/RED states + timers                    │
│                                                            │
│  5. BROADCAST state to frontend via WebSocket              │
│     - All vehicle positions                                │
│     - All signal states & timers                           │
│     - Stats (avg wait, throughput, queue lengths)           │
│                                                            │
└─── TICK END ───────────────────────────────────────────────┘
```

---

## 7. Vehicle Behavior Rules

```python
# For each vehicle every tick:

if vehicle.position < STOP_LINE:
    vehicle.move_forward(speed)      # keep driving towards junction

elif vehicle.position >= STOP_LINE:
    if signal_is_GREEN:
        vehicle.move_forward(speed)  # pass through junction
        if vehicle.exited_lane:
            remove(vehicle)          # done — count it in stats
    else:
        vehicle.stop()               # wait at red light
        vehicle.wait_ticks += 1      # track how long it waited
```

### Stop Line Logic
- Each lane has a `STOP_LINE` position (e.g., at 180m out of 200m lane)
- Vehicles approaching the stop line check the signal
- **GREEN** → continue through
- **RED/YELLOW** → stop and queue behind the last stopped vehicle

---

## 8. Key Constants & Tuning Parameters

| Parameter | Default | Range | Description |
|-----------|---------|-------|-------------|
| `CYCLE_BUDGET` | 80s | 60-120s | Total time to split between phases |
| `MIN_GREEN` | 10s | 5-15s | Shortest allowed green |
| `MAX_GREEN` | 60s | 40-90s | Longest allowed green |
| `YELLOW_DURATION` | 3s | 2-5s | Buffer between phase switches |
| `MAX_STARVATION` | 3 cycles | 2-5 | Force green after this many skips |
| `SPAWN_RATE` | 0.3 | 0.0-1.0 | Probability of new car per lane per tick |
| `LANE_LENGTH` | 200m | 100-500m | Visual length of each road |
| `VEHICLE_SPEED` | 30 km/h | 10-60 | Default vehicle speed |
| `STOP_LINE` | 180m | — | Where vehicles check signal |

---

## 9. State Snapshot (What Frontend Receives)

Every tick, the backend sends this JSON via WebSocket:

```json
{
  "tick": 142,
  "intersections": {
    "main": {
      "x": 400, "y": 300,
      "signals": {
        "north": { "state": "green", "timer": 18 },
        "south": { "state": "green", "timer": 18 },
        "east":  { "state": "red",   "timer": 0  },
        "west":  { "state": "red",   "timer": 0  }
      },
      "lanes": {
        "north": { "queue_length": 5,  "vehicle_ids": ["a1","b2","c3","d4","e5"] },
        "south": { "queue_length": 3,  "vehicle_ids": ["f6","g7","h8"] },
        "east":  { "queue_length": 12, "vehicle_ids": ["..."] },
        "west":  { "queue_length": 8,  "vehicle_ids": ["..."] }
      }
    }
  },
  "vehicles": {
    "a1": { "lane_id": "lane_north", "direction": "north", "position": 165.3, "is_waiting": false, "wait_ticks": 0 },
    "f6": { "lane_id": "lane_south", "direction": "south", "position": 182.0, "is_waiting": true,  "wait_ticks": 12 }
  },
  "stats": {
    "total_spawned": 287,
    "total_passed": 198,
    "avg_wait_time": 14.3,
    "active_vehicles": 89
  }
}
```

---

## 10. Comparison Mode — AI vs Fixed Timer

The simulation supports running **two modes side-by-side**:

| Metric | Fixed Timer | AI (Rule-Based) |
|--------|-------------|-----------------|
| Avg Wait Time | ~25s | ~15s (target: 25%+ reduction) |
| Max Wait Time | 60s+ | 45s (starvation prevention) |
| Throughput | ~5 cars/tick | ~7 cars/tick |
| Fairness | Equal (but wasteful) | Proportional (efficient) |

The frontend can show both running simultaneously for visual comparison.

---

## 11. Edge Cases the AI Handles

| Edge Case | How It's Handled |
|-----------|-----------------|
| **All lanes empty** | Equal split (30s each) — default round-robin |
| **One lane extremely heavy** | Gets up to MAX_GREEN (60s), others get MIN_GREEN (10s) |
| **One lane always light** | Starvation prevention forces green after 3 cycles |
| **Sudden burst of traffic** | Next cycle immediately adapts — proportional rebalance |
| **All lanes equally heavy** | Near-equal split — slight rounding based on actual counts |
| **Yellow phase** | 3s buffer — no vehicles pass during yellow |

---

> [!TIP]
> **Stage 2 (Highway + Service Roads)** will add complexity with more lanes, turn signals, and priority levels. This Stage 1 foundation is designed to be extensible — the AI interface stays the same, only the intersection topology changes.
