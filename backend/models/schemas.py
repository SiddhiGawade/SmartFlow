"""
Pydantic schemas for API request/response models.
"""

from pydantic import BaseModel, Field
from typing import Dict, Optional, Any


class SimulationConfigRequest(BaseModel):
    """Request body to update simulation configuration."""

    spawn_rate: Optional[float] = Field(None, ge=0.0, le=1.0, description="Vehicle spawn probability per lane per tick")
    speed_multiplier: Optional[float] = Field(None, ge=0.1, le=10.0, description="Simulation speed multiplier")
    ai_mode: Optional[str] = Field(None, description="AI mode: 'fixed', 'rule_based', 'optimizer'")
    lane_length: Optional[float] = Field(None, ge=50, le=500, description="Lane length in metres")


class SimulationStartRequest(BaseModel):
    """Request body to start a new simulation."""

    config: Optional[SimulationConfigRequest] = None


class SimulationStatsResponse(BaseModel):
    """Response with simulation statistics."""

    tick: int
    total_spawned: int
    total_passed: int
    avg_wait_time: float
    active_vehicles: int


class SimulationStateResponse(BaseModel):
    """Full simulation state snapshot (sent via WebSocket)."""

    tick: int
    intersections: Dict[str, Any]
    vehicles: Dict[str, Any]
    stats: Dict[str, Any]


class MessageResponse(BaseModel):
    """Generic message response."""

    message: str
    status: str = "ok"
