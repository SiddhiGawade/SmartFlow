"""The server: private simulations over WebSocket."""

import time

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from api import session
from main import app

# These tests measure real time, so they must not compete with each other for the CPU
pytestmark = pytest.mark.xdist_group("api")

PATHS = ["/ws/stage1", "/ws/stage2", "/ws/compare"]


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def connect(client, path="/ws/stage1"):
    return client.websocket_connect(path)


def next_state(ws, until=lambda s: True):
    """The next state message that satisfies `until`."""
    for _ in range(100):
        message = ws.receive_json()
        if message["type"] == "state" and until(message):
            return message
    raise AssertionError("expected state never arrived")


def send(ws, action, **settings):
    ws.send_json({"action": action, "settings": settings})


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


@pytest.mark.parametrize("path", PATHS)
def test_control_flow(client, path):
    with connect(client, path) as ws:
        assert ws.receive_json()["type"] == "layout"
        first = next_state(ws)
        assert (first["status"], first["time"]) == ("stopped", 0)

        send(ws, "start")
        next_state(ws, lambda s: s["status"] == "running" and s["time"] > 0.3)

        send(ws, "pause")
        paused = next_state(ws, lambda s: s["status"] == "paused")
        time.sleep(0.4)
        send(ws, "resume")
        resumed = next_state(ws, lambda s: s["status"] == "running")
        assert resumed["time"] - paused["time"] < 0.35, "time passed while paused"

        send(ws, "stop")
        assert next_state(ws, lambda s: s["status"] == "stopped")["time"] == 0


def test_visitors_have_separate_simulations(client):
    """B7 and B8: viewers shared one simulation and sped it up."""
    with connect(client) as one, connect(client) as two:
        send(one, "start", seed=1)
        send(two, "start", seed=1)
        started = time.monotonic()
        next_state(one, lambda s: s["time"] >= 1.5)
        next_state(two, lambda s: s["time"] >= 1.5)
        assert time.monotonic() - started > 1.2

        send(one, "stop")
        next_state(one, lambda s: s["status"] == "stopped")
        later = next_state(two, lambda s: s["time"] >= 2)
        assert later["status"] == "running"


@pytest.mark.parametrize("speed", [1, 5])
def test_simulation_keeps_real_time(client, speed):
    with connect(client) as ws:
        send(ws, "start", speed_multiplier=speed)
        begin = next_state(ws, lambda s: s["time"] > 0)
        started = time.monotonic()
        end = next_state(ws, lambda s: s["time"] >= begin["time"] + 2 * speed)
        rate = (end["time"] - begin["time"]) / (time.monotonic() - started)
        assert rate == pytest.approx(speed, rel=0.15)


def test_settings_can_change_while_running(client):
    with connect(client) as ws:
        send(ws, "start", ai_mode="fixed")
        assert next_state(ws, lambda s: s["time"] > 0)["ai_mode"] == "fixed"
        send(ws, "configure", ai_mode="adaptive", speed_multiplier=20)
        changed = next_state(ws, lambda s: s["ai_mode"] == "adaptive")
        assert changed["time"] > 0
        assert changed["speed_multiplier"] == 5  # limited for full simulations


def test_ambulance_command(client):
    with connect(client) as ws:
        send(ws, "start")
        send(ws, "ambulance")
        state = next_state(ws, lambda s: s["intersections"]["main"]["emergency"])
        assert state["intersections"]["main"]["emergency"] in ("north", "south", "east", "west")


@pytest.mark.parametrize("text", [
    "not json", "[]", '{"action": "explode"}',
    '{"action": "start", "settings": {"spawn_rate": 99}}',
    '{"action": "start", "settings": {"ai_mode": "optimizer"}}',
    '{"action": "start", "settings": {"nonsense": 1}}',
])
def test_bad_messages_are_reported_and_harmless(client, text):
    with connect(client) as ws:
        ws.receive_json()
        next_state(ws)
        ws.send_text(text)
        assert ws.receive_json()["type"] == "error"
        send(ws, "start")
        assert next_state(ws, lambda s: s["status"] == "running")


def test_server_limits_simultaneous_simulations(client, monkeypatch):
    monkeypatch.setattr(session, "MAX_SESSIONS", 1)
    with connect(client) as first:
        next_state(first)
        with connect(client) as second:
            assert "busy" in second.receive_json()["message"]
            with pytest.raises(WebSocketDisconnect):
                second.receive_json()


def test_sessions_are_cleaned_up_after_disconnecting(client):
    for _ in range(3):
        with connect(client) as ws:
            send(ws, "start")
            next_state(ws, lambda s: s["status"] == "running")
    deadline = time.monotonic() + 3
    while session.Session.active and time.monotonic() < deadline:
        time.sleep(0.05)
    assert session.Session.active == 0


def test_idle_connections_are_closed(client, monkeypatch):
    monkeypatch.setattr(session, "IDLE_LIMIT", 0)
    with connect(client) as ws:
        ws.receive_json()
        next_state(ws)
        with pytest.raises(WebSocketDisconnect):
            ws.receive_json()


def test_comparison_uses_the_same_traffic(client):
    with connect(client, "/ws/compare") as ws:
        send(ws, "start", seed=1, speed_multiplier=20)
        state = next_state(ws, lambda s: s["time"] >= 30)
        fixed, adaptive = state["results"]["fixed"], state["results"]["adaptive"]
        assert fixed["spawned"] == adaptive["spawned"] > 0
