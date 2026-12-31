"""Smoke tests: the API starts and both simulations can be controlled."""

import pytest
from fastapi.testclient import TestClient

from main import app

STAGES = [
    ("/api/simulation", "/ws/simulation"),
    ("/api/simulation/stage2", "/ws/simulation/stage2"),
]


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c
        for prefix, _ in STAGES:
            c.post(f"{prefix}/stop")


def test_health(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_root(client):
    assert client.get("/").status_code == 200


@pytest.mark.parametrize("prefix,ws_path", STAGES)
def test_control_flow(client, prefix, ws_path):
    assert client.get(f"{prefix}/state").json()["status"] == "error"
    assert client.post(f"{prefix}/start").json()["status"] == "running"
    assert client.post(f"{prefix}/pause").json()["status"] == "paused"
    assert client.post(f"{prefix}/pause").json()["status"] == "running"
    assert client.post(f"{prefix}/config", json={"spawn_rate": 0.1}).json()["status"] == "ok"
    assert client.post(f"{prefix}/stop").json()["status"] == "stopped"


@pytest.mark.parametrize("prefix,ws_path", STAGES)
def test_rejects_invalid_spawn_rate(client, prefix, ws_path):
    client.post(f"{prefix}/start")
    assert client.post(f"{prefix}/config", json={"spawn_rate": 5}).status_code == 422


@pytest.mark.parametrize("prefix,ws_path", STAGES)
def test_websocket_streams_ticks(client, prefix, ws_path):
    client.post(f"{prefix}/start", json={"config": {"speed_multiplier": 10}})
    with client.websocket_connect(ws_path) as ws:
        frames = [ws.receive_json() for _ in range(5)]
    assert [f["tick"] for f in frames] == [1, 2, 3, 4, 5]
