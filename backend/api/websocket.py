"""
WebSocket handler — streams simulation state to the frontend.
"""

import asyncio
import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()


@router.websocket("/ws/simulation")
async def simulation_websocket(websocket: WebSocket):
    """
    WebSocket endpoint that streams simulation state every tick.

    The frontend connects here and receives JSON state snapshots.
    It can also send control messages (start, pause, config updates).
    """
    await websocket.accept()

    try:
        while True:
            # Import here to avoid circular imports
            from api.routes import engine

            if engine is not None and engine.is_running:
                # Advance simulation by one tick
                state = engine.tick()

                # Send state to frontend
                await websocket.send_json(state)

                # Control tick speed based on speed_multiplier
                delay = engine.config.tick_rate / engine.config.speed_multiplier
                await asyncio.sleep(delay)
            else:
                # Simulation not running — wait and check again
                await asyncio.sleep(0.5)

            # Check for incoming messages (non-blocking)
            try:
                data = await asyncio.wait_for(
                    websocket.receive_text(),
                    timeout=0.01,
                )
                msg = json.loads(data)
                await _handle_ws_message(msg)
            except asyncio.TimeoutError:
                pass  # No message — continue

    except WebSocketDisconnect:
        pass


async def _handle_ws_message(msg: dict):
    """Handle control messages from the frontend via WebSocket."""
    from api.routes import engine

    action = msg.get("action")

    if action == "pause" and engine:
        engine.is_running = not engine.is_running
    elif action == "speed" and engine:
        engine.config.speed_multiplier = msg.get("value", 1.0)
    elif action == "spawn_rate" and engine:
        engine.spawner.set_spawn_rate(msg.get("value", 0.3))
