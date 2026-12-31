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

A corrected adaptive controller has already been prototyped. It cut average waiting time by **39% to 82%** compared with the 30-second fixed timer (section 4), so the project's main claim is achievable.

---

## 2. How the project works today

| Part | Technology | Where it runs | Status |
|---|---|---|---|
| Frontend | React 19, Vite 7, React Three Fiber | Vercel: https://smart-flow-wine.vercel.app | Live |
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
| **B1** | Backend crashes on a fresh clone | [`main.py:35`](../backend/main.py#L35) mounts `backend/static/`, which commit `be9f4a7` deleted. Probably also why Render is down; its logs will confirm | Measured |
| **B2** | AI matches the fixed timer | [`intersection.py:121`](../backend/simulation/intersection.py#L121) adds 1 to `cycles_since_green` every *tick*, not every cycle. The "starved lane" rule then fires almost every time and always returns 30 s | Measured: identical decisions in all 20 balanced-traffic runs |
| **B3** | AI measures demand wrongly | `queue_length` counts every vehicle in the lane, including those already past the junction | Code |
| **B4** | Needless yellow light | If the AI keeps the same direction green, the engine still runs a 3 s yellow first | Code |
| **B5** | Highway controller has the B2 bug too | [`highway_intersection.py:98`](../backend/simulation/highway_intersection.py#L98) | Code |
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
| **F2** | Stage 1 "smart" timing is hard-coded | Always 4 s and 10 s, whatever the traffic: [`TrafficScene.jsx:491`](../frontend/src/components/TrafficScene.jsx#L491) | Measured |
| **F3** | Pause resets the signal timer | The timer effect re-runs whenever the simulation status changes | Measured on Stage 1 and 2; same code on Ambulance |
| **F4** | Car speed depends on the monitor | Stage 1, Problem and Ambulance move cars a fixed distance *per frame*. A 144 Hz screen runs 2.4x faster than a 60 Hz one, and a slow screen recording slows the cars down | Code |
| **F5** | Car counts stay on screen after Stop | Cars are removed but the counters are not reset | Measured on Stage 1 and Ambulance |
| **F6** | Three near-identical scene files | Problem, Stage 1 and Ambulance are ~560-630 line copies, so each fix is needed three times | Code |

### Ambulance page

| ID | Problem | Cause | Evidence |
|---|---|---|---|
| **A1** | Ambulance gets stuck in traffic | Priority only applies at the *next* normal signal change, because the effect in [`AmbulanceTrafficScene.jsx`](../frontend/src/components/AmbulanceTrafficScene.jsx#L552) does not react to a new emergency | Measured: it sat behind a stopped car for about 5 s while the panel showed East-West |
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
| **S5** | Car counts are random numbers, and freeze while running | [`Stage2.jsx:433`](../frontend/src/pages/Stage2.jsx#L433) uses `Math.random()`, and its timer restarts before it can fire | Measured |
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

## 4. Fixing the AI: what the prototype showed

The obvious fix for B2 is to count cycles properly. That **makes things worse**, because the busier road then keeps winning the green light. The controller's approach needs to change.

Average wait in seconds per vehicle (30 simulated minutes, 8 random seeds each):

| Traffic | Arrival rate* | Fixed 30 s | Current AI | Counting fix only | **Adaptive** |
|---|---|---|---|---|---|
| Balanced | 0.05 | 9.8 | 9.8 | 18.0 | **2.3 (-76%)** |
| Balanced | 0.10 | 10.4 | 10.4 | 22.0 | **3.0 (-71%)** |
| Balanced | 0.15 | 11.0 | 11.0 | 22.1 | **4.4 (-60%)** |
| Balanced | 0.20 | 11.4 | 11.4 | 24.9 | **7.0 (-39%)** |
| East-West 5x busier | 0.05 | 9.9 | 9.1 | 11.9 | **1.8 (-82%)** |
| East-West 5x busier | 0.10 | 10.6 | 10.3 | 12.4 | **2.4 (-77%)** |
| East-West 5x busier | 0.15 | 11.7 | 11.7 | 12.4 | **3.1 (-73%)** |
| East-West 5x busier | 0.20 | 13.4 | 13.3 | 12.9 | **4.4 (-67%)** |

*Average chance of a new vehicle per lane, per second.

**The adaptive rule**

1. Give a direction at least 7 s of green.
2. Keep it green while vehicles are still approaching the stop line.
3. Switch once its queue has cleared and someone is waiting on the other road.
4. Always switch after 60 s if someone is waiting, so nobody is stuck.

**Limits of these results**

- The baseline is a 30 s fixed timer. A shorter or better-tuned one would narrow the gap, so Phase 1 also compares against the best fixed timing.
- Only average waits were measured. Phase 1 adds the longest wait.
- This is a rule-based adaptive controller, not machine learning. The site and video should say so.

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
- [ ] Get the backend running on Render again, early, so hosting problems show up now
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
- [ ] Write tests that reproduce B2-B5 first
- [ ] Count only vehicles that have not crossed the stop line (B3)
- [ ] Build the adaptive controller from section 4 (B2)
- [ ] Extend a green without a yellow in between (B4)
- [ ] Add a short all-red gap between directions
- [ ] Run the simulation in seconds with smaller time steps
- [ ] Turn the benchmark into a permanent test, including longest wait and best fixed timing
- [ ] Remove the "optimizer" option or implement it (B10)

**Done when:** average wait is at least 25% below the 30 s fixed timer at every load in section 4, conflicting greens never happen, and no one waits beyond a set limit.

### Phase 2: Backend features
- [ ] One simulation per visitor, running at a steady speed (B7, B8)
- [ ] Limit simultaneous simulations, clean up abandoned ones, and log errors (B11)
- [ ] Ambulance priority: detect, yellow, all-red, green for the ambulance, then back to normal **as soon as it has crossed** (B9, A1-A4)
- [ ] An "add ambulance" command, plus occasional automatic ones (A5)
- [ ] Rebuild the Stage 2 highway so vehicles pass through every crossing in turn, with safe merging (B5, B6, S2-S4)
- [ ] A comparison endpoint: same traffic, fixed timer against adaptive

**Done when:** tests cover each item, and two visitors can run separate simulations without affecting each other.

### Phase 3: Connect the frontend
- [ ] Build one `useSimulation` hook: connect, reconnect, start, pause, stop (F1)
- [ ] Show clear "waking up the server" and "disconnected" messages
- [ ] Merge the three copied scenes into one shared scene (F6)
- [ ] **Stage 1:** real signals, timers and counts (F2-F5)
- [ ] **Problem:** same scene using the fixed timer, for a fair contrast
- [ ] **Ambulance:** add a "Send ambulance" button and an emergency status (A1-A5)
- [ ] **Stage 2:** correct vehicle sizes, matching layout, roads inside the map, working Side View, real counts (S1-S9)

**Done when:** on every page, lights, cars and panel agree; Pause freezes everything and resumes exactly; Stop resets everything.

### Phase 4: Real analytics
- [ ] Replace typed-in figures with results from the comparison endpoint (N1, N2)
- [ ] Remove the CO₂ figure, or calculate it from idle time and show the formula
- [ ] Label simulated results as simulated

**Done when:** every number on the page can be traced to a simulation run.

### Phase 5: Deploy
- [ ] Set the backend address as a Vercel environment variable
- [ ] Allow only our own site to call the backend (it currently allows any site)
- [ ] Test on a Vercel preview, then merge to `main`
- [ ] Test every page on the live site, including a phone and a second browser

**Done when:** the live site passes the Phase 3 checks using the live backend.

### Phase 6: UI polish
- [ ] Page title, icon and "page not found" page (Q4, Q5)
- [ ] Faster first load by splitting the code per page (Q6)
- [ ] Remaining lint errors (Q2)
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
| 4 | Free or paid backend hosting? | **Open.** Suggested: free while building, then consider paid around the video launch. Free Render services sleep when idle, so the first visitor waits |

---|---|---|
| 1 | Who can log in to the Render account? Needed for its logs and to redeploy | If nobody can, create a new Render service |
| 2 | Free or paid backend hosting? Free Render services sleep when idle, so the first visitor waits | Free while building; consider paid around the video launch |
| 3 | Two or three crossings in Stage 2? | Three, matching the original design in `2nd_stage.md` |
| 4 | Who can push to this GitHub repo and merge to `main`? | Agree on one person to approve merges |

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
| 0. Start and safety | Code done on branch `fix/phase-0-foundation` (B1, Q1, Q3). Remaining: push, merge, and get Render running |
| 1. Signal logic | Not started |
| 2. Backend features | Not started |
| 3. Connect frontend | Not started |
| 4. Real analytics | Not started |
| 5. Deploy | Not started |
| 6. UI polish | Not started |
| 7. Video | Not started |
