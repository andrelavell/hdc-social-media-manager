import io
import os
from typing import Any, Dict, Optional

import requests

GRAPH_VERSION = os.getenv("FB_GRAPH_VERSION", "v19.0")
GRAPH_BASE = f"https://graph.facebook.com/{GRAPH_VERSION}"


class FacebookClient:
    def __init__(self, page_id: str, access_token: str):
        self.page_id = page_id
        self.access_token = access_token

    def _get(self, path: str, params: Optional[Dict[str, Any]] = None):
        params = params or {}
        params["access_token"] = self.access_token
        r = requests.get(f"{GRAPH_BASE}{path}", params=params, timeout=30)
        r.raise_for_status()
        return r.json()

    def _post(self, path: str, data: Optional[Dict[str, Any]] = None, files: Optional[Dict[str, Any]] = None):
        data = data or {}
        data["access_token"] = self.access_token
        r = requests.post(f"{GRAPH_BASE}{path}", data=data, files=files, timeout=60)
        r.raise_for_status()
        return r.json()

    def get_recent_posts(self, limit: int = 5):
        fields = "message,permalink_url,created_time,id"
        return self._get(f"/{self.page_id}/posts", params={"limit": limit, "fields": fields})

    def get_permalink(self, object_id: str) -> Optional[str]:
        try:
            data = self._get(f"/{object_id}", params={"fields": "permalink_url"})
            return data.get("permalink_url")
        except Exception:
            return None

    def post_text(self, message: str) -> Dict[str, Any]:
        res = self._post(f"/{self.page_id}/feed", data={"message": message})
        post_id = res.get("id")
        permalink = self.get_permalink(post_id) if post_id else None
        return {"id": post_id, "permalink_url": permalink}

    def post_photo(self, message: str, image_bytes: bytes, filename: str = "image.jpg") -> Dict[str, Any]:
        files = {"source": (filename, io.BytesIO(image_bytes), "image/jpeg")}
        res = self._post(f"/{self.page_id}/photos", data={"caption": message}, files=files)
        # Photos API returns {"id": photo_id, ...}. Try to resolve permalink
        obj_id = res.get("post_id") or res.get("id")
        permalink = self.get_permalink(obj_id) if obj_id else None
        return {"id": obj_id, "permalink_url": permalink}
