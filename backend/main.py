"""
SmartFlow Backend — FastAPI Entry Point
"""

from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from api.routes import router as api_router
from api.websocket import router as ws_router

app = FastAPI(
    title="SmartFlow API",
    description="Smart Traffic Management Optimizer — Stage 1 + Stage 2",
    version="0.2.0",
)

# CORS — allow frontend dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(api_router, prefix="/api")
app.include_router(ws_router)

# Serve static files (test frontend)
STATIC_DIR = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


@app.get("/")
async def root():
    """Serve the premium landing page."""
    return FileResponse(str(STATIC_DIR / "landing.html"))


@app.get("/stage1")
async def stage1():
    """Serve the Stage 1 frontend."""
    return FileResponse(str(STATIC_DIR / "index.html"))


@app.get("/stage2")
async def stage2():
    """Serve the Stage 2 highway frontend."""
    return FileResponse(str(STATIC_DIR / "stage2.html"))
