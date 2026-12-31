# SmartFlow: Findings and Fix Plan

Written 31 Dec 2026. The findings describe `main` at commit `7e2ba53`; section 9 tracks what has been fixed since.

**Goal:** make SmartFlow work the way its README describes, deploy it, and get it ready for a recorded demo.

**Order of work:** functionality first (signal logic, backend connection, Stage 2, Ambulance), then deployment, then UI polish.

---

## 1. Summary

The site looks finished, but its main feature is not working yet:

1. **The "AI" behaves almost exactly like a fixed timer** because of a counting bug.
2. **The website never contacts the backend.** Every scene runs its own hard-coded timers in the browser.
3. **The hosted backend is down**, and the current code crashes on startup.
4. **The Ambulance and Stage 2 pages have logic bugs** that viewers can see.
5. **The Analytics numbers are typed in by hand**, not measured.

**Update after Phase 4:** all five are fixed. The new adaptive controller cuts average waiting time by **24% to 90%** compared with the 30-second fixed timer, depending on traffic (section 4). The rest of this section and section 3 describe the project as it was found.

---

## 2. How the project works today

| Part | Technology | Where it runs | Status |
|---|---|---|---|
| Frontend | React 19, Vite 7, React Three Fiber | Vercel: https://smart-flow-city.vercel.app | Live |
| Backend | FastAPI, WebSocket, Python | Render: `smartflow-backend-tcw8.onrender.com` | Down (502 errors and timeouts) |
| Connection between them | None | | Not built |

**Pages:** `/` Landing, `/problem`, `/stage1`, `/stage2`, `/ambulance`, `/analytics`, `/about`

**Deployment:** GitHub's records show a Vercel production deployment 26 seconds after the last push to `main`. Another branch received a preview deployment. So **pushing to `main` changes the live site**, and work should happen on branches.

**Running it locally**

```bash
# Backend (Python 3.12 tested)
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Frontend (needs Node 20.19+ or 22.12+)
cd frontend
npm ci
npm run dev                  # http://localhost:5173
```

**What already works:** the production build, all seven pages (no page errors, 50+ fps on the test laptop), and the start, pause, config and stop endpoints for both simulations.

---

## 3. Problems found

**Evidence:** *Measured* means seen in a test, benchmark or screenshot. *Code* means found by reading the source and not yet reproduced.

### Backend

| ID | Problem | Cause | Evidence |
|---|---|---|---|
| **B1** | Backend crashes on a fresh clone | `main.py:35` mounts `backend/static/`, which commit `be9f4a7` deleted. Probably also why Render is down; its logs will confirm | Measured |
| **B2** | AI matches the fixed timer | `intersection.py:121` adds 1 to `cycles_since_green` every *tick*, not every cycle. The "starved lane" rule then fires almost every time and always returns 30 s | Measured: identical decisions in all 20 balanced-traffic runs |
| **B3** | AI measures demand wrongly | `queue_length` counts every vehicle in the lane, including those already past the junction | Code |
| **B4** | Needless yellow light | If the AI keeps the same direction green, the engine still runs a 3 s yellow first | Code |
| **B5** | Highway controller has the B2 bug too | `highway_intersection.py:98` | Code |
| **B6** | Highway cars only ever meet one crossing | Eastbound cars exist only at crossing 0 and westbound only at crossing 2, then disappear. Crossing 1 never sees highway traffic and showed service-road green 98% of the time | Measured |
| **B7** | Simulation speed depends on viewers | Each WebSocket connection advances the simulation. No viewers: it stops. Two viewers: double speed | Measured |
| **B8** | All visitors share one simulation | One global engine, so any visitor's Pause or Stop affects everyone | Code |
| **B9** | No ambulance logic in the backend | Never built | Code |
| **B10** | "Optimizer" mode is a placeholder | It calls the rule-based controller | Code |
| **B11** | Errors are hidden | The WebSocket handler ends with `except Exception: pass` | Code |
| **B12** | No automated tests | | Code |

### Frontend: all simulation pages

| ID | Problem | Cause | Evidence |
|---|---|---|---|
| **F1** | Never uses the backend | No API or WebSocket code exists | Measured |
| **F2** | Stage 1 "smart" timing is hard-coded | Always 4 s and 10 s, whatever the traffic: `TrafficScene.jsx:491` | Measured |
| **F3** | Pause resets the signal timer | The timer effect re-runs whenever the simulation status changes | Measured on Stage 1 and 2; same code on Ambulance |
| **F4** | Car speed depends on the monitor | Stage 1, Problem and Ambulance move cars a fixed distance *per frame*. A 144 Hz screen runs 2.4x faster than a 60 Hz one, and a slow screen recording slows the cars down | Code |
| **F5** | Car counts stay on screen after Stop | Cars are removed but the counters are not reset | Measured on Stage 1 and Ambulance |
| **F6** | Three near-identical scene files | Problem, Stage 1 and Ambulance are ~560-630 line copies, so each fix is needed three times | Code |
| **F7** | On the live site, Problem, Stage 1, Stage 2 and Ambulance are blank | The brick image is loaded from `/src/assets/...`, which exists only on a developer's computer. The page crashes when it is missing. Found during Phase 3 | Measured on the live site |

### Ambulance page

| ID | Problem | Cause | Evidence |
|---|---|---|---|
| **A1** | Ambulance gets stuck in traffic | Priority only applies at the *next* normal signal change, because the effect in `AmbulanceTrafficScene.jsx` does not react to a new emergency | Measured: it sat behind a stopped car for about 5 s while the panel showed East-West |
| **A2** | Lights and cars disagree | The lights show the emergency direction while the cars still follow the old phase (lines 605-607) | Code |
| **A3** | No safe changeover | Signals can jump to the ambulance's direction without a yellow. The ambulance also ignores red lights and crossing cars | Code |
| **A4** | Priority lasts too long | The other road stays red after the ambulance has crossed, until it leaves the map and the 15 s timer ends | Measured: 8 cars held beside an almost empty road |
| **A5** | Too many ambulances | A new one is attempted every 5 s, so the emergency is almost permanent and hard to explain on video | Measured |

### Stage 2 page

| ID | Problem | Cause | Evidence |
|---|---|---|---|
| **S1** | Most vehicles are nearly invisible | All models use scale 0.12, but their sizes differ hugely. A van is 9.6 units long; cars and trucks are 0.5 and the convertible is 1.2. They show up as specks | Measured |
| **S2** | Vehicles overlap where roads merge | Spacing is only checked against vehicles on the *same path* | Measured |
| **S3** | Merging vehicles run the second signal | Paths 2 and 3 have no stop check at their second crossing | Code |
| **S4** | Highway traffic drives through yellow | "ew-yellow" is treated as green | Code |
| **S5** | Car counts are random numbers, and freeze while running | `Stage2.jsx:433` uses `Math.random()`, and its timer restarts before it can fire | Measured |
| **S6** | Side View button does nothing | The camera position is only read when the page loads | Measured |
| **S7** | Cars drive in empty space | Service-road paths start and end beyond the ground | Measured |
| **S8** | Signals are fixed at 15 s and 4 s, the same at every crossing | Hard-coded | Measured |
| **S9** | Two crossings shown, three simulated | Frontend and backend layouts differ | Code |

### Analytics page

| ID | Problem | Evidence |
|---|---|---|
| **N1** | "42.8% less waiting", "2.4 tons CO₂" and "+35% throughput" are constants in the source | Code |
| **N2** | The charts use fixed sample data but are labelled "Live Updates" | Code |

### Quality and polish

| ID | Problem |
|---|---|
| **Q1** | `npm audit` reports 20 vulnerable packages: 2 critical, 12 high, 4 moderate, 2 low. The backend's Starlette version also has known vulnerabilities |
| **Q2** | Lint reports 12 errors and 5 warnings |
| **Q3** | Leftover files: `stage2_3d_*`, `temp_Stage1_*`, `diff_stat*.txt`, and four empty source files |
| **Q4** | Unknown URLs show a blank page |
| **Q5** | The browser tab says "frontend" and shows the Vite icon |
| **Q6** | The app ships as one 1.6 MB JavaScript file, which slows the first load |
| **Q7** | The README describes features that do not exist, such as the comparison view and stats dashboard |

---

## 4. The AI fix and its results

The obvious fix for B2, counting cycles properly, made waits *longer* in most tests, because the busier road then keeps winning the green light. The controller was replaced instead.

**The adaptive rules** ([`adaptive.py`](../backend/ai/adaptive.py))

1. If nobody is waiting on the other road, stay green.
2. Give every green at least 5 s.
3. If the other road has waited 40 s, switch.
4. If no vehicle is within 30 m of the stop line, switch.
5. Otherwise stay green and keep traffic moving.

**Results.** Average wait in seconds per vehicle, with the longest single wait in brackets. Ten 15-minute runs each, on traffic that was not used for tuning. Reproduce with `python benchmark.py` in `backend/`.

| Stage 1 traffic | Arrival rate* | Standard 30 s timer | Best fixed timing | **Adaptive** | vs standard | vs best |
|---|---|---|---|---|---|---|
| Balanced | 0.05 | 9.7 (39) | 5.3 (33) | **2.9 (23)** | -70% | -45% |
| Balanced | 0.10 | 12.0 (56) | 8.6 (68) | **5.0 (38)** | -58% | -42% |
| Balanced | 0.15 | 17.2 (75) | 17.2 (75) | **13.1 (62)** | -24% | -24% |
| East-West 5x busier | 0.05 | 10.8 (43) | 4.8 (33) | **2.3 (27)** | -79% | -52% |
| East-West 5x busier | 0.10 | 21.1 (137) | 6.2 (54) | **3.6 (44)** | -83% | -42% |
| East-West 5x busier | 0.15 | 99.6 (334) | 13.0 (247) | **9.6 (78)** | -90% | -26% |

| Stage 2 highway traffic | Arrival rate* | Standard 35/15 s timer | Best fixed timing | **Adaptive** | vs standard | vs best |
|---|---|---|---|---|---|---|
| Light | 0.10 | 12.8 (54) | 12.1 (74) | **5.0 (38)** | -61% | -59% |
| Normal | 0.15 | 15.1 (71) | 14.8 (73) | **8.3 (54)** | -45% | -44% |
| Nearly full | 0.20 | 20.1 (96) | 21.5 (102) | **16.9 (171)** | -16% | -21% |

| Ambulances, one every 60 s | Fixed timer | **With priority** |
|---|---|---|
| Average wait (longest) | 12.8 (42) | **0.1 (4)** |

*Average vehicles per second on a normal lane. In Stage 2 each service-road lane gets a third of the highway rate.

"Best fixed timing" is the best of every tested combination, chosen on separate traffic. It is a much harder opponent than the standard timer, because a real fixed signal cannot be re-tuned for each situation. On the nearly full highway it did slightly worse than the standard timer on the final test traffic.

**Reading these results honestly**

- **The gain depends on traffic.** It is largest when roads are uneven and smallest when every road is equally busy.
- **Heavy balanced traffic is on the edge of the 25% target.** A separate 30-run check gave 25%, with the adaptive signal better in all 30 runs. The table's 10 runs gave 24%.
- **Beyond the road's capacity no signal can keep up.** At a rate of 0.20, balanced traffic waits 57 s with adaptive and 63 s with the fixed timer.
- **On a nearly full highway, one unlucky car waited 171 s** with adaptive signals, longer than with the timer (96 s). A car waiting to turn onto a full highway blocks the ones behind it. Average waits are still lower.
- **These numbers replace the early prototype's.** Vehicles now accelerate, brake and keep a safe distance. Before, a whole queue started moving at the same instant, which let far more cars through than a real junction can.
- **It is a rule-based controller, not machine learning.** The site and video should say so.

---

## 5. Target design

```
Browser (Vercel)                          Backend (Render)
┌──────────────────────────┐             ┌────────────────────────────┐
│ 3D scenes: draw only     │  WebSocket  │ One simulation per visitor │
│ useSimulation() hook     │ <=========> │ Vehicles, signals, AI,     │
│ Controls and stats panel │             │ ambulance priority         │
└──────────────────────────┘             └────────────────────────────┘
```

- **The backend decides everything**: vehicle positions, signals, ambulance priority and statistics.
- **The frontend only draws** what it receives, and smooths movement between updates. This removes F2-F4, A2 and S2-S5 at the source instead of patching each page.
- **Each visitor gets their own simulation**, which ends when they leave.
- **Time is measured in seconds**, not ticks or frames, so speed is the same on every device.

---

## 6. Step-by-step plan

Each phase gets its own branch and is merged only when its "Done when" checks pass.

### Phase 0: Make it start and make it safe
- [x] Remove the deleted static pages from `main.py`; add a `/health` endpoint (B1)
- [x] Get the backend running on Render again, early, so hosting problems show up now
- [x] Record the required Node version in `package.json` and the README
- [x] Update vulnerable packages and retest (Q1)
- [x] Remove leftover files after checking each one is unused (Q3)
- [x] Add automatic test, lint and build checks on GitHub

**Render settings** (Dashboard > the service > Settings and Environment)

| Setting | Value |
|---|---|
| Root directory | `backend` |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Health check path | `/health` |
| Environment variable | `PYTHON_VERSION` = `3.12.6` |

**Done when:** a fresh clone starts using only the README, and `/health` responds on Render.

### Phase 1: Fix the signal logic
- [x] Write tests that reproduce B2-B5 first
- [x] Count only vehicles that have not crossed the stop line (B3)
- [x] Build the adaptive controller from section 4 (B2)
- [x] Extend a green without a yellow in between (B4)
- [x] Add a short all-red gap between directions
- [x] Run the simulation in seconds with smaller time steps
- [x] Turn the benchmark into a permanent test, including longest wait and best fixed timing
- [x] Remove the "optimizer" option (B10)
- [x] Fix the highway controller in the same way (B5)
- [x] Give vehicles realistic acceleration, braking and following distance
- [x] Log WebSocket errors instead of hiding them (B11)

**Done when:** average wait is at least 25% below the 30 s fixed timer at every load in section 4, conflicting greens never happen, and no one waits beyond a set limit.

**Result:** met at five of six loads; heavy balanced traffic is borderline at 24-25%. Conflicting greens never happen, and the longest wait was 78 s against a limit of 90 s.

### Phase 2: Backend features
- [x] One simulation per visitor, running at a steady speed (B7, B8)
- [x] Limit simultaneous simulations, and clean up abandoned ones
- [x] Ambulance priority: detect, yellow, all-red, green for the ambulance, then back to normal **as soon as it has crossed** (B9, A1-A4)
- [x] An "add ambulance" command, plus occasional automatic ones (A5)
- [x] Rebuild the Stage 2 highway so vehicles pass through every crossing in turn, with safe merging (B6, S2-S4)
- [x] A live comparison: same traffic, fixed timer against adaptive

**Done when:** tests cover each item, and two visitors can run separate simulations without affecting each other.

**Result:** met. 20 simultaneous visitors ran at exact real-time speed on a laptop.

### Phase 3: Connect the frontend
- [x] Build one `useSimulation` hook: connect, reconnect, start, pause, stop (F1)
- [x] Show clear "waking up the server" and "disconnected" messages
- [x] Merge the three copied scenes into one shared scene (F6)
- [x] **Stage 1:** real signals, timers and counts (F2-F5)
- [x] **Problem:** same scene using the fixed timer, for a fair contrast
- [x] **Ambulance:** add a "Send ambulance" button and an emergency status (A1-A5)
- [x] **Stage 2:** correct vehicle sizes, matching layout, roads inside the map, working Side View, real counts (S1-S9)
- [x] Fix the blank pages on the live site (F7)
- [x] Measure wasted green time, and begin each run with traffic on the road
- [x] Remaining lint errors (Q2), with lint and frontend tests now required in the automatic checks

**Done when:** on every page, lights, cars and panel agree; Pause freezes everything and resumes exactly; Stop resets everything.

### Phase 4: Real analytics
- [x] Replace typed-in figures with results from the comparison endpoint (N1, N2)
- [x] Remove the CO₂ and throughput figures, which were never measured
- [x] Label simulated results as simulated, and explain how they were measured
- [x] Fix the live comparison giving each signal different vehicles when no seed was set (found in testing)

**Done when:** every number on the page can be traced to a simulation run.

### Phase 5: Deploy
- [x] Backend address: built into the site, so no Vercel setting is needed (`frontend/src/config.js`)
- [x] Allow only our own site and its previews to use the backend, including WebSockets, which CORS settings do not cover (`backend/api/origins.py`)
- [x] Merge to `main` once the automatic checks and the Vercel preview build have passed
- [x] Test every simulation page and Analytics in Chrome, Edge, Firefox and WebKit, at phone sizes, and on slow 4G
- [ ] Test on a real Android phone, and on an iPhone if one becomes available. The WebKit test browser ran at 9 to 33 frames per second on a PC, which does not show how a phone will do
- [x] Repeat the live check after the merge

**Done when:** the live site passes the Phase 3 checks using the live backend.

### Phase 6: UI polish

Replaced by [UI_PLAN.md](UI_PLAN.md), followed by [AI_PLAN.md](AI_PLAN.md). The items below are included there.

- [ ] Page title, icon and "page not found" page (Q4, Q5)
- [ ] Faster first load by splitting the code per page (Q6)
- [ ] Phone layout, consistent styling and clearer vehicles
- [ ] Update the README to match reality (Q7)

### Phase 7: Record the video
- [ ] Open the site a few minutes early so the backend is awake
- [ ] Do one full rehearsal and check the recording is smooth
- [ ] Suggested order: Problem, Stage 1, live comparison, Ambulance, Stage 2, Analytics
- [ ] Quote only numbers shown by the finished comparison

---

## 7. Decisions

| # | Question | Decision |
|---|---|---|
| 1 | Is the Render account accessible? | Yes. Reuse the existing service |
| 2 | Can we push to this GitHub repo? | Yes |
| 3 | Two or three crossings in Stage 2? | Three, matching the original design in `2nd_stage.md` |
| 4 | Free or paid backend hosting? | Free. The first visitor after a quiet period waits up to a minute, and sees a message saying so |

---

## 8. Risks

| Risk | How we handle it |
|---|---|
| A push to `main` breaks the live site | Work on branches and test the preview first |
| The backend is asleep during the demo | Wake-up message, and open the site beforehand |
| Streaming looks jerky on slow internet | Smooth movement between updates; test on a throttled connection |
| Real improvement is lower than the 42.8% shown today | Publish the measured number, whatever it is |

---

## 9. Progress

| Phase | Status |
|---|---|
| Investigation and plan | Done |
| 0. Start and safety | Done. Merged to `main` and live on Render and Vercel, 31 Dec 2026 (B1, Q1, Q3) |
| 1. Signal logic | Done. Merged to `main`, 31 Dec 2026 (B2-B5, B10, B11) |
| 2. Backend features | Done. Merged to `main`, 31 Dec 2026 (B6-B9) |
| 3. Connect frontend | Done. Merged to `main`, 31 Dec 2026 (F1-F7, A1-A5, S1-S9, Q2) |
| 4. Real analytics | Done. Merged to `main`, 31 Dec 2026 (N1, N2) |
| 5. Deploy | Done. Merged to `main` and tested live, 31 Dec 2026. Real phones still to be tried |
| 6. UI polish | Planned in [UI_PLAN.md](UI_PLAN.md) and [AI_PLAN.md](AI_PLAN.md) |
| 7. Video | Not started |
