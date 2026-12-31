"""
REST API routes for simulation control — Stage 1 + Stage 2.
"""

from fastapi import APIRouter
from models.schemas import (
    SimulationConfigRequest,
    SimulationStartRequest,
    MessageResponse,
)
from simulation.engine import SimulationEngine, SimulationConfig
from simulation.highway_engine import HighwaySimulationEngine, HwySimulationConfig

router = APIRouter()

# ── Global simulation instances ───────────────────────────
engine: SimulationEngine | None = None
highway_engine: HighwaySimulationEngine | None = None


def get_engine() -> SimulationEngine | None:
    """Get the global Stage 1 engine instance (used by WebSocket handler)."""
    return engine


def get_highway_engine() -> HighwaySimulationEngine | None:
    """Get the global Stage 2 engine instance (used by WebSocket handler)."""
    return highway_engine


# ═══════════════════════════════════════════════════════════
#  STAGE 1 ENDPOINTS
# ═══════════════════════════════════════════════════════════

@router.post("/simulation/start", response_model=MessageResponse)
async def start_simulation(body: SimulationStartRequest = SimulationStartRequest()):
    """Start a new simulation run."""
    global engine

    settings = body.config.model_dump(exclude_none=True) if body.config else {}
    engine = SimulationEngine(SimulationConfig(**settings))
    engine.is_running = True

    return MessageResponse(
        message=f"Simulation started with AI mode: {engine.config.ai_mode}",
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

    engine.update_config(body.spawn_rate, body.speed_multiplier, body.ai_mode)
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


# ═══════════════════════════════════════════════════════════
#  STAGE 2 ENDPOINTS (Highway + Service Roads)
# ═══════════════════════════════════════════════════════════

@router.post("/simulation/stage2/start", response_model=MessageResponse)
async def start_highway_simulation(body: SimulationStartRequest = SimulationStartRequest()):
    """Start a new Stage 2 highway simulation."""
    global highway_engine

    settings = body.config or SimulationConfigRequest()
    highway_engine = HighwaySimulationEngine(HwySimulationConfig(
        **settings.model_dump(include={"lane_length"}, exclude_none=True)
    ))
    highway_engine.update_config(settings.spawn_rate, settings.speed_multiplier, settings.ai_mode)
    highway_engine.is_running = True

    return MessageResponse(
        message="Stage 2 Highway simulation started",
        status="running",
    )


@router.post("/simulation/stage2/pause", response_model=MessageResponse)
async def pause_highway_simulation():
    """Pause or resume Stage 2."""
    global highway_engine
    if highway_engine is None:
        return MessageResponse(message="No highway simulation running", status="error")

    highway_engine.is_running = not highway_engine.is_running
    status = "running" if highway_engine.is_running else "paused"
    return MessageResponse(message=f"Highway simulation {status}", status=status)


@router.post("/simulation/stage2/stop", response_model=MessageResponse)
async def stop_highway_simulation():
    """Stop and reset Stage 2."""
    global highway_engine
    highway_engine = None
    return MessageResponse(message="Highway simulation stopped", status="stopped")


@router.post("/simulation/stage2/config", response_model=MessageResponse)
async def update_highway_config(body: SimulationConfigRequest):
    """Update Stage 2 config while running."""
    global highway_engine
    if highway_engine is None:
        return MessageResponse(message="No highway simulation running", status="error")

    highway_engine.update_config(body.spawn_rate, body.speed_multiplier, body.ai_mode)
    return MessageResponse(message="Highway configuration updated", status="ok")


@router.get("/simulation/stage2/state")
async def get_highway_state():
    """Get full current Stage 2 state."""
    global highway_engine
    if highway_engine is None:
        return {"message": "No highway simulation running", "status": "error"}

    return highway_engine.get_state()
