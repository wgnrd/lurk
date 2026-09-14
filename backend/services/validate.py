import re

_CHANNEL_RE = re.compile(r"^[a-zA-Z0-9_]{1,25}$")
_QUALITY_RE = re.compile(r"^[a-zA-Z0-9_,]{1,40}$")


def is_valid_channel(channel: str) -> bool:
    return bool(_CHANNEL_RE.match(channel))


def is_valid_quality(quality: str) -> bool:
    return bool(_QUALITY_RE.match(quality))
