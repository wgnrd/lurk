import httpx
import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services import twitch_gql

client = TestClient(app)

LIVE_USER = {
    "stream": {
        "title": "Speedrun",
        "viewersCount": 120,
        "game": {"name": "Zelda"},
        "previewImageURL": "https://example.test/preview.jpg",
        "createdAt": "2026-12-17T08:00:00Z",
    },
    "profileImageURL": "https://example.test/avatar.png",
    "displayName": "SomeChannel",
    "description": "",
    "offlineImageURL": None,
    "followers": {"totalCount": 42},
    "lastBroadcast": {"title": "Speedrun", "startedAt": "2026-12-17T08:00:00Z", "game": {"name": "Zelda"}},
}


@pytest.fixture
def twitch(monkeypatch):
    """Answers Twitch GQL calls with `twitch.answer`; counts them in `twitch.calls`."""

    class Twitch:
        answer = httpx.Response(200, json=[{"data": {"user": LIVE_USER}}])
        calls = 0

    def handler(request):
        Twitch.calls += 1
        return Twitch.answer

    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        twitch_gql.httpx, "AsyncClient", lambda **kw: real_client(transport=httpx.MockTransport(handler), **kw)
    )
    monkeypatch.setattr(twitch_gql, "_cache", {})
    return Twitch


def test_maps_a_live_channel(twitch):
    res = client.get("/meta/somechannel")
    assert res.status_code == 200
    assert res.json() == {
        "is_live": True,
        "title": "Speedrun",
        "game": "Zelda",
        "viewers": 120,
        "thumbnail_url": "https://example.test/preview.jpg",
        "avatar_url": "https://example.test/avatar.png",
        "started_at": "2026-12-17T08:00:00Z",
        "channel_not_found": False,
        "display_name": "SomeChannel",
        "description": None,
        "offline_image_url": None,
        "followers": 42,
        "last_broadcast": {"title": "Speedrun", "game": "Zelda", "started_at": "2026-12-17T08:00:00Z"},
    }


def test_offline_channel_uses_the_avatar_as_thumbnail(twitch):
    twitch.answer = httpx.Response(200, json=[{"data": {"user": {**LIVE_USER, "stream": None, "lastBroadcast": None}}}])
    meta = client.get("/meta/somechannel").json()
    assert meta["is_live"] is False
    assert meta["title"] is None and meta["viewers"] is None
    assert meta["thumbnail_url"] == LIVE_USER["profileImageURL"]
    assert meta["last_broadcast"] is None


def test_unknown_channel(twitch):
    twitch.answer = httpx.Response(200, json=[{"data": {"user": None}}])
    meta = client.get("/meta/nobody").json()
    assert meta["channel_not_found"] is True
    assert meta["is_live"] is False


def test_caches_for_30_seconds(twitch, monkeypatch):
    now = [1000.0]
    monkeypatch.setattr(twitch_gql.time, "monotonic", lambda: now[0])
    client.get("/meta/somechannel")
    now[0] += 29
    client.get("/meta/somechannel")
    assert twitch.calls == 1
    now[0] += 2
    client.get("/meta/somechannel")
    assert twitch.calls == 2


def test_rejects_an_invalid_name_without_calling_twitch(twitch):
    assert client.get("/meta/not-a-channel!").status_code == 400
    assert twitch.calls == 0


def test_a_twitch_error_is_a_server_error(twitch):
    twitch.answer = httpx.Response(503)
    res = TestClient(app, raise_server_exceptions=False).get("/meta/somechannel")
    assert res.status_code == 500
