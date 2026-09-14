from fastapi import APIRouter, HTTPException

from backend.services import twitch_gql
from backend.services.validate import is_valid_channel

router = APIRouter()


@router.get("/meta/{channel}")
async def get_meta(channel: str):
    if not is_valid_channel(channel):
        raise HTTPException(status_code=400, detail="Invalid channel name")
    return await twitch_gql.get_stream_metadata(channel)
