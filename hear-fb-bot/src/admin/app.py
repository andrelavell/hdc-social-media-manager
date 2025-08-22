import os
from functools import wraps
from typing import Any, Dict

from flask import Flask, jsonify, redirect, render_template, request, url_for
from dotenv import load_dotenv

from ..config import AppConfig, load_config, load_posts, save_config
from ..run_poster import post_once

app = Flask(__name__)


def require_token(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        token = os.getenv("ADMIN_PANEL_AUTH_TOKEN")
        provided = request.headers.get("X-Admin-Token") or request.args.get("token")
        if token and provided != token:
            return ("Unauthorized", 401)
        return f(*args, **kwargs)

    return wrapper


@app.route("/")
@require_token
def dashboard():
    cfg = load_config()
    posts = list(reversed(load_posts()))
    return render_template("dashboard.html", cfg=cfg, posts=posts[:50])


@app.route("/config", methods=["GET", "POST"])
@require_token
def config_view():
    if request.method == "POST":
        data = request.form or request.json or {}
        cfg = AppConfig(**{
            "timezone": data.get("timezone") or request.form.get("timezone"),
            "post_time": data.get("post_time") or request.form.get("post_time"),
            "post_window_minutes": int(data.get("post_window_minutes") or request.form.get("post_window_minutes")),
            "post_with_image_percent": int(data.get("post_with_image_percent") or request.form.get("post_with_image_percent")),
            "cta_ratio": float(data.get("cta_ratio") or request.form.get("cta_ratio")),
            "brand_name": data.get("brand_name") or request.form.get("brand_name"),
            "brand_url": data.get("brand_url") or request.form.get("brand_url"),
            "product_url": data.get("product_url") or request.form.get("product_url"),
        })
        save_config(cfg)
        return redirect(url_for("dashboard"))
    else:
        cfg = load_config()
        return render_template("config.html", cfg=cfg)


@app.route("/post-now", methods=["POST"])
@require_token
def post_now():
    result = post_once(force=True)
    return jsonify(result or {"status": "no-op"})


if __name__ == "__main__":
    load_dotenv()
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "8080")), debug=True)
