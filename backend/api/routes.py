"""
API routes. Each WebSocket connection gets its own private simulation.
"""

from fastapi import APIRouter, WebSocket

from api.session import Session
from simulation.comparison import Comparison
from simulation.stage1 import Stage1Engine
from simulation.stage2 import Stage2Engine

router = APIRouter()


@router.websocket("/ws/stage1")
async def stage1(websocket: WebSocket):
    """Single 4-way intersection. Also used for the Problem and Ambulance pages."""
    await Session(websocket, Stage1Engine).run()


@router.websocket("/ws/stage2")
async def stage2(websocket: WebSocket):
    """Highway with service roads."""
    await Session(websocket, Stage2Engine).run()


@router.websocket("/ws/compare")
async def compare(websocket: WebSocket):
    """Fixed timer against adaptive signals on identical traffic."""
    await Session(websocket, Comparison).run()
