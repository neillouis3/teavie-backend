# Teavie Stream Backend

Streaming API for [Teavie](https://github.com/neillouis3/teavie). Runs [CinePro Core](https://github.com/cinepro-org/core) providers with Teavie API-key auth.

## Deploy on Vercel (recommended)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/neillouis3/teavie-backend&env=TMDB_API_KEY,TEAVIE_API_KEY,PUBLIC_URL,CORS_ORIGIN&envDescription=Required%20environment%20variables&envLink=https://github.com/neillouis3/teavie-backend%23environment-variables)

### Steps

1. Import [neillouis3/teavie-backend](https://github.com/neillouis3/teavie-backend) in Vercel
2. Set environment variables (see below)
3. Deploy — first build clones & compiles CinePro (~2–3 min)
4. Copy your deployment URL → set `PUBLIC_URL` to that URL → redeploy once

### Environment variables (Vercel dashboard)

| Variable | Required | Example |
|---|---|---|
| `TMDB_API_KEY` | Yes | from themoviedb.org |
| `TEAVIE_API_KEY` | Yes | long random string |
| `PUBLIC_URL` | Yes | `https://teavie-backend.vercel.app` |
| `CORS_ORIGIN` | Yes | `https://teavie.vercel.app` |
| `CACHE_TYPE` | No | `memory` (default on Vercel) |

### Teavie `.env.local`

```env
TEAVIE_STREAM_API_URL=https://teavie-backend.vercel.app
TEAVIE_STREAM_API_KEY=same_as_TEAVIE_API_KEY
```

Teavie calls `/api/play/movie/:id` → your backend `/v1/movies/:id`.

### Vercel limits

- **Function timeout**: 60s on Pro (10s on Hobby — may fail on slow scrapes). Upgrade or use Docker if timeouts happen.
- **No Redis** on free tier — `CACHE_TYPE=memory` only.
- **Cold starts**: first request after idle can be slow.

---

## Deploy with Docker (VPS / Railway)

For production with Redis and no serverless timeouts:

```bash
cp .env.example .env
docker compose up -d
```

See `docker-compose.yml` — gateway on port 4000, CinePro internal.

---

## API

| Route | Auth | Purpose |
|---|---|---|
| `GET /health` | No | Health check |
| `GET /v1/movies/:tmdbId` | Bearer key | Movie sources |
| `GET /v1/tv/:tmdbId/seasons/:s/episodes/:e` | Bearer key | TV sources |
| `GET /v1/proxy?data=...` | No | HLS playback (browser / hls.js) |

Example:

```bash
curl -H "Authorization: Bearer $TEAVIE_API_KEY" \
  https://teavie-backend.vercel.app/v1/movies/1254135
```

---

## Local dev

```bash
npm install
cp .env.example .env
npm run dev
```

Server: `http://localhost:3000`

---

## License

CinePro Core is [PolyForm Noncommercial](https://github.com/cinepro-org/core/blob/main/LICENSE). Review before public commercial use.
