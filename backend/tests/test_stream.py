import os
import stat

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services import streamlink
from backend.services.validate import is_valid_channel

client = TestClient(app)


def script(path, body):
    path.write_text("#!/bin/sh\n" + body)
    path.chmod(path.stat().st_mode | stat.S_IEXEC)
    return str(path)


@pytest.fixture(autouse=True)
def fake_binaries(tmp_path, monkeypatch):
    """A fake streamlink that streams only "livechannel", and an ffmpeg that passes bytes through."""
    fake_streamlink = script(
        tmp_path / "streamlink",
        """
case "$*" in
  "--json https://twitch.tv/livechannel") echo '{"streams": {"160p": {}, "720p60": {}, "best": {}}}' ;;
  --json*) echo '{"error": "No playable streams found"}' ;;
  "--stdout https://twitch.tv/livechannel "*) printf 'video-bytes-%s' "$3" ;;
  *) exit 1 ;;
esac
""",
    )
    script(tmp_path / "ffmpeg", "exec cat\n")
    monkeypatch.setattr(streamlink, "_STREAMLINK_BIN", fake_streamlink)
    monkeypatch.setenv("PATH", f"{tmp_path}{os.pathsep}{os.environ['PATH']}")


def test_streams_a_live_channel_through_ffmpeg():
    res = client.get("/stream/livechannel?quality=720p60")
    assert res.status_code == 200
    assert res.headers["content-type"] == "video/mp4"
    assert res.content == b"video-bytes-720p60"


def test_an_offline_channel_is_unavailable_instead_of_hanging():
    assert client.get("/stream/offlinechannel").status_code == 502


@pytest.mark.parametrize("url", ["/stream/bad-name", "/stream/livechannel?quality=best;rm", "/qualities/bad-name"])
def test_rejects_invalid_input(url):
    assert client.get(url).status_code == 400


def test_lists_qualities():
    assert client.get("/qualities/livechannel").json() == {"qualities": ["160p", "720p60", "best"]}


def test_no_qualities_for_an_offline_channel():
    assert client.get("/qualities/offlinechannel").json() == {"qualities": []}


@pytest.mark.parametrize(
    "name,valid",
    [("some_channel", True), ("A1", True), ("x" * 25, True), ("x" * 26, False), ("", False), ("twitch.tv/x", False)],
)
def test_channel_names(name, valid):
    assert is_valid_channel(name) is valid
