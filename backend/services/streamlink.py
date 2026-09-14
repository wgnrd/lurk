"""Runs streamlink piped through ffmpeg to remux to fragmented MP4.

Twitch serves HLS as independently-muxed TS segments; concatenating their raw
bytes (as streamlink's --stdout does) produces small timestamp/continuity
discontinuities at segment boundaries that browsers' MSE/TS demuxers reject
outright as decode errors. Remuxing through ffmpeg (stream copy, no
re-encode) normalizes timestamps into a clean, continuously-appendable
fragmented MP4 that plays natively in <video>.
"""

import asyncio
import json
import os
import sys
from typing import AsyncIterator

_READ_CHUNK_SIZE = 64 * 1024

# Resolve streamlink from the same environment this interpreter runs in,
# rather than a bare "streamlink" that PATH could resolve to an unrelated,
# possibly much older, system install.
_STREAMLINK_BIN = os.path.join(os.path.dirname(sys.executable), "streamlink")


async def list_qualities(channel: str) -> list[str]:
    """Return the quality names streamlink reports as available for `channel`,
    in the order streamlink lists them (worst to best, per its own convention).
    """
    proc = await asyncio.create_subprocess_exec(
        _STREAMLINK_BIN,
        "--json",
        f"https://twitch.tv/{channel}",
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.DEVNULL,
    )
    stdout, _ = await proc.communicate()
    try:
        data = json.loads(stdout)
    except json.JSONDecodeError:
        return []

    return list(data.get("streams", {}))


async def stream_channel(channel: str, quality: str = "best") -> AsyncIterator[bytes]:
    """Yield fragmented MP4 bytes for `channel` at `quality`.

    Kills both subprocesses when the consumer stops iterating (client
    disconnect) or when either process exits on its own.
    """
    read_fd, write_fd = os.pipe()
    try:
        streamlink_proc = await asyncio.create_subprocess_exec(
            _STREAMLINK_BIN,
            "--stdout",
            f"https://twitch.tv/{channel}",
            quality,
            stdout=write_fd,
            stderr=asyncio.subprocess.DEVNULL,
        )
    finally:
        os.close(write_fd)

    try:
        ffmpeg_proc = await asyncio.create_subprocess_exec(
            "ffmpeg",
            "-loglevel",
            "error",
            "-i",
            "pipe:0",
            "-c",
            "copy",
            "-f",
            "mp4",
            "-movflags",
            "frag_keyframe+empty_moov+default_base_moof",
            "-bsf:a",
            "aac_adtstoasc",
            "pipe:1",
            stdin=read_fd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
        )
    finally:
        os.close(read_fd)

    try:
        assert ffmpeg_proc.stdout is not None
        while True:
            chunk = await ffmpeg_proc.stdout.read(_READ_CHUNK_SIZE)
            if not chunk:
                break
            yield chunk
    finally:
        for proc in (ffmpeg_proc, streamlink_proc):
            if proc.returncode is None:
                proc.kill()
        for proc in (ffmpeg_proc, streamlink_proc):
            await proc.wait()
