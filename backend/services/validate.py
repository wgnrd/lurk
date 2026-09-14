import re

_CHANNEL_RE = re.compile(r"^[a-zA-Z0-9_]{1,25}$")


def is_valid_channel(channel: str) -> bool:
    return bool(_CHANNEL_RE.match(channel))
