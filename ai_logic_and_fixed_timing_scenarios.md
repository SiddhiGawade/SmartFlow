# SmartFlow: AI Decision Logic & Fixed Timing Scenarios

This document clarifies how SmartFlow's AI logic works regarding vehicle density and breaks down the different problem scenarios that fall under "Fixed Timing Inefficiency." You can use this to explain the core concepts to the judges.

---

## 1. How Does the AI Decide Priority? (High vs. Low Density)

**The Question:** If density is high, do we give it more priority, or do we prioritize the lane with fewer vehicles?
**The Answer:** The lane with **higher density gets MORE priority (more green light time)**, but the AI ensures the lane with lower density is not ignored forever.

**The Logic Explained:**
1.  **Vehicle Detection:** The system uses Computer Vision (like YOLO models via CCTV cameras) to count the number of vehicles waiting or approaching in each lane in real-time.
2.  **Dynamic Timer Allocation:** Instead of a fixed 60-second green light for every lane, the AI calculates the *required* time based on the current queue length.
    *   If North-South (N-S) has 20 cars, the AI might calculate it needs 40 seconds to clear.
    *   If East-West (E-W) has only 2 cars, the AI calculates it only needs 5 seconds to clear.
3.  **The Decision:**
    *   The AI will give N-S a longer green light (e.g., 40 seconds) to clear the heavy traffic.
    *   Then, it will switch to E-W with a shorter green light (e.g., 5-10 seconds) to let the few waiting cars pass.
4.  **The "Anti-Starvation" Rule:** To prevent a few cars in a low-density lane from waiting forever while a high-density lane flows continuously, the AI has a "Maximum Wait Time" constraint. If a single car in the E-W lane has been waiting for an unacceptable amount of time (e.g., 2 minutes), the AI will force a signal change to serve that lane, regardless of the N-S density.

**Summary for Judges:** *"Our AI dynamically scales the green light duration based on real-time vehicle counts. It gives more time to crowded lanes to maximize throughput and clear congestion, while using minimum and maximum time thresholds to ensure no single car waits unfairly long."*

---

## 2. The Multiple Scenarios of "Fixed Timing Inefficiency"

"Fixed Timing" isn't just one problem—it manifests differently depending on the traffic state. Here are sub-scenarios you can demonstrate in the 3D view to show why static timers fail:

### Scenario A: The "Wasted Green" (High Demand vs. Zero Demand)
*   **The Problem State:** N-S is packed with 30 cars. E-W is completely empty.
*   **Fixed Timer Issue:** The signal blindly turns green for E-W for 60 seconds. The 30 cars on N-S wait in extreme frustration while an empty road gets a green light.
*   **SmartFlow Solution:** The AI detects E-W is empty and skips its phase entirely (or cuts it down to 2 seconds), instantly giving the green light back to N-S.

### Scenario B: The "Premature Red" (Heavy Demand vs. Moderate Demand)
*   **The Problem State:** N-S has a huge traffic jam (50 cars). E-W has normal traffic (15 cars).
*   **Fixed Timer Issue:** Both lanes are strictly given 30 seconds. E-W clears its 15 cars in 20 seconds, wasting 10 seconds of green light. N-S manages to clear only 20 of its 50 cars before the light abruptly turns red, leaving 30 cars stuck for another full cycle. The N-S queue keeps growing uncontrollably.
*   **SmartFlow Solution:** The AI gives E-W exactly 20 seconds (just enough to clear) and shifts those saved 10 seconds to N-S, giving it 40 seconds. Both lanes are managed optimally without wasting a single second of green time.

### Scenario C: The "Midnight Wait" (Low Demand vs. Low Demand)
*   **The Problem State:** It's late at night. One car arrives at N-S. E-W is completely empty.
*   **Fixed Timer Issue:** The N-S car arrives just as its light turns red. It is forced to sit at the intersection for 60-90 seconds staring at an empty cross-street.
*   **SmartFlow Solution:** The AI acts as a reactive sensor. Since the E-W street is empty, the moment the N-S car is detected, the AI instantly turns the N-S light green. Zero wait time.
