"""
REST API routes for simulation control — Stage 1 + Stage 2.
"""

from fastapi import APIRouter
from models.schemas import (
    SimulationConfigRequest,
    SimulationStartRequest,
    SimulationStatsResponse,
    MessageResponse,
)
from simulation.engine import SimulationEngine, SimulationConfig
from simulation.highway_engine import HighwaySimulationEngine, HwySimulationConfig
from ai.rule_based import RuleBasedController
from ai.fixed_timer import FixedTimerController
from ai.highway_rule_based import HighwayRuleBasedController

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


def _get_ai_controller(mode: str):
    """Factory for AI controllers."""
    if mode == "rule_based":
        return RuleBasedController()
    elif mode == "fixed":
        return FixedTimerController()
    else:
        return RuleBasedController()


# ═══════════════════════════════════════════════════════════
#  STAGE 1 ENDPOINTS
# ═══════════════════════════════════════════════════════════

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


# ═══════════════════════════════════════════════════════════
#  STAGE 2 ENDPOINTS (Highway + Service Roads)
# ═══════════════════════════════════════════════════════════

@router.post("/simulation/stage2/start", response_model=MessageResponse)
async def start_highway_simulation(body: SimulationStartRequest = SimulationStartRequest()):
    """Start a new Stage 2 highway simulation."""
    global highway_engine

    config = HwySimulationConfig()
    if body.config:
        if body.config.spawn_rate is not None:
            config.highway_spawn_rate = body.config.spawn_rate
            config.service_spawn_rate = body.config.spawn_rate * 0.5
        if body.config.speed_multiplier is not None:
            config.speed_multiplier = body.config.speed_multiplier
        if body.config.ai_mode is not None:
            config.ai_mode = body.config.ai_mode

    highway_engine = HighwaySimulationEngine(config=config)
    highway_engine.ai_controller = HighwayRuleBasedController()
    highway_engine.create_highway_crossings()
    highway_engine.is_running = True

    return MessageResponse(
        message=f"Stage 2 Highway simulation started",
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

    updates = {}
    if body.spawn_rate is not None:
        updates["highway_spawn_rate"] = body.spawn_rate
        updates["service_spawn_rate"] = body.spawn_rate * 0.5
    if body.speed_multiplier is not None:
        updates["speed_multiplier"] = body.speed_multiplier

    highway_engine.update_config(**updates)
    return MessageResponse(message="Highway configuration updated", status="ok")


@router.get("/simulation/stage2/state")
async def get_highway_state():
    """Get full current Stage 2 state."""
    global highway_engine
    if highway_engine is None:
        return {"message": "No highway simulation running", "status": "error"}

    return highway_engine.get_state()
