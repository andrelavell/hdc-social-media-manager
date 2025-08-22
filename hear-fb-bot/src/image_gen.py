import base64
import os
from typing import Optional

from openai import OpenAI

OPENAI_IMAGE_MODEL = os.getenv("OPENAI_IMAGE_MODEL", "gpt-image-1")

_client = None

def _client_once():
    global _client
    if _client is None:
        _client = OpenAI(project=os.getenv("OPENAI_PROJECT"))
    return _client


def generate_image(prompt: str, size: str = "1024x1024") -> Optional[bytes]:
    client = _client_once()
    res = client.images.generate(
        model=OPENAI_IMAGE_MODEL,
        prompt=prompt,
        size=size,
        quality="standard",
    )
    if not res.data:
        return None
    b64 = res.data[0].b64_json
    return base64.b64decode(b64)
