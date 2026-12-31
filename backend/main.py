"""
SmartFlow Backend — FastAPI Entry Point
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.origins import ALLOWED_ORIGINS
from api.routes import router

app = FastAPI(
    title="SmartFlow API",
    description="Smart Traffic Management Optimizer — Stage 1 + Stage 2",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=ALLOWED_ORIGINS,
    allow_methods=["GET"],
)

app.include_router(router)


@app.get("/")
async def root():
    """Identify the service. The website itself is the React app in frontend/."""
    return {"service": "SmartFlow API", "docs": "/docs", "health": "/health"}


@app.get("/health")
async def health():
    """Liveness check used by the hosting platform."""
    return {"status": "ok"}
