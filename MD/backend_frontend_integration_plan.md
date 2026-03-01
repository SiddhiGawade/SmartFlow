# Plan: Integrating AI Backend with Frontend (React + WebSockets)

## Objective
Currently, the SmartFlow frontend relies on hardcoded timers and math to move cars around the 3D visualizer. The goal is to connect the React frontend to the deployed Python (FastAPI) backend. The backend will use AI (Reinforcement Learning / Rule-Based Logic) to calculate traffic light changes and vehicle movements. The frontend will only act as a "dumb screen," rendering exactly what the backend tells it to!

## System Architecture
* **Source of Truth:** The backend Python simulation.
* **Communication Layer:** WebSockets (`ws://`) for real-time traffic updates (30+ frames per second) and REST APIs (`http://`) for controls (Start/Stop).
* **Frontend:** React + Three.js will parse the JSON data from the WebSocket and reposition 3D cars and change traffic light colors in real-time.

---

## Step-by-Step Implementation Guide

### Step 1: Update Frontend Control UI (API Calls)
We need to trigger the simulation from the backend when the user opens the page or clicks a button.
1. Create functions in React to call the Backend REST APIs:
   * `POST /api/simulation/start`
   * `POST /api/simulation/pause`
   * `POST /api/simulation/stop`
2. Add a `Start Simulation` and `Pause Simulation` button to the Stage 1 and Stage 2 UI components.

### Step 2: Establish WebSocket Connection in React
Set up a WebSocket connection inside your React components (`Stage1.jsx` / `ProblemTrafficScene.jsx`).
```javascript
// Example Connection Logic inside a useEffect hook
const ws = new WebSocket("wss://smartflow-backend-tcw8.onrender.com/ws/simulation");

ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    // data contains: { vehicles: [...], lights: [...] }
    update3DScene(data);
};
```

### Step 3: Remove Hardcoded 3D Logic
Currently, files like `vehicleLogic.js` manually move the cars forward `z -= speed`. This must be removed.
* **New Flow:** Cars should simply be assigned `x` and `y` coordinates based directly on the numbers coming from the WebSocket JSON. 
* If a car's ID matches an existing 3D mesh, update its position. 
* If a new car ID appears from the WebSocket, render a new 3D car block.
* If a car ID disappears from the WebSocket, remove the 3D car block.

### Step 4: Connect Traffic Light Materials (Red/Green/Yellow)
The backend AI decides when a light turns green to optimize flow. The WebSocket will send a state like `{"north": "green", "east": "red"}`.
* Map these string values to the 3D materials (e.g., `emissiveColor = 0x00FF00` for green, `0xFF0000` for red) inside your Three.js `trafficSignals` array.

### Step 5: Stage 2 (Highway) Implementation
Apply the exact same logic for the Highway view using the `/ws/simulation/stage2` WebSocket endpoint. The backend handles the math for cars merging into lanes—the frontend just needs to plot their new coordinates.

---

## Summary of the Data Flow
1. User clicks **"Start Simulation"**.
2. Frontend sends `POST` request to `https://smartflow-backend-tcw8.onrender.com/api/simulation/start`.
3. Backend starts the Engine and AI Controller.
4. Frontend connects to WebSockets: `wss://smartflow-backend-tcw8.onrender.com/ws/simulation`.
5. Backend streams JSON coordinates 10 times a second.
6. React state updates `setVehicles(data.vehicles)` and `setLights(data.lights)`.
7. React re-renders the 3D scene, moving cars and changing colors dynamically!
