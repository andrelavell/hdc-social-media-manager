# HearDirectClub — Facebook Auto Poster

A scheduled Facebook bot that posts valuable, potentially viral hearing‑aid content daily for HearDirectClub. About 50% of posts include a generated image. An admin panel lets you view history and change schedule/settings.

- Posting cadence: once per day at a configurable time and timezone
- Content style: fun, professional, helpful; conversational and share‑worthy
- CTA frequency: ~1/3 of posts include a soft CTA linking to the product (configurable)
- Image generation: ~50% of posts include an AI‑generated image
- Admin panel: change schedule/settings and “Post now”; view recent posts
- Persistence: `config.json` and `data/posts.json` stored in the repo and committed by CI

## Project layout

- `src/config.py` — loads/saves `config.json`, `data/posts.json`
- `src/facebook.py` — Facebook Graph API client to post text/photo
- `src/content.py` — OpenAI content generation with brand voice and optional CTA
- `src/image_gen.py` — OpenAI image generation for posts
- `src/run_poster.py` — scheduled entry point; decides whether to post and logs history
- `src/admin/app.py` — Flask admin panel (settings, dashboard, post now)
- `src/admin/templates/` — HTML templates
- `config.json` — runtime configuration (created on first run from env defaults)
- `data/posts.json` — append‑only post history
- `.github/workflows/post.yml` — GitHub Actions scheduler (every 10 minutes)

## Requirements

- Python 3.11+
- Facebook Page ID and Page Access Token with `pages_manage_posts`
- OpenAI account and API key

Install deps:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Configuration

Copy `.env.example` to `.env` for local development. GitHub Actions will use repo Secrets/Variables.

Required secrets/vars:

- `FB_PAGE_ID` — your page ID (e.g. 61578615145343)
- `FB_PAGE_ACCESS_TOKEN` — Page access token with `pages_manage_posts`
- `OPENAI_API_KEY` — your OpenAI key
- `OPENAI_PROJECT` — your OpenAI project identifier (optional but recommended)
- Optional overrides (otherwise defaults apply):
  - `OPENAI_MODEL` (default: `gpt-5`)
  - `OPENAI_IMAGE_MODEL` (default: `gpt-image-1`)
  - `TIMEZONE` (default: `America/Los_Angeles`)
  - `POST_TIME` (default: `09:00`)
  - `POST_WINDOW_MINUTES` (default: `20`)
  - `POST_WITH_IMAGE_PERCENT` (default: `50`)
  - `CTA_RATIO` (default: `0.33`)
  - `BRAND_NAME` (default: `HearDirectClub`)
  - `BRAND_URL` (default: `https://heardirectclub.com`)
  - `PRODUCT_URL` (default: `https://heardirectclub.com/products/nova`)

Admin panel (optional):

- `ADMIN_PANEL_AUTH_TOKEN` — required header `X-Admin-Token` or query `?token=` when accessing
- If you host the admin panel and want it to commit config/history back to the repo, supply a `ADMIN_GITHUB_TOKEN` with `repo` write and use a deploy platform like Render/Fly/Railway.

### Getting a Facebook Page Access Token

1. Ensure your Facebook App has `pages_manage_posts` approved.
2. Generate a User Access Token with that scope.
3. Exchange for a long‑lived token.
4. Query `/{user-id}/accounts` to retrieve the Page Access Token for your page.

Refer to Facebook’s latest docs for exact steps and UIs.

## Running locally

Populate `.env` and run:

```bash
# one‑off post (respects schedule window unless FORCE_POST=1)
FORCE_POST=1 python -m src.run_poster

# run admin panel
python -m src.admin.app
# open http://localhost:8080/ (include token if set: ?token=YOUR_TOKEN)
```

## GitHub Actions scheduler

Workflow: `.github/workflows/post.yml` runs every 10 minutes. The app itself decides if it’s within the posting window and if a post has already happened today.

In your GitHub repository, add Secrets (Settings → Secrets and variables → Actions):

- Secrets
  - `FB_PAGE_ID`
  - `FB_PAGE_ACCESS_TOKEN`
  - `OPENAI_API_KEY`
  - `OPENAI_PROJECT` (optional)
- Variables (optional overrides)
  - `OPENAI_MODEL`, `OPENAI_IMAGE_MODEL`, `TIMEZONE`, `POST_TIME`, `POST_WITH_IMAGE_PERCENT`, `CTA_RATIO`

The workflow commits `config.json` and `data/posts.json` changes back to the repo after a successful post.

## Content strategy

- Value‑first themes (rotated): quick hearing tips, myths vs facts, relatable stories, small hearing tests, conversation hacks, hearing protection reminders, and occasional social proof.
- Conversational, empathetic tone; short paras; question/prompt for comments when natural.
- CTA appears ~1/3 of the time and links to the product page; never spammy.
- Dedupe via simple hashing to avoid repeating the same post recently.

## Notes

- Models used: text `gpt-5`, image `gpt-image-1` (customize via env/variables).
- Graph API version configurable via `FB_GRAPH_VERSION` (default `v19.0`).
- Image generation can occasionally fail; the bot falls back to text‑only.

## Troubleshooting

- “Outside posting window”: check `TIMEZONE`, `POST_TIME`, `POST_WINDOW_MINUTES`.
- “Already posted today”: the bot limits to one post/day. Use `FORCE_POST=1` to override.
- Facebook permissions errors: verify Page ID, token scopes, and that the token is for the correct page.
- OpenAI errors: verify `OPENAI_API_KEY` and project access.
