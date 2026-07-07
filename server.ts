import "dotenv/config";
import { OMSSServer } from "@omss/framework";
import type { FastifyReply, FastifyRequest } from "fastify";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
/** Project root (dist/ when compiled, or repo root in dev). */
const ROOT = path.resolve(__dirname, __dirname.endsWith(`${path.sep}dist`) ? ".." : ".");

const SOURCE_ROUTE_RE = [
  /^\/v1\/movies\/\d+/,
  /^\/v1\/tv\/\d+\/seasons\/\d+\/episodes\/\d+/,
];

function requiresApiKey(pathname: string) {
  return SOURCE_ROUTE_RE.some((re) => re.test(pathname));
}

async function loadCineproModules() {
  const base = path.join(ROOT, "cinepro/dist");
  const thirdParty = await import(
    pathToFileURL(path.join(base, "thirdPartyProxies.js")).href
  );
  const patterns = await import(
    pathToFileURL(path.join(base, "streamPatterns.js")).href
  );
  return {
    knownThirdPartyProxies: thirdParty.knownThirdPartyProxies,
    streamPatterns: patterns.streamPatterns,
  };
}

async function main() {
  const { knownThirdPartyProxies, streamPatterns } = await loadCineproModules();

  const server = new OMSSServer({
    name: "Teavie Stream",
    version: "1.0.0",
    host: process.env.HOST ?? "0.0.0.0",
    port: Number(process.env.PORT ?? 3000),
    publicUrl: process.env.PUBLIC_URL,
    cache: {
      type: (process.env.CACHE_TYPE as "memory" | "redis") ?? "memory",
      ttl: {
        sources: 60 * 60,
        subtitles: 60 * 60 * 24,
      },
      redis: {
        host: process.env.REDIS_HOST ?? "localhost",
        port: Number(process.env.REDIS_PORT ?? 6379),
        password: process.env.REDIS_PASSWORD,
      },
    },
    tmdb: {
      apiKey: process.env.TMDB_API_KEY!,
      cacheTTL: Number(process.env.TMDB_CACHE_TTL ?? 86400),
    },
    proxyConfig: {
      knownThirdPartyProxies,
      streamPatterns,
    },
    cors: {
      origin: process.env.CORS_ORIGIN ?? "*",
      methods: ["GET", "OPTIONS", "HEAD"],
      allowedHeaders: ["Content-Type", "Authorization", "Range", "Accept"],
      exposedHeaders: [
        "Content-Length",
        "Content-Type",
        "Content-Range",
        "Accept-Ranges",
        "ETag",
      ],
    },
    stremio: {
      enableNativeAddon: process.env.STREMIO_ADDON === "true",
      stremioAddons: [],
    },
    mcp: {
      enabled: process.env.MCP_ENABLED === "true",
    },
  });

  const registry = server.getRegistry();
  await registry.discoverProviders(
    path.join(ROOT, "cinepro/dist/providers")
  );

  const fastify = server.getInstance();
  fastify.addHook("onRequest", async (request: FastifyRequest, reply: FastifyReply) => {
    const pathname = request.url.split("?")[0] ?? "";
    if (!requiresApiKey(pathname)) return;

    const expected = process.env.TEAVIE_API_KEY;
    if (!expected) return;

    const header = request.headers.authorization;
    const raw = Array.isArray(header) ? header[0] : header || "";
    const token = raw.startsWith("Bearer ") ? raw.slice(7) : raw;

    if (token !== expected) {
      return reply.code(401).send({ error: "Unauthorized" });
    }
  });

  fastify.get("/health", async () => ({
    ok: true,
    service: "teavie-stream",
  }));

  await server.start();
}

main().catch(() => {
  process.exit(1);
});
