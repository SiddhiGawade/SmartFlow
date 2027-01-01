# SmartFlow: AI and Positioning Plan

Written 31 Dec 2026, and corrected the same day: **the website does not run computer vision.** This is part 2 of 2. Part 1 is [UI_PLAN.md](UI_PLAN.md).

## Update, 1 January 2027: the website uses the rules

Visitors told us that AI is more than this task needs. We checked, and agreed: the website now uses the simple rules in [`adaptive.py`](../backend/ai/adaptive.py). The trained AI stays in this repository for comparison (`ai_mode: "ai"`), and the website as it was with the AI is on the branch `website-v1`.

The rules are the same as before, but they now see only the 60 m that the cameras cover. That makes them fit what the website shows, and brings them close to the AI. Average wait in seconds, with the longest single wait in brackets:

| Traffic | Fixed timer | Rules, 60 m | AI |
|---|---|---|---|
| Junction, equal, light | 9.7 (39) | 2.4 (23) | 2.3 (25) |
| Junction, equal, normal | 12.0 (56) | 5.1 (38) | 5.1 (33) |
| Junction, equal, heavy | 17.2 (75) | 13.3 (62) | 12.8 (66) |
| Junction, one busy road, light | 10.8 (43) | 1.7 (39) | 1.7 (29) |
| Junction, one busy road, normal | 21.1 (137) | 3.3 (42) | 3.2 (44) |
| Junction, one busy road, heavy | 99.6 (334) | 9.6 (70) | 9.3 (76) |
| Highway, light | 12.8 (54) | 4.9 (37) | 4.6 (34) |
| Highway, normal | 15.1 (71) | 8.0 (66) | 7.9 (47) |
| Highway, heavy | 20.1 (96) | 15.2 (130) | 14.3 (107) |

The AI also needs 4% to 7% more server time, and every decision of the rules has a reason that can be explained. What we give up: on a nearly full highway the AI is still better, both on average and for the longest wait.

Do not call the signal on the website "AI". Call it a "smart signal". The rest of this plan describes the AI version.

---

**Goal:** show, like a game, how a city could work if its signals had cameras and an AI choosing the green time.

---

## 1. The idea

> **SmartFlow is a simulation of traffic lights that can see.** Cameras on the signals watch every road. The busy road gets more green time, and a green light that nobody is using moves on to the next road.

| | In real life (explained in the video) | On the website (the simulation) |
|---|---|---|
| **Camera** | A real camera on the signal | A 3D camera on a pole, shown scanning the road |
| **Counting** | Computer vision finds the vehicles in the picture | The simulation already knows where every vehicle is, so it gives the count directly |
| **Decision** | AI chooses the green time | A small AI model chooses the green time |
| **Signal** | A real signal changes | The 3D signal changes |

**Not part of this project:** a vision model, live video analysis, or real traffic footage.

---

## 2. What the viewer sees

This is the main moment of the website:

1. **The camera watches.** Every signal has a pole with a camera on it, a small blinking light, and a soft blue beam over the road.
2. **It counts.** Vehicles inside the beam get a thin frame, and a label above the road shows "6 vehicles".
3. **It compares.** A card shows both roads: "North-South 6, East-West 0".
4. **It decides.** The card shows the choice, such as "East-West is empty. Switching to North-South."
5. **The signal changes**, and the queue drives off.

The frames and counts come from the simulation, so they always match the decision. The beam is blue, because red, yellow and green are only used for signals.

On the **Problem** page there are no cameras. The fixed timer keeps giving green to an empty road, which makes the difference easy to see.

---

## 3. How the signal decides

### What it knows

Only what a camera could see, up to 60 m from the signal: how many vehicles are on each road, how close they are, how many stand still, and how long each road has waited.

### What it chooses

At the start of a green, and each time the granted seconds run out, the AI chooses: **switch now, or add 2, 5 or 10 seconds.**

We tested this before planning, using simple formulas and a 60 m view. Average wait in seconds, with the longest single wait in brackets:

| Method | Equal, light | Equal, normal | Equal, heavy | Uneven, light | Uneven, normal | Uneven, heavy |
|---|---|---|---|---|---|---|
| Fixed 30 s timer | 9.9 (38) | 10.9 (40) | 16.1 (70) | 10.7 (38) | 17.0 (69) | 71.0 (244) |
| **Today's rules** (see the whole road) | 2.8 (17) | **4.8 (38)** | **10.9 (51)** | 2.4 (22) | **3.6 (40)** | **8.2 (45)** |
| Set all seconds once, 3 s per vehicle | 4.4 (23) | 7.3 (38) | 13.5 (49) | 3.0 (24) | 5.7 (34) | 22.6 (113) |
| Give seconds in small steps, 1 s per vehicle | **2.6 (41)** | 6.6 (44) | 14.9 (63) | **1.6 (38)** | 4.0 (42) | 10.4 (46) |

*Stage 1, 8 runs of 10 minutes for each cell, with the same traffic for every method. The formulas were not tuned, so this shows a direction, not final results.*

Setting all the seconds once was worse than today's rules in every case, because new cars arrive after the decision. Small steps looked more promising. Today's rules are a strong opponent, so the AI may only match them.

### How it learns

- A small neural network, trained with a form of reinforcement learning. In the simulation, the same moment is played again with each choice, and the network learns how many seconds of waiting each choice costs. This is repeated for several rounds, each time with the better network in control.
- Training runs on this laptop. The server only runs the finished model, which is light enough for the free plan.

### Fixed rules around the AI

- **A green light nobody is using ends** as soon as someone waits on the other road
- every green lasts at least 5 s, and a waiting road gets its turn after 40 s at most
- a vehicle that has already waited 20 s is let through before the green ends. Without this rule, the end of a long queue could miss several greens, and one vehicle in our tests waited 124 s
- yellow for 3 s, then all red for 2 s
- an ambulance always gets the next green
- if the model fails, today's rules take over

### Results

Measured with `backend/benchmark.py`: 10 runs of 15 minutes for each case, with traffic that was not used in training. Average wait in seconds, with the longest single wait in brackets:

| Traffic | Fixed timer | Rules only | AI | AI and fixed timer | AI and rules |
|---|---|---|---|---|---|
| Junction, equal, light | 9.7 (39) | 2.9 (23) | **2.3 (25)** | −76% | −21% |
| Junction, equal, normal | 12.0 (56) | **5.0 (38)** | 5.1 (33) | −57% | +2% |
| Junction, equal, heavy | 17.2 (75) | 13.1 (62) | **12.8 (66)** | −26% | −2% |
| Junction, one busy road, light | 10.8 (43) | 2.3 (27) | **1.7 (29)** | −84% | −26% |
| Junction, one busy road, normal | 21.1 (137) | 3.6 (44) | **3.2 (44)** | −85% | −11% |
| Junction, one busy road, heavy | 99.6 (334) | 9.6 (78) | **9.3 (76)** | −91% | −3% |
| Highway, light | 12.8 (54) | 5.0 (38) | **4.6 (34)** | −64% | −8% |
| Highway, normal | 15.1 (71) | 8.3 (54) | **7.9 (47)** | −48% | −5% |
| Highway, heavy | 20.1 (96) | 16.9 (171) | **14.3 (107)** | −29% | −15% |

The AI is better than the rules in 8 of 9 cases, never more than 2% worse, and nobody waits more than 90 s at the junction. It needs about 10% more server time than the rules. Most of the gain over a fixed timer comes from looking at the road at all; the AI adds a smaller gain on top of that.

---

## 4. Positioning

| Where | Wording |
|---|---|
| One line | A simulation of traffic lights that can see |
| Landing page | Cameras watch the roads. AI decides the green time. See how it could work in a simulated city. |
| In the video | "In real life, computer vision would count the vehicles from these cameras. Here we show the idea as a simulation." |

| Say | Do not say |
|---|---|
| "In our simulation" | "Reduces city traffic by 90%" |
| "Simulated cameras" | "The website uses computer vision" |
| "In real life, computer vision would do the counting" | "It analyses live traffic" |
| "A trained AI model decides" (after A3) | "AI" for today's hand-written rules |

**Carbon emissions** are described as an aim: less standing still means less fuel burned. No CO₂ number appears unless we calculate one (A4).

---

## 5. Step-by-step plan

### A1: Cameras in the simulation
- [x] The AI receives only what the cameras see: vehicles within 60 m
- [x] The server sends the count for each camera to the website
- [x] Rule: a green light nobody is using ends early
- [x] Run the benchmark again and publish the new numbers

**Done when:** all tests pass, and the counts on screen always match the ones behind the decision.

### A2: Train the AI
- [x] `training/` folder, separate from the server code
- [x] Train on light to heavy, equal and uneven traffic, for the junction and the highway
- [x] Compare with today's rules on traffic it has never seen

**Done when:** the AI's average wait is never more than 5% above today's rules, it is lower in at least half of the cases, and nobody waits more than 90 s at the junction.

**If it does not get there in time,** the site keeps today's rules and calls them "smart signal", not AI.

### A3: Put the AI on the site
- [x] Add it as a new controller, with today's rules as backup
- [x] Decision card from section 2
- [x] Analytics compares the fixed timer and the AI
- [x] Update the wording from section 4

**Done when:** it runs at full speed on the live server, and every page describes it correctly.

### A4: Only if time allows
- [ ] Motorbikes, trucks and buses with their own sizes
- [ ] Estimated fuel and CO₂ in the simulation, using [Argonne's idling figures](https://afdc.energy.gov/files/u/publication/which_is_greener.pdf)

The 3D cameras, beams and frames are built in U4 of [UI_PLAN.md](UI_PLAN.md).

---

## 6. The video

1. **You, 20 to 30 seconds:** the red light with nobody crossing, and the idea: cameras, computer vision and AI.
2. **Screen recording:** Problem, smart junction with the cameras, ambulance, highway, results.
3. **You again:** this is a simulation, what a real version would need, and the link.

---

## 7. Decisions

Settled on 31 Dec 2026.

| # | Question | Decision |
|---|---|---|
| 1 | Does the website run computer vision? | **No.** It is shown as a game-like simulation and explained in the video |
| 2 | Do we need real footage? | No |
| 3 | Is there a deadline? | Yes, 1 January 2027. The order of work is at the top of [UI_PLAN.md](UI_PLAN.md) |
| 4 | Do we pay for hosting? | No, we stay on the free plan |
