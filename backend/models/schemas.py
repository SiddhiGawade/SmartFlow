"""
Pydantic schemas for API request/response models.
"""

from pydantic import BaseModel, Field
from typing import Literal, Optional


class SimulationConfigRequest(BaseModel):
    """Request body to update simulation configuration."""

    spawn_rate: Optional[float] = Field(None, ge=0.0, le=1.0, description="Average vehicles per second in each lane")
    speed_multiplier: Optional[float] = Field(None, ge=0.1, le=10.0, description="Simulation speed multiplier")
    ai_mode: Optional[Literal["adaptive", "fixed"]] = Field(None, description="How signals are controlled")
    lane_length: Optional[float] = Field(None, ge=50, le=500, description="Lane length in metres")


class SimulationStartRequest(BaseModel):
    """Request body to start a new simulation."""

    config: Optional[SimulationConfigRequest] = None


class MessageResponse(BaseModel):
    """Generic message response."""

    message: str
    status: str = "ok"
