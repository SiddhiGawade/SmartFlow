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
def test_rejects_unknown_ai_mode(client, prefix, ws_path):
    res = client.post(f"{prefix}/start", json={"config": {"ai_mode": "optimizer"}})
    assert res.status_code == 422


@pytest.mark.parametrize("prefix,ws_path", STAGES)
def test_ai_mode_can_be_chosen_and_changed(client, prefix, ws_path):
    client.post(f"{prefix}/start", json={"config": {"ai_mode": "fixed"}})
    assert client.get(f"{prefix}/state").json()["ai_mode"] == "fixed"
    client.post(f"{prefix}/config", json={"ai_mode": "adaptive"})
    assert client.get(f"{prefix}/state").json()["ai_mode"] == "adaptive"


@pytest.mark.parametrize("speed", [1, 10])
@pytest.mark.parametrize("prefix,ws_path", STAGES)
def test_websocket_streams_at_the_chosen_speed(client, prefix, ws_path, speed):
    client.post(f"{prefix}/start", json={"config": {"speed_multiplier": speed}})
    with client.websocket_connect(ws_path) as ws:
        frames = [ws.receive_json() for _ in range(5)]
    assert [f["tick"] for f in frames] == [speed * n for n in range(1, 6)]


@pytest.mark.parametrize("prefix,ws_path", STAGES)
def test_websocket_controls(client, prefix, ws_path):
    client.post(f"{prefix}/start")
    with client.websocket_connect(ws_path) as ws:
        ws.receive_json()
        ws.send_text("not json")
        ws.send_json({"action": "spawn_rate", "value": 99})
        ws.send_json({"action": "ai_mode", "value": "fixed"})
        modes = [ws.receive_json()["ai_mode"] for _ in range(5)]
    assert modes[-1] == "fixed"
