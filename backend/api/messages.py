"""
Messages the browser can send over the WebSocket.
"""

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

from simulation.engine import AiMode, Traffic


class Settings(BaseModel):
    """Simulation settings. Anything left out keeps its current value."""

    model_config = ConfigDict(extra="forbid")

    ai_mode: AiMode = "adaptive"
    traffic: Traffic = "balanced"
    spawn_rate: float = Field(0.12, ge=0, le=0.5)
    speed_multiplier: float = Field(1.0, ge=0.25, le=20)
    ambulance_interval: Optional[float] = Field(None, ge=20, le=600)
    seed: Optional[int] = None


class Command(BaseModel):
    """
    start:     begin a new run, using `settings`
    pause, resume
    stop:      end the run and clear the road
    configure: change `settings` without restarting
    ambulance: send an ambulance
    """

    action: Literal["start", "pause", "resume", "stop", "configure", "ambulance"]
    settings: Settings = Field(default_factory=Settings)

    def changes(self) -> dict:
        """Only the settings that were actually sent."""
        return self.settings.model_dump(exclude_unset=True)
