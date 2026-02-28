"""
WebSocket handler — streams simulation state to the frontend in real-time.
"""

import asyncio
import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()


@router.websocket("/ws/simulation")
async def simulation_websocket(websocket: WebSocket):
    """
    WebSocket endpoint that streams simulation state every tick.

    Flow:
    1. Frontend connects
    2. Every tick_rate/speed_multiplier seconds, advance simulation and send state
    3. Also listen for control messages from frontend (pause, speed, etc.)
    """
    await websocket.accept()

    try:
        while True:
            # Import here to avoid circular imports at module level
            from api.routes import get_engine

            engine = get_engine()

            if engine is not None and engine.is_running:
                # Advance simulation by one tick
                state = engine.tick()

                # Send state to frontend
                await websocket.send_json(state)

                # Control tick speed
                delay = engine.config.tick_rate / engine.config.speed_multiplier
                await asyncio.sleep(delay)
            else:
                # Simulation not running — idle wait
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
            except json.JSONDecodeError:
                pass  # Bad message — ignore

    except WebSocketDisconnect:
        pass
    except Exception:
        # Connection lost
        pass


async def _handle_ws_message(msg: dict):
    """Handle control messages from the frontend via WebSocket."""
    from api.routes import get_engine

    engine = get_engine()
    if engine is None:
        return

    action = msg.get("action")

    if action == "pause":
        engine.is_running = not engine.is_running

    elif action == "speed":
        value = msg.get("value", 1.0)
        engine.config.speed_multiplier = max(0.1, min(10.0, float(value)))

    elif action == "spawn_rate":
        value = msg.get("value", 0.3)
        engine.spawner.set_spawn_rate(float(value))

    elif action == "ai_mode":
        from ai.rule_based import RuleBasedController
        from ai.fixed_timer import FixedTimerController

        mode = msg.get("value", "rule_based")
        if mode == "fixed":
            engine.ai_controller = FixedTimerController()
        else:
            engine.ai_controller = RuleBasedController()
        engine.config.ai_mode = mode
