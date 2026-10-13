"""Helpers for querying Twitch's public (unauthenticated) GQL API."""

import time

import httpx

GQL_URL = "https://gql.twitch.tv/gql"
CLIENT_ID = "kimne78kx3ncx6brgo4mv6wki5h1ko"  # Twitch's own web client ID

STREAM_METADATA_QUERY = """
query StreamMetadata($channelLogin: String!) {
    user(login: $channelLogin) {
        stream {
            title
            viewersCount
            game { name }
            previewImageURL(width: 440, height: 248)
            createdAt
        }
        profileImageURL(width: 70)
        displayName
        description
        offlineImageURL
        followers { totalCount }
        lastBroadcast { title startedAt game { name } }
    }
}
"""

_CACHE_TTL_SECONDS = 30
_cache: dict[str, tuple[float, dict]] = {}


async def get_stream_metadata(channel: str) -> dict:
    """Fetch stream metadata for `channel`, cached for 30s per channel."""
    now = time.monotonic()
    cached = _cache.get(channel)
    if cached and now - cached[0] < _CACHE_TTL_SECONDS:
        return cached[1]

    payload = [
        {
            "operationName": "StreamMetadata",
            "variables": {"channelLogin": channel},
            "query": STREAM_METADATA_QUERY,
        }
    ]
    headers = {
        "Client-ID": CLIENT_ID,
        "Content-Type": "application/json",
    }

    async with httpx.AsyncClient(timeout=10) as client:
        response = await client.post(GQL_URL, json=payload, headers=headers)
        response.raise_for_status()
        data = response.json()

    user = data[0].get("data", {}).get("user")
    if user is None:
        result = {
            "is_live": False,
            "title": None,
            "game": None,
            "viewers": None,
            "thumbnail_url": None,
            "avatar_url": None,
            "started_at": None,
            "channel_not_found": True,
            "display_name": None,
            "description": None,
            "offline_image_url": None,
            "followers": None,
            "last_broadcast": None,
        }
    else:
        stream = user.get("stream")
        last = user.get("lastBroadcast") or {}
        result = {
            "is_live": stream is not None,
            "title": stream.get("title") if stream else None,
            "game": stream.get("game", {}).get("name") if stream and stream.get("game") else None,
            "viewers": stream.get("viewersCount") if stream else None,
            "thumbnail_url": stream.get("previewImageURL") if stream else user.get("profileImageURL"),
            "avatar_url": user.get("profileImageURL"),
            "started_at": stream.get("createdAt") if stream else None,
            "channel_not_found": False,
            "display_name": user.get("displayName"),
            "description": user.get("description") or None,
            "offline_image_url": user.get("offlineImageURL") or None,
            "followers": (user.get("followers") or {}).get("totalCount"),
            # startedAt is null for channels that never streamed
            "last_broadcast": {
                "title": last.get("title"),
                "game": (last.get("game") or {}).get("name"),
                "started_at": last.get("startedAt"),
            }
            if last.get("startedAt")
            else None,
        }

    _cache[channel] = (now, result)
    return result
