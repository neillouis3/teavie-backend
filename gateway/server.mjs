/**
 * Teavie stream gateway — public face in front of CinePro Core.
 *
 * - Requires API key for source resolution (/v1/movies, /v1/tv)
 * - Leaves /v1/proxy open so hls.js can fetch segments in the browser
 */

import http from "node:http";
import { URL } from "node:url";

const PORT = Number(process.env.GATEWAY_PORT || 4000);
const HOST = process.env.GATEWAY_HOST || "0.0.0.0";
const UPSTREAM = (process.env.CINEPRO_UPSTREAM || "http://127.0.0.1:3000").replace(
  /\/$/,
  ""
);
const API_KEY = process.env.TEAVIE_API_KEY || "";
const CORS_ORIGINS = (process.env.CORS_ORIGIN || "*")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

function corsHeaders(origin) {
  const allowOrigin =
    CORS_ORIGINS.includes("*") || (origin && CORS_ORIGINS.includes(origin))
      ? origin || "*"
      : CORS_ORIGINS[0] || "*";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Expose-Headers": "Content-Range, Accept-Ranges, ETag",
  };
}

function requiresApiKey(pathname) {
  return (
    pathname.startsWith("/v1/movies/") ||
    /^\/v1\/tv\/\d+\/seasons\/\d+\/episodes\/\d+/.test(pathname)
  );
}

function isAuthorized(req) {
  if (!API_KEY) return true;
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : header;
  return token === API_KEY;
}

async function proxyToCinepro(req, res, targetUrl) {
  const headers = { ...req.headers };
  delete headers.host;
  delete headers.connection;

  const upstream = await fetch(targetUrl, {
    method: req.method,
    headers,
    redirect: "manual",
  });

  const outHeaders = {
    ...Object.fromEntries(upstream.headers.entries()),
    ...corsHeaders(req.headers.origin),
  };
  delete outHeaders["transfer-encoding"];

  res.writeHead(upstream.status, outHeaders);

  if (upstream.body) {
    const reader = upstream.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
  }
  res.end();
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host}`);

  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders(req.headers.origin));
    res.end();
    return;
  }

  if (url.pathname === "/health") {
    let cineproOk = false;
    try {
      const ping = await fetch(`${UPSTREAM}/v1`, { method: "GET" });
      cineproOk = ping.ok;
    } catch {
      cineproOk = false;
    }
    res.writeHead(200, {
      "Content-Type": "application/json",
      ...corsHeaders(req.headers.origin),
    });
    res.end(
      JSON.stringify({
        ok: true,
        service: "teavie-stream-gateway",
        cinepro: cineproOk ? "up" : "down",
        upstream: UPSTREAM,
      })
    );
    return;
  }

  if (!["GET", "HEAD"].includes(req.method || "")) {
    res.writeHead(405, corsHeaders(req.headers.origin));
    res.end("Method not allowed");
    return;
  }

  const isOmss =
    url.pathname === "/v1" ||
    url.pathname.startsWith("/v1/");

  if (!isOmss) {
    res.writeHead(404, corsHeaders(req.headers.origin));
    res.end("Not found");
    return;
  }

  if (requiresApiKey(url.pathname) && !isAuthorized(req)) {
    res.writeHead(401, {
      "Content-Type": "application/json",
      ...corsHeaders(req.headers.origin),
    });
    res.end(JSON.stringify({ error: "Unauthorized" }));
    return;
  }

  const target = `${UPSTREAM}${url.pathname}${url.search}`;
  try {
    await proxyToCinepro(req, res, target);
  } catch (err) {
    res.writeHead(502, {
      "Content-Type": "application/json",
      ...corsHeaders(req.headers.origin),
    });
    res.end(JSON.stringify({ error: "Upstream unavailable", detail: err.message }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Teavie stream gateway listening on http://${HOST}:${PORT}`);
  console.log(`  Upstream CinePro: ${UPSTREAM}`);
  console.log(`  API key required: ${API_KEY ? "yes (source routes)" : "no (set TEAVIE_API_KEY)"}`);
});
