"""Runs streamlink piped through ffmpeg to remux to fragmented MP4.

Twitch serves HLS as independently-muxed TS segments; concatenating their raw
bytes (as streamlink's --stdout does) produces small timestamp/continuity
discontinuities at segment boundaries that browsers' MSE/TS demuxers reject
outright as decode errors. Remuxing through ffmpeg (stream copy, no
re-encode) normalizes timestamps into a clean, continuously-appendable
fragmented MP4 that plays natively in <video>.
"""

import asyncio
import os
from typing import AsyncIterator

_READ_CHUNK_SIZE = 64 * 1024


async def stream_channel(channel: str) -> AsyncIterator[bytes]:
    """Yield fragmented MP4 bytes for `channel`.

    Kills both subprocesses when the consumer stops iterating (client
    disconnect) or when either process exits on its own.
    """
    read_fd, write_fd = os.pipe()
    try:
        streamlink_proc = await asyncio.create_subprocess_exec(
            "streamlink",
            "--stdout",
            f"https://twitch.tv/{channel}",
            "best",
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
