import hashlib
import os
import random
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, Optional

from dateutil import tz
from dotenv import load_dotenv

from .config import load_config, load_posts, save_posts
from .facebook import FacebookClient
from .content import generate_post
from .image_gen import generate_image


def _now_in_tz(tzname: str) -> datetime:
    return datetime.now(tz.gettz(tzname))


def _parsed_today_time(now: datetime, hhmm: str) -> datetime:
    hour, minute = map(int, hhmm.split(":"))
    return now.replace(hour=hour, minute=minute, second=0, microsecond=0)


def _is_within_window(now: datetime, target: datetime, window_minutes: int) -> bool:
    delta = abs((now - target).total_seconds()) / 60
    return delta <= window_minutes


def _already_posted_today(posts: list[Dict], now: datetime) -> bool:
    if not posts:
        return False
    last = posts[-1]
    ts = last.get("timestamp")
    if not ts:
        return False
    last_dt = datetime.fromisoformat(ts)
    return last_dt.date() == now.date()


def _too_similar_recent(posts: list[Dict], message: str, check_last: int = 20) -> bool:
    recent = posts[-check_last:]
    target = hashlib.md5(message.strip().lower().encode("utf-8")).hexdigest()
    for p in recent:
        m = p.get("message") or ""
        if hashlib.md5(m.strip().lower().encode("utf-8")).hexdigest() == target:
            return True
    return False


def post_once(force: bool = False) -> Optional[Dict]:
    cfg = load_config()
    load_dotenv(override=False)

    fb_page_id = os.getenv("FB_PAGE_ID")
    fb_token = os.getenv("FB_PAGE_ACCESS_TOKEN")
    if not fb_page_id or not fb_token:
        print("FB credentials missing. Set FB_PAGE_ID and FB_PAGE_ACCESS_TOKEN.")
        return None

    now = _now_in_tz(cfg.timezone)
    target = _parsed_today_time(now, cfg.post_time)

    posts = load_posts()

    if not force:
        if _already_posted_today(posts, now):
            print("Already posted today. Skipping.")
            return None
        if not _is_within_window(now, target, cfg.post_window_minutes):
            print("Outside posting window. Skipping.")
            return None

    include_image = random.random() < (cfg.post_with_image_percent / 100.0)
    include_cta = random.random() < cfg.cta_ratio

    generated = generate_post(include_cta=include_cta)
    message = generated["message"].strip()
    if _too_similar_recent(posts, message):
        print("Generated message too similar to recent posts. Skipping.")
        return None

    fb = FacebookClient(fb_page_id, fb_token)

    result = None
    if include_image:
        img_prompt = generated.get("image_prompt")
        img_bytes = generate_image(img_prompt) if img_prompt else None
        if img_bytes:
            result = fb.post_photo(message, img_bytes, filename="post.jpg")
        else:
            result = fb.post_text(message)
    else:
        result = fb.post_text(message)

    if result and result.get("id"):
        posts.append(
            {
                "timestamp": now.isoformat(),
                "id": result.get("id"),
                "permalink_url": result.get("permalink_url"),
                "message": message,
                "with_image": include_image,
                "with_cta": include_cta,
            }
        )
        save_posts(posts)
        print("Posted:", result.get("permalink_url") or result.get("id"))
        return result

    return None


if __name__ == "__main__":
    # Allow local override via environment variable
    force_env = os.getenv("FORCE_POST", "").lower() in ("1", "true", "yes", "y", "on")
    post_once(force=force_env)
