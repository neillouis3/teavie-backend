# Teavie Stream Backend

Private streaming API for [Teavie](https://github.com/neillouis3/teavie). Runs [CinePro Core](https://github.com/cinepro-org/core) behind a small auth gateway so the main site never depends on Peachify/VidCore embeds.

```
Teavie (Next.js)  ──►  gateway :4000  ──►  CinePro Core :3000 (internal)
                              │
                         hls.js plays
                         /v1/proxy URLs
```

## Stack

| Service | Role |
|---|---|
| **gateway** | Public API, API-key auth on source routes, CORS for Teavie |
| **cinepro-core** | Resolves 50+ providers per title ([OMSS API](https://github.com/omss-spec/framework)) |
| **redis** | CinePro source cache |

## Quick start (Docker)

```bash
cp .env.example .env
# Edit .env — set TMDB_API_KEY, TEAVIE_API_KEY, PUBLIC_URL

docker compose up -d
curl http://localhost:4000/health
```

## API

All routes are on the **gateway** (`PUBLIC_URL`).

### Health

```http
GET /health
```

### Movie sources (requires API key)

```http
GET /v1/movies/:tmdbId
Authorization: Bearer <TEAVIE_API_KEY>
```

### TV sources (requires API key)

```http
GET /v1/tv/:tmdbId/seasons/:season/episodes/:episode
Authorization: Bearer <TEAVIE_API_KEY>
```

### Playback proxy (no API key — used by hls.js in the browser)

```http
GET /v1/proxy?data=...
```

Example response source:

```json
{
  "sources": [
    {
      "url": "http://localhost:4000/v1/proxy?data=...",
      "type": "hls",
      "quality": "1080p",
      "provider": { "id": "peachify", "name": "Peachify" }
    }
  ]
}
```

## Teavie integration

Add to Teavie `.env.local`:

```env
TEAVIE_STREAM_API_URL=http://localhost:4000
TEAVIE_STREAM_API_KEY=your_shared_secret
```

Server route example (keeps the key off the client):

```ts
// src/app/api/play/movie/[id]/route.ts
const res = await fetch(`${process.env.TEAVIE_STREAM_API_URL}/v1/movies/${id}`, {
  headers: { Authorization: `Bearer ${process.env.TEAVIE_STREAM_API_KEY}` },
});
return Response.json(await res.json());
```

Client player: pass `sources[0].url` to **hls.js** (already points at `/v1/proxy` on this gateway).

## Local dev (without Docker)

Terminal 1 — CinePro:

```bash
git clone https://github.com/cinepro-org/core.git /tmp/cinepro
cd /tmp/cinepro && npm i && cp .env.example .env
# set TMDB_API_KEY + PUBLIC_URL=http://localhost:4000
npm run dev
```

Terminal 2 — gateway:

```bash
cd gateway
TEAVIE_API_KEY=dev CINEPRO_UPSTREAM=http://127.0.0.1:3000 npm run dev
```

## Deploy

Recommended: any VPS with Docker (Hetzner, Railway, Render, etc.).

1. Set `PUBLIC_URL` to your stream subdomain, e.g. `https://stream.teavie.com`
2. Point DNS at the VPS
3. Put Caddy/nginx in front for HTTPS
4. **Do not** expose port 3000 (CinePro) publicly — only the gateway

## License note

CinePro Core is [PolyForm Noncommercial](https://github.com/cinepro-org/core/blob/main/LICENSE). Review before using on a public commercial site.

## Related

- [CinePro docs](https://docs.cinepro.cc)
- [OMSS spec](https://github.com/omss-spec/omss-spec)
