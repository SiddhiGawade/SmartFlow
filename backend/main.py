"""
SmartFlow Backend — FastAPI Entry Point
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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


@app.get("/")
async def root():
    """Identify the service. The website itself is the React app in frontend/."""
    return {"service": "SmartFlow API", "docs": "/docs", "health": "/health"}


@app.get("/health")
async def health():
    """Liveness check used by the hosting platform."""
    return {"status": "ok"}
