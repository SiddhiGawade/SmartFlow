# SmartFlow: UI Redesign Plan

Written 31 Dec 2026. This is part 1 of 2. Part 2 is [AI_PLAN.md](AI_PLAN.md), which covers the simulated cameras and the AI that chooses the green time. **The website does not run computer vision.** It shows the idea as a game-like simulation. This plan replaces Phase 6 of [FIX_PLAN.md](FIX_PLAN.md).

**Goal:** a visitor from LinkedIn opens the site on a phone or laptop, understands the idea within 30 seconds, and enjoys watching the city.

**Deadline:** 1 January 2027, 24 hours after this plan was approved.

**Order of work with this deadline**

| Order | Work | If time runs short |
|---|---|---|
| 1 | U1 foundation, U2 simulation screen, U3 cameras and light | Must be done |
| 2 | A1 and A2: train the AI. Training runs in the background during the city work | Must be done |
| 3 | U4 city with signal cameras, U5 captions and recording mode | Keep the cameras, houses, streets and captions. Drop people, night and the tour |
| 4 | A3: put the AI on the site | Must be done |
| 5 | U6 landing page | Keep all the text. Use a picture instead of the scrolling camera |
| 6 | A4: more vehicle types and CO₂ estimates | Only if everything above works |

**Stop adding features 5 hours before the deadline.** That time is for testing, one rehearsal and recording.

---

## 1. What is wrong today

Checked on the live site on 31 Dec 2026, at laptop (1440 × 810) and phone (390 × 844) sizes.

| ID | Problem | What we saw |
|---|---|---|
| **P1** | The control panel hides the simulation on phones | When open, it covers 82% of the width and 81% of the height. The junction is completely hidden |
| **P2** | The landing page is broken on phones | "SMARTFLOW" is cut off at both sides, the logo covers the "Home" link, and the traffic light sits on top of the title |
| **P3** | The landing page cannot scroll | `Landing.css` sets `overflow: hidden` on the whole site, so adding sections alone will not work |
| **P4** | The landing page explains nothing | A title, a button, and a flat car that drives past once |
| **P5** | Scenes open from straight above | You see grey roofs, and cars are only about 12 pixels long |
| **P6** | The city feels empty | Plain brick boxes and round trees on grass. No houses, shops, people, street lights or shadows. Few cars at the start |
| **P7** | Nobody explains how to use it | There is no introduction, and nothing says what to look at. Stage 1, Stage 2 and Ambulance wait, frozen, until you find Start |
| **P8** | The story is hidden | The order Problem → Solution → Results is only visible inside the ☰ menu |
| **P9** | The panel is a list of numbers | About 15 figures and controls with equal importance. The one that matters, waiting time, does not stand out |
| **P10** | Slow first load | One 1.6 MB JavaScript file, even for the landing page |
| **P11** | Small unfinished things | The browser tab says "frontend" with the Vite icon, and unknown addresses show a blank page |

---

## 2. The new look

**A living miniature city.** Clean, stylised 3D with soft shadows and warm evening light, like a premium city-building game.

What we borrow from games like GTA is the *feeling*, not the realism:

- the camera starts low, among the cars, instead of straight above
- you can click any car and ride behind it
- the city has districts, people, street lights, and day and night
- the controls sit at the edges of the screen, so the city stays the main thing

Realistic GTA-style graphics are not the target. They need a large art team and would not run on a phone. A consistent stylised city looks better than half-finished realism.

| Element | Choice |
|---|---|
| Dark panels over the city | Asphalt `#14181F`, slightly see-through |
| Light page background | The current cream, `#FEFAE0` |
| Main brand colour | The current dark green, `#283618` |
| Red, amber, green | **Used only for signals and waiting**, so colour always means something |
| Font | Outfit, which the site already uses, hosted by us instead of Google |
| Movement | Short and purposeful, and switched off for visitors who ask for reduced motion |

---

## 3. Technology

We keep React, Vite and React Three Fiber. They can do all of this, so changing the stack would cost time and gain nothing.

| Need | Tool | Notes |
|---|---|---|
| Smooth camera moves | `CameraControls` from drei | Already installed. Replaces `OrbitControls` |
| Lower quality on slow devices | `PerformanceMonitor` from drei | Already installed |
| Glow and soft shading (laptops only) | `@react-three/postprocessing` 3.2 | **Needs React Three Fiber 9.7 or newer. We have 9.5, so upgrade that first** |
| Page animation, scrolling, phone panel | `motion` 15 | MIT licence |
| Guided tour | `driver.js` 1.14 | MIT licence, small |
| Houses, shops, roads, extra vehicles | [Kenney](https://kenney.nl) city and car kits | CC0: free to use, no credit needed. The Car, Suburban and Roads kits include glTF files. Check the Commercial kit after download |
| Detailed car for the landing page | [Khronos "Car Concept"](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept) | CC BY 4.0: **we must credit it**, and remove the Khronos logos. 11.8 MB, so it must be compressed to under 2 MB. If it cannot be, use a stylised car |

**On this laptop:** the default Node version is 14, but the project needs 24 (`.nvmrc`). Switch before running any `npm` command.

---

## 4. The landing page

One scrolling page. The 3D city stays behind the first three sections, and the camera moves through it as you scroll.

| # | Section | What the visitor sees | Draft text |
|---|---|---|---|
| 1 | **Hero** | A detailed 3D car waits at a red light at dusk. The light turns green and it drives off, with the camera following | **Traffic lights that look before they change.** SmartFlow is a simulation of signals that react to real traffic instead of a fixed timer. [Watch the city] [How it works] |
| 2 | **The problem** | A queue at red beside an empty road with a green light | **You have waited at a red light for nobody.** Most of us have. A fixed timer gives every road the same green, busy or empty. In 2025, an average 10 km drive took 36 minutes in Bengaluru and 33 in Pune. |
| 3 | **The idea** | Four steps appear: camera, count, decide, change | **See. Count. Decide. Go.** Cameras at the junction see each road. The system counts the vehicles and chooses how long each green should last. |
| 4 | **Try it** | Four large cards with short moving previews | The Problem · One smart junction · A highway with three crossings · Ambulance priority |
| 5 | **Results** | Large numbers that link to Analytics | The figures come from `benchmark.json`: less waiting at the junction and on the highway, and the average ambulance wait. |
| 6 | **Why it matters** | Three short points | Less time lost. Less fuel burned while standing still, and so less CO₂. A clear road for ambulances. |
| 7 | **What is real** | Two short columns | **Real:** the traffic model, the signal decisions, the measured results. **Simulated:** the city, the vehicles and the cameras. SmartFlow does not control real signals. |
| 8 | **Team and links** | Photos, LinkedIn, GitHub | From the current About page |

**Rules for the text**

- Every number comes from `benchmark.json` or has a source link. Travel times: [TomTom, Pune](https://www.tomtom.com/traffic-index/city/pune/) and [Business Today, Bengaluru](https://www.businesstoday.in/latest/trends/photo/36-minutes-for-10-km-how-long-a-short-drive-takes-in-7-indian-cities-574098-2026-12-17). Check both again before publishing.
- **CO₂ is described as an aim, without a number**, until the simulation measures it (AI plan, phase A4).
- Cameras are always called **simulated**. In real life, computer vision would do the counting.

---

## 5. The simulation screen

The left sidebar and the right control panel are both removed.

**Laptop**

```
┌──────────────────────────────────────────────────────────────────┐
│ SmartFlow   1 Problem ─ 2 Junction ─ 3 Highway ─ 4 Ambulance ─ 5 Results   ? │
│                                                                  │
│ ┌ SIGNAL ───────────┐                        ┌ AVERAGE WAIT ───┐ │
│ │ ● North-South 18s │                        │   4.8 s         │ │
│ │ N-S ▮▮▮▮▮▮  6     │                        │   ▁▂▂▃▂▂        │ │
│ │ E-W ▮▮      2     │        THE CITY        │   More ▾        │ │
│ └───────────────────┘                        └─────────────────┘ │
│                                                                  │
│      "East-West is empty, so North-South keeps its green."       │
│          [ ⏸ ]  [1× 2× 5×]  [Traffic ▾]  [Camera ▾]              │
└──────────────────────────────────────────────────────────────────┘
```

**Phone**

```
┌────────────────────┐
│ ‹  2 of 5 Junction ? │
│                    │
│                    │
│      THE CITY      │   always at least 60% of the screen
│                    │
│  "East-West is     │
│   empty…"          │
├────────────────────┤
│ ● N-S 18s   4.8 s  │   always visible, about 110 px
│ [ ⏸ ]  [Next ›]    │
├ ─ ─ drag up ─ ─ ─ ─┤
│ Traffic, speed,    │   opens to 40% of the screen at most
│ camera, figures    │
└────────────────────┘
```

| Part | What it does |
|---|---|
| **Story steps** | Show the whole journey and where you are. "Next" leads to the following step |
| **Signal card** | Current light, seconds, and a queue bar for each road |
| **Result card** | One large number: average wait. "More" opens the rest |
| **Caption line** | One sentence explaining what is happening now |
| **Dock** | Play or pause, speed, traffic, camera, and the ambulance button where it applies |

Every simulation starts by itself, as the Problem page does now.

---

## 6. Helping a first-time visitor

| Help | How it works |
|---|---|
| **Opening shot** | The camera flies in from street level for about 4 seconds. Any click or tap skips it |
| **Short tour** | Four cards on the first visit: *this is the junction*, *this is the signal*, *this is the waiting time*, *change the traffic here*. Can be skipped, and does not appear again. The **?** button replays it |
| **Live captions** | One sentence, triggered by real events in the simulation. The backend already sends a reason for each decision, and `describe.js` already turns it into words |
| **Event cards** | Only for big moments: wasted green time, an ambulance arriving, an ambulance getting through. At most one at a time |
| **Labels in the city** | Tap a signal, camera or car to see what it is |
| **Try this** | After about 30 seconds, one suggestion, such as "Set the traffic to Heavy and watch the queue" |

Example captions:

- Problem: "The East-West light is green, but nobody is there. 6 vehicles are waiting on the other road."
- Junction: "North-South is clear, so the signal is switching early."
- Ambulance: "Ambulance from the south. Clearing its road now."

**Recording mode.** Adding `?present=1` to the address hides the menu, tour and suggestions, and makes captions larger. Many people watch LinkedIn videos on a phone without sound, so the captions must tell the story alone.

---

## 7. The city

| Feature | Details |
|---|---|
| **Districts** | One per corner of the junction: homes with gardens, shops, offices, and a park with a hospital |
| **Streets** | Kerbs, street lights, bus stops, signs, parked cars, and signals on arms over the road |
| **Signal cameras** | A 3D camera on a pole at every signal, with a blinking light and a soft blue beam over the road. Vehicles in the beam get a thin frame, and a label shows the count. Not on the Problem page, which has a fixed timer |
| **Vehicles** | Several car models, vans, trucks and buses, with turning wheels, brake lights and headlights |
| **People** | Walk on pavements only. They never cross the road, because the simulation does not include pedestrians |
| **Light** | Day, evening and night, with lit windows and headlights at night. Evening is the default |
| **Fuller start** | Begin with more traffic already on the road |

**Cameras**

| View | Use |
|---|---|
| **City** (default) | From an angle, close enough to recognise cars |
| **Ride along** | Follows behind any car you click |
| **Signal** | The view from the camera on the signal |
| **Map** | Today's view from above |

**Decoration must never look like data.** Parked cars stay off the road, and only vehicles sent by the backend drive on it.

---

## 8. Speed limits we must respect

| | Laptop | Phone |
|---|---|---|
| Frames per second | 50 or more | 30 or more on a mid-range Android |
| 3D models per page, compressed | 5 MB | 2.5 MB |
| Shadows and glow | Yes | Simple shadows, no glow |
| Landing page JavaScript before the 3D loads | 250 KB compressed | Same |

- Each page loads only its own code.
- The landing page shows a still picture first, and the 3D replaces it when ready.
- Repeated objects are drawn together, as the vehicles and trees are now.
- If the 3D cannot run, the text, controls and figures still work.

---

## 9. Step-by-step plan

One branch per phase. Test the Vercel preview before merging, because pushing to `main` changes the live site.

### U1: Foundation
- [x] Shared colours, spacing and font in one file, `src/styles/tokens.css`
- [x] Remove the site-wide `overflow: hidden` (P3). It also stopped phone visitors from scrolling the About page
- [x] Load each page separately (P10)
- [x] Title, icon, link preview image for LinkedIn, and a "page not found" page (P11)
- [x] Delete `Convertible.glb` (1.7 MB) and other files nothing uses
- [x] Reload once by itself when an open tab is older than the site
- [x] Temporary fix for the cut-off title on phones (P2), until U6

**Done when:** all pages scroll where they should, and the landing page no longer downloads the 3D code before it needs it.

**Result:** met. The landing page's JavaScript went from 1.6 MB to 238 KB (77 KB compressed). All pages were tested in Chromium at phone and laptop sizes.

### U2: New simulation screen
- [x] Build `StoryNav`, `SignalCard`, `ResultCard`, `CaptionBar`, `Dock` and the phone `BottomSheet`
- [x] Move Problem, Stage 1, Stage 2 and Ambulance onto them
- [x] Remove `LeftSidebar` and `RightSidebar`
- [x] Start every simulation automatically
- [x] Highway: pick a crossing by tapping it, instead of listing all three at once

**Done when:** on a 390 × 844 phone the city keeps at least 60% of the screen at all times, and every control works with a thumb and with a keyboard.

**Result:** met. With the controls open, the city keeps 66% of a 390 × 844 phone. Basic captions were added here already, so U5 only has to improve them.

### U3: Camera and light
- [x] Upgrade React Three Fiber, then retest every page
- [x] City, Ride along, Signal and Map cameras, with smooth moves between them (P5)
- [x] Opening shot
- [x] Shadows, evening light, and automatic quality reduction

**Done when:** no page opens from above, and the frame rates in section 8 are met with today's buildings.

**Result:** met. 47 to 60 frames per second on the test laptop with shadows and glow, and quality drops by itself on slower devices. A real phone still has to be tried.

### U4: The living city
- [x] Buildings, streets, trees and people made in code from simple shapes. Nothing was downloaded, so there are no new licences
- [x] Signal cameras with beam, vehicle frames and counts (not on the Problem page)
- [x] Districts, streets, signals on arms and people (P6)
- [x] Turning wheels on the car model, brake lights, headlights, and an auto-rickshaw
- [x] Day, evening and night, under Camera
- [x] Fuller start: 2.5 times the normal traffic on the road when a run begins. The published results are not affected
- [ ] Try it on a real mid-range Android phone
- [x] Write down where the car, van, truck and ambulance models came from, and their licences: see the README. The landing page credits them

**Done when:** a screenshot from any camera looks like a city, and the frame rates are still met.

**Result:** met on the laptop: 60 frames per second with all effects, after about 8 seconds of loading at 30 to 40. A phone-size window also runs smoothly, but on the laptop's graphics chip, so a real phone still has to be tried. The scene uses about 100 drawing steps, and 300,000 to 480,000 triangles at phone quality. Buses and other vehicle sizes come with A4, because the simulation gives every vehicle the same length.

### U5: Guidance
- [x] Captions driven by real simulation events. An ambulance or wasted green turns the caption red or yellow, so separate event cards are not needed
- [x] First-visit tour, labels in the city, and one "Try this" idea on each page (P7)
- [x] Keyboard: ← and → change the page, Space pauses, C changes the camera, L changes the light
- [x] Recording mode: add `?present=1` to the address, and `?present=0` to leave it. The menu, tour and ideas disappear, the captions grow, and the pointer hides when it stands still

**Done when:** three people who have never seen the site can each say what it does and change the traffic, without help.

**Result:** built and tested on laptop and phone sizes. The try-out with three people still has to be done.

### U6: Landing page
- [x] The eight sections from section 4, starting with a layout that works without 3D
- [x] Hero scene and scrolling camera
- [x] Move the team here, and send `/about` to it
- [x] Restyle Analytics to match
- [x] New picture for shared links, for example on LinkedIn

**Done when:** it reads well on a phone, the first picture appears within 2.5 seconds on 4G, and every number has a source.

**Result:** met. The main text appears after about 1.5 seconds on a simulated slow phone with 4G. Visitors who prefer less motion, or whose device cannot show 3D, see a still picture of the city.

### U7: Final checks
- [ ] Chrome, Edge, Firefox and WebKit, plus a real Android phone
- [ ] Reduced motion, keyboard use and text contrast
- [ ] Update the README

---

## 10. Risks

| Risk | How we handle it |
|---|---|
| The city looks good but runs slowly on phones | Measure after U3 and again after U4. Remove detail on phones first |
| Models from different sources do not match | Use one family (Kenney) for the city. The detailed car appears only on the landing page |
| Too much to finish | U1, U2, U3 and U5 fix the real problems. U4 and U6 can be released in smaller pieces |
| A burst of LinkedIn visitors | 8 visitors at once ran at full speed on the live server. The limit is set to 25, which is untested there. Test 25 before posting |
| The free server falls asleep after 15 quiet minutes | It takes about a minute to wake. We stay on the free plan, so show the city and a friendly message meanwhile, and open the site shortly before posting |
