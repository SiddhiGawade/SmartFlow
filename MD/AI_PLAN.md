# SmartFlow: AI and Positioning Plan

Written 31 Dec 2026, and corrected the same day: **the website does not run computer vision.** This is part 2 of 2. Part 1 is [UI_PLAN.md](UI_PLAN.md).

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

- A small neural network, trained with reinforcement learning. It controls simulated traffic, tries choices, and is penalised for every second that vehicles wait.
- Training runs on this laptop. The server only runs the finished model, which is light enough for the free plan.

### Fixed rules around the AI

- **A green light nobody is using ends** as soon as someone waits on the other road
- every green lasts at least 5 s, and a waiting road gets its turn after 40 s at most
- yellow for 3 s, then all red for 2 s
- an ambulance always gets the next green
- if the model fails, today's rules take over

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
- [ ] Controllers receive only what the camera sees: vehicles within 60 m
- [ ] The server sends the count for each camera to the website
- [ ] Rule: a green light nobody is using ends early
- [ ] Run the benchmark again and publish the new numbers

**Done when:** all tests pass, and the counts on screen always match the ones behind the decision.

### A2: Train the AI
- [ ] `training/` folder, separate from the server code
- [ ] Train on light to heavy, equal and uneven traffic, for the junction and the highway
- [ ] Compare with today's rules on traffic it has never seen

**Done when:** the AI's average wait is never more than 5% above today's rules, it is lower in at least half of the cases, and nobody waits more than 90 s at the junction.

**If it does not get there in time,** the site keeps today's rules and calls them "smart signal", not AI.

### A3: Put the AI on the site
- [ ] Add it as a new controller, with today's rules as backup
- [ ] Decision card from section 2
- [ ] Analytics compares the fixed timer and the AI
- [ ] Update the wording from section 4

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
