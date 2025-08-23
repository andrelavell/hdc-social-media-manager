# HearDirectClub Social Media Manager

Daily Facebook posts with optional AI-generated images. Includes a modern admin panel to manage settings, view activity logs, and "Force Post" on demand.

## Features

- Daily Facebook posts with a smart cooldown (runs hourly, posts once/24h-ish)
- 50% chance to include a generated image (configurable)
- Occasional soft CTA to product page (configurable probability)
- Admin panel to edit settings, see logs, and Force Post
- Netlify Functions + Netlify Blobs for storage
- OpenAI for copy + image generation

## Tech

- Frontend: React + Vite
- Backend: Netlify Functions (Node 18+) + Netlify Scheduled Functions (@hourly)
- Storage: Netlify Blobs
- APIs: Facebook Graph API, OpenAI API

## Project Structure

- `index.html`, `src/` – React admin panel
- `netlify/functions/` – serverless API
  - `scheduler.js` – hourly trigger; posts once per day according to settings
  - `admin-settings.js` – get/update settings (auth)
  - `admin-logs.js` – list recent logs (auth)
  - `admin-force-post.js` – force a post now (auth)
- `netlify/lib/` – shared helpers
  - `openaiClient.js` – OpenAI text/image generation
  - `facebook.js` – Facebook post endpoints
  - `storage.js` – Netlify Blobs settings + logs
  - `admin.js` – CORS + auth helpers
- `netlify.toml` – build + functions config

## Environment Variables

Set these in Netlify (Site settings → Environment variables) and/or GitHub repo secrets.

Required:
- `OPENAI_API_KEY` – your OpenAI key (or project API key)
- `FB_PAGE_ACCESS_TOKEN` – Page access token with `pages_manage_posts` and `pages_read_engagement`
- `FB_PAGE_ID` – Your Facebook Page ID
- `ADMIN_TOKEN` – Random secret string for admin API

Optional:
- `ALLOWED_ORIGIN` – e.g. `https://<your-netlify-site>.netlify.app` (default `*`)
- `OPENAI_MODEL` – default `gpt-4o-mini`. Set to your preferred model (e.g. `gpt-5` if enabled on your account)
- `OPENAI_IMAGE_MODEL` – default `gpt-image-1`

## Deployment (Netlify)

1) Push this repo to GitHub (replace existing contents as desired).
2) In Netlify, connect the repo. Build command is `vite build`, publish `dist`, functions `netlify/functions`.
3) Set environment variables above. Redeploy.
4) Scheduled Functions: nothing else to do—`scheduler.js` exports `config = { schedule: '@hourly' }`.

## GitHub Secrets

If you deploy via Netlify’s GitHub integration, you can also keep these as GitHub repo secrets:
- `OPENAI_API_KEY`, `FB_PAGE_ACCESS_TOKEN`, `FB_PAGE_ID`, `ADMIN_TOKEN`

## Admin Panel

- Once deployed, open your Netlify site.
- Enter the `ADMIN_TOKEN` at the top bar, click Connect.
- Edit settings and click Save.
- Click "Force Post" to immediately attempt a post.

## Local Development

- Install deps and run with Netlify CLI to proxy functions.

```bash
npm i
# optional global: npm i -g netlify-cli
# Start both Vite and Functions with the Netlify dev proxy
npx netlify dev
```

- Visit http://localhost:8888

If you prefer just the Vite server (no functions), run `npm run dev`. Function calls will fail unless you proxy or deploy.

## Content Guidance

The copywriter prompt is tuned for:
- Warm, helpful tone with light humor
- Educational, immediately useful tips for hearing in daily life
- Occasional soft CTA to `https://heardirectclub.com/products/nova`, not every post

You can tweak the base prompt, topics, and probabilities in the admin.

## Notes

- Posting cadence: the scheduler runs hourly, and `postManager` enforces a ~20h cooldown unless you Force Post.
- Images are generated ~50% of the time by default (configurable). No text overlay, clean modern illustration style by default.
- All settings/logs are stored in Netlify Blobs bucket `hdc-data`.

## Safety

- The admin API requires `ADMIN_TOKEN`. Do not expose it publicly.
- Posts are generated to comply with Facebook policies and avoid medical claims.
