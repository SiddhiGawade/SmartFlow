"""
WebSocket handler — streams simulation state to the frontend in real-time.
Supports both Stage 1 (4-way intersection) and Stage 2 (Highway + Service Roads).
"""

import asyncio
import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect

router = APIRouter()


@router.websocket("/ws/simulation")
async def simulation_websocket(websocket: WebSocket):
    """
    WebSocket endpoint that streams Stage 1 simulation state every tick.
    """
    await websocket.accept()

    try:
        while True:
            from api.routes import get_engine

            engine = get_engine()

            if engine is not None and engine.is_running:
                state = engine.tick()
                await websocket.send_json(state)

                delay = engine.config.tick_rate / engine.config.speed_multiplier
                await asyncio.sleep(delay)
            else:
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
                pass
            except json.JSONDecodeError:
                pass

    except WebSocketDisconnect:
        pass
    except Exception:
        pass


@router.websocket("/ws/simulation/stage2")
async def highway_simulation_websocket(websocket: WebSocket):
    """
    WebSocket endpoint that streams Stage 2 highway simulation state every tick.
    """
    await websocket.accept()

    try:
        while True:
            from api.routes import get_highway_engine

            engine = get_highway_engine()

            if engine is not None and engine.is_running:
                state = engine.tick()
                await websocket.send_json(state)

                delay = engine.config.tick_rate / engine.config.speed_multiplier
                await asyncio.sleep(delay)
            else:
                await asyncio.sleep(0.5)

            # Check for incoming messages (non-blocking)
            try:
                data = await asyncio.wait_for(
                    websocket.receive_text(),
                    timeout=0.01,
                )
                msg = json.loads(data)
                await _handle_ws_message_stage2(msg)
            except asyncio.TimeoutError:
                pass
            except json.JSONDecodeError:
                pass

    except WebSocketDisconnect:
        pass
    except Exception:
        pass


async def _handle_ws_message(msg: dict):
    """Handle control messages from the frontend via WebSocket (Stage 1)."""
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


async def _handle_ws_message_stage2(msg: dict):
    """Handle control messages from the frontend via WebSocket (Stage 2)."""
    from api.routes import get_highway_engine

    engine = get_highway_engine()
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
        engine.spawner.set_highway_rate(float(value))
        engine.spawner.set_service_rate(float(value) * 0.5)
