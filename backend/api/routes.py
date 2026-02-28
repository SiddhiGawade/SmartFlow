"""
REST API routes for simulation control.
"""

from fastapi import APIRouter
from models.schemas import (
    SimulationConfigRequest,
    SimulationStartRequest,
    SimulationStatsResponse,
    MessageResponse,
)
from simulation.engine import SimulationEngine, SimulationConfig
from ai.rule_based import RuleBasedController
from ai.fixed_timer import FixedTimerController

router = APIRouter()

# ── Global simulation instance ────────────────────────────
engine: SimulationEngine | None = None


def get_engine() -> SimulationEngine | None:
    """Get the global engine instance (used by WebSocket handler)."""
    return engine


def _get_ai_controller(mode: str):
    """Factory for AI controllers."""
    if mode == "rule_based":
        return RuleBasedController()
    elif mode == "fixed":
        return FixedTimerController()
    else:
        return RuleBasedController()


@router.post("/simulation/start", response_model=MessageResponse)
async def start_simulation(body: SimulationStartRequest = SimulationStartRequest()):
    """Start a new simulation run."""
    global engine

    config = SimulationConfig()
    if body.config:
        if body.config.spawn_rate is not None:
            config.spawn_rate = body.config.spawn_rate
        if body.config.speed_multiplier is not None:
            config.speed_multiplier = body.config.speed_multiplier
        if body.config.ai_mode is not None:
            config.ai_mode = body.config.ai_mode
        if body.config.lane_length is not None:
            config.lane_length = body.config.lane_length

    engine = SimulationEngine(config=config)
    engine.ai_controller = _get_ai_controller(config.ai_mode)
    engine.create_default_intersection()
    engine.is_running = True

    return MessageResponse(
        message=f"Simulation started with AI mode: {config.ai_mode}",
        status="running",
    )


@router.post("/simulation/pause", response_model=MessageResponse)
async def pause_simulation():
    """Pause or resume the simulation."""
    global engine
    if engine is None:
        return MessageResponse(message="No simulation running", status="error")

    engine.is_running = not engine.is_running
    status = "running" if engine.is_running else "paused"
    return MessageResponse(message=f"Simulation {status}", status=status)


@router.post("/simulation/stop", response_model=MessageResponse)
async def stop_simulation():
    """Stop and reset the simulation."""
    global engine
    engine = None
    return MessageResponse(message="Simulation stopped", status="stopped")


@router.post("/simulation/config", response_model=MessageResponse)
async def update_config(body: SimulationConfigRequest):
    """Update simulation config while running."""
    global engine
    if engine is None:
        return MessageResponse(message="No simulation running", status="error")

    updates = body.model_dump(exclude_none=True)

    # If AI mode changed, swap controller
    if "ai_mode" in updates:
        engine.ai_controller = _get_ai_controller(updates["ai_mode"])

    engine.update_config(**updates)
    return MessageResponse(message="Configuration updated", status="ok")


@router.get("/simulation/stats")
async def get_stats():
    """Get current simulation statistics."""
    global engine
    if engine is None:
        return {"message": "No simulation running", "status": "error"}

    state = engine.get_state()
    return state["stats"]


@router.get("/simulation/state")
async def get_state():
    """Get full current simulation state (for polling instead of WebSocket)."""
    global engine
    if engine is None:
        return {"message": "No simulation running", "status": "error"}

    return engine.get_state()
