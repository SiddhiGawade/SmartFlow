"""
One private simulation for one visitor.

The simulation lives exactly as long as the WebSocket connection. It runs on the
server's clock, so its speed does not depend on the visitor's device or connection.
"""

import asyncio
import logging
import time
from typing import Any, Dict

from fastapi import WebSocket, WebSocketDisconnect
from pydantic import ValidationError

from api import origins
from api.messages import Command
from simulation.engine import SimulationConfig

logger = logging.getLogger("uvicorn.error")

FRAME_TIME = 0.1          # seconds between updates sent to the browser
MAX_CATCH_UP = 0.3        # seconds of delay to make up for; beyond this, slow down instead
MAX_SESSIONS = 25         # simulations at the same time, for the whole server
IDLE_LIMIT = 15 * 60      # seconds without running before the connection is closed
MAX_RUN_TIME = 60 * 60    # seconds before a forgotten run is stopped

TRY_AGAIN_LATER = 1013    # standard WebSocket close codes
NORMAL = 1000
NOT_ALLOWED = 1008


class Session:
    active = 0

    def __init__(self, websocket: WebSocket, engine_class):
        self.websocket = websocket
        self.engine_class = engine_class
        self.settings: Dict[str, Any] = {"spawn_rate": engine_class.default_spawn_rate}
        self.engine = self._new_engine()
        self.status = "stopped"
        self.last_active = time.monotonic()
        self.run_started = 0.0
        self.wake = asyncio.Event()  # set when there is something new to send

    def _new_engine(self):
        engine = self.engine_class(SimulationConfig(**self.settings))
        engine.update_config(speed_multiplier=engine.config.speed_multiplier)  # apply limit
        return engine

    # ── Connection ────────────────────────────────────────

    async def run(self):
        if not origins.is_allowed(self.websocket.headers.get("origin")):
            await self.websocket.close(NOT_ALLOWED)
            return

        await self.websocket.accept()
        if Session.active >= MAX_SESSIONS:
            await self._send_error("The server is busy. Please try again in a minute.")
            await self.websocket.close(TRY_AGAIN_LATER)
            return

        Session.active += 1
        receiver = asyncio.create_task(self._receive())
        try:
            await self.websocket.send_json({"type": "layout", **self.engine.get_layout()})
            await self._stream(receiver)
        except (WebSocketDisconnect, RuntimeError) as error:
            # Sending to a browser that has just left raises one of these
            if not receiver.done():
                logger.warning("Simulation connection lost: %r", error)
        except Exception:
            logger.exception("Simulation failed")
            raise
        finally:
            Session.active -= 1
            receiver.cancel()

    async def _receive(self):
        """Handle commands until the browser disconnects."""
        try:
            async for text in self.websocket.iter_text():
                try:
                    self.handle(Command.model_validate_json(text))
                except ValidationError as error:
                    problem = error.errors()[0]
                    where = ".".join(str(part) for part in problem["loc"]) or "message"
                    await self._send_error(f"{where}: {problem['msg']}")
        finally:
            self.wake.set()

    async def _stream(self, receiver: asyncio.Task):
        """Advance the simulation in real time and send its state after every frame."""
        previous = time.monotonic()
        owed = 0.0  # simulated seconds still to run

        await self._send_state()
        while not receiver.done():
            now = time.monotonic()
            elapsed, previous = min(now - previous, MAX_CATCH_UP), now

            if self.status == "running":
                self.last_active = now
                owed += elapsed * self.engine.config.speed_multiplier
                while owed >= self.engine.config.tick_rate:
                    self.engine.step()
                    owed -= self.engine.config.tick_rate
                if now - self.run_started > MAX_RUN_TIME:
                    self.status = "paused"
                await self._send_state()
                delay = max(0.0, FRAME_TIME - (time.monotonic() - now))
            else:
                owed = 0.0
                if now - self.last_active > IDLE_LIMIT:
                    await self.websocket.close(NORMAL)
                    return
                delay = 30.0

            try:
                await asyncio.wait_for(self.wake.wait(), delay)
            except asyncio.TimeoutError:
                continue
            self.wake.clear()
            if self.status != "running" and not receiver.done():
                await self._send_state()

    async def _send_state(self):
        await self.websocket.send_json(
            {"type": "state", "status": self.status, **self.engine.get_state()})

    async def _send_error(self, message: str):
        await self.websocket.send_json({"type": "error", "message": message})

    # ── Commands ──────────────────────────────────────────

    def handle(self, command: Command):
        now = time.monotonic()
        self.last_active = now

        if command.action == "start":
            self.settings.update(command.changes())
            self.engine = self._new_engine()
            self.engine.prefill()
            self.status = "running"
            self.run_started = now
        elif command.action == "stop":
            self.engine = self._new_engine()
            self.status = "stopped"
        elif command.action == "pause" and self.status == "running":
            self.status = "paused"
        elif command.action == "resume" and self.status == "paused":
            self.status = "running"
            self.run_started = now
        elif command.action == "configure":
            changes = command.changes()
            changes.pop("seed", None)
            self.settings.update(changes)
            self.engine.update_config(**changes)
        elif command.action == "ambulance" and self.status == "running":
            self.engine.add_ambulance()

        self.wake.set()
