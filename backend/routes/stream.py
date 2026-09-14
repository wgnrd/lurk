from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from backend.services import streamlink
from backend.services.validate import is_valid_channel, is_valid_quality

router = APIRouter()


@router.get("/qualities/{channel}")
async def get_qualities(channel: str):
    if not is_valid_channel(channel):
        raise HTTPException(status_code=400, detail="Invalid channel name")
    return {"qualities": await streamlink.list_qualities(channel)}


@router.get("/stream/{channel}")
async def get_stream(channel: str, quality: str = "best"):
    if not is_valid_channel(channel):
        raise HTTPException(status_code=400, detail="Invalid channel name")
    if not is_valid_quality(quality):
        raise HTTPException(status_code=400, detail="Invalid quality")

    generator = streamlink.stream_channel(channel, quality)
    try:
        first_chunk = await generator.__anext__()
    except StopAsyncIteration:
        raise HTTPException(status_code=502, detail="Stream unavailable")

    async def full_stream():
        yield first_chunk
        async for chunk in generator:
            yield chunk

    return StreamingResponse(full_stream(), media_type="video/mp4")
