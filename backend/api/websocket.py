"""
WebSocket handler — streams simulation state to the frontend in real-time.
Supports both Stage 1 (4-way intersection) and Stage 2 (Highway + Service Roads).
"""

import asyncio
import json
import logging

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import ValidationError

from api import routes
from models.schemas import SimulationConfigRequest

router = APIRouter()
logger = logging.getLogger("uvicorn.error")

FRAME_TIME = 0.1  # seconds between updates sent to the browser

# WebSocket action -> configuration field it changes
CONFIG_ACTIONS = {
    "speed": "speed_multiplier",
    "spawn_rate": "spawn_rate",
    "ai_mode": "ai_mode",
}


@router.websocket("/ws/simulation")
async def simulation_websocket(websocket: WebSocket):
    """Stream Stage 1 simulation state."""
    await _stream(websocket, routes.get_engine)


@router.websocket("/ws/simulation/stage2")
async def highway_simulation_websocket(websocket: WebSocket):
    """Stream Stage 2 highway simulation state."""
    await _stream(websocket, routes.get_highway_engine)


async def _stream(websocket: WebSocket, get_engine):
    """Advance the simulation in real time and send its state after every frame."""
    await websocket.accept()
    owed = 0.0  # simulated seconds not yet run

    try:
        while True:
            engine = get_engine()
            if engine is not None and engine.is_running:
                owed += FRAME_TIME * engine.config.speed_multiplier
                while owed >= engine.config.tick_rate - 1e-9:
                    engine.step()
                    owed -= engine.config.tick_rate
                await websocket.send_json(engine.get_state())

            # Wait for the next frame, handling a control message if one arrives
            try:
                text = await asyncio.wait_for(websocket.receive_text(), timeout=FRAME_TIME)
                _handle_message(get_engine(), text)
            except asyncio.TimeoutError:
                pass
    except WebSocketDisconnect:
        pass
    except Exception:
        logger.exception("Simulation stream failed")


def _handle_message(engine, text: str):
    """Apply a control message such as {"action": "speed", "value": 2}."""
    try:
        message = json.loads(text)
        action, value = message.get("action"), message.get("value")
        if engine is None:
            return
        if action == "pause":
            engine.is_running = not engine.is_running
        elif action in CONFIG_ACTIONS:
            update = SimulationConfigRequest(**{CONFIG_ACTIONS[action]: value})
            engine.update_config(update.spawn_rate, update.speed_multiplier, update.ai_mode)
    except (json.JSONDecodeError, AttributeError, ValidationError):
        logger.warning("Ignored an invalid control message")
