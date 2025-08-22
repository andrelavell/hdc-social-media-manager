import os
import random
from typing import Dict, Optional

from openai import OpenAI

BRAND_NAME = os.getenv("BRAND_NAME", "HearDirectClub")
BRAND_URL = os.getenv("BRAND_URL", "https://heardirectclub.com")
PRODUCT_URL = os.getenv("PRODUCT_URL", "https://heardirectclub.com/products/nova")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-5")

_client = None

def _client_once():
    global _client
    if _client is None:
        _client = OpenAI(project=os.getenv("OPENAI_PROJECT"))
    return _client


def generate_post(include_cta: bool, theme: Optional[str] = None) -> Dict[str, str]:
    client = _client_once()
    theme = theme or random.choice([
        "quick hearing tip",
        "myth vs fact",
        "relatable story",
        "conversation hack",
        "small hearing test",
        "social proof insight",
        "hearing protection reminder",
    ])

    system = (
        f"You are a social media copywriter for {BRAND_NAME}, a fun but professional hearing aid company. "
        "Write engaging, unique, share‑worthy Facebook posts in a conversational tone that deliver clear value first. "
        "Avoid sounding like an ad unless a CTA is included. Keep it human, empathetic, and practical. "
        "Vary length and include a question or prompt for comments when natural. Do not use hashtags excessively."
    )

    cta_line = (
        f"If it makes sense, end with a soft one‑liner CTA to explore our NOVA hearing aid: {PRODUCT_URL} "
        "— but only if it feels natural for the theme."
        if include_cta
        else "Do not include any product link or CTA."
    )

    prompt = (
        f"Theme: {theme}. Audience: adults exploring hearing health, caregivers, and tech‑curious folks.\n"
        f"Brand site: {BRAND_URL}. {cta_line}\n"
        "Constraints: \n"
        "- Keep it authentic and helpful.\n"
        "- Prefer short paragraphs and line breaks for readability.\n"
        "- Never mention being an AI.\n"
        "- Avoid medical claims; stick to practical tips and everyday scenarios.\n"
    )

    resp = client.chat.completions.create(
        model=OPENAI_MODEL,
        messages=[
            {"role": "system", "content": system},
            {"role": "user", "content": prompt},
        ],
        temperature=0.9,
        max_tokens=280,
    )

    text = resp.choices[0].message.content.strip()

    # Generate an image prompt aligned with the post body
    img_prompt = client.chat.completions.create(
        model=OPENAI_MODEL,
        messages=[
            {"role": "system", "content": "You write concise, safe, descriptive prompts for a photorealistic image generator. 1-2 sentences max."},
            {"role": "user", "content": f"Write an image prompt to accompany this Facebook post from a hearing‑aid brand, no text overlay, friendly, inclusive: {text}"},
        ],
        temperature=0.7,
        max_tokens=120,
    ).choices[0].message.content.strip()

    return {"message": text, "image_prompt": img_prompt}
