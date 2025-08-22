import json
import os
from dataclasses import asdict
from pathlib import Path
from typing import Any, Dict

from pydantic import BaseModel, Field, ValidationError
from dateutil import tz

PROJECT_ROOT = Path(__file__).resolve().parents[1]
CONFIG_PATH = PROJECT_ROOT / "config.json"
DATA_DIR = PROJECT_ROOT / "data"
POSTS_PATH = DATA_DIR / "posts.json"


class AppConfig(BaseModel):
    timezone: str = Field(default=os.getenv("TIMEZONE", "America/Los_Angeles"))
    post_time: str = Field(default=os.getenv("POST_TIME", "09:00"))  # HH:MM 24h
    post_window_minutes: int = Field(default=int(os.getenv("POST_WINDOW_MINUTES", "20")))
    post_with_image_percent: int = Field(default=int(os.getenv("POST_WITH_IMAGE_PERCENT", "50")))  # 0-100
    cta_ratio: float = Field(default=float(os.getenv("CTA_RATIO", "0.33")))  # ~1/3 posts include CTA

    brand_name: str = Field(default=os.getenv("BRAND_NAME", "HearDirectClub"))
    brand_url: str = Field(default=os.getenv("BRAND_URL", "https://heardirectclub.com"))
    product_url: str = Field(default=os.getenv("PRODUCT_URL", "https://heardirectclub.com/products/nova"))

    def tzinfo(self):
        return tz.gettz(self.timezone)


def ensure_dirs():
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def load_config() -> AppConfig:
    ensure_dirs()
    if CONFIG_PATH.exists():
        try:
            data = json.loads(CONFIG_PATH.read_text())
            return AppConfig(**data)
        except (json.JSONDecodeError, ValidationError):
            pass
    cfg = AppConfig()
    save_config(cfg)
    return cfg


def save_config(cfg: AppConfig) -> None:
    ensure_dirs()
    CONFIG_PATH.write_text(json.dumps(cfg.model_dump(), indent=2))


def load_posts() -> list[Dict[str, Any]]:
    ensure_dirs()
    if POSTS_PATH.exists():
        try:
            return json.loads(POSTS_PATH.read_text())
        except json.JSONDecodeError:
            return []
    return []


def save_posts(posts: list[Dict[str, Any]]) -> None:
    ensure_dirs()
    POSTS_PATH.write_text(json.dumps(posts, indent=2))
