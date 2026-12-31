import { api } from "./api.ts";
import type { AIConfig } from "./extract.ts";
import type { DB } from "./db.ts";

export function handle(req: Request, db: DB, env: AIConfig, files: Record<string, string>) {
  const path = new URL(req.url).pathname;
  if (path.startsWith("/api/")) return api(req, db, env);
  const types: Record<string, string> = {
    "/": "text/html",
    "/app.css": "text/css",
    "/marca.svg": "image/svg+xml",
    "/app.js": "text/javascript",
  };
  if (!Object.hasOwn(types, path)) return new Response("No encontrado", { status: 404 });
  return new Response(files[path], {
    headers: {
      "content-type": types[path] + "; charset=utf-8",
      "x-content-type-options": "nosniff",
      "referrer-policy": "no-referrer",
      "content-security-policy":
        "default-src 'self'; font-src 'self' data:; img-src 'self' data:; base-uri 'none'; object-src 'none'",
      "cache-control": "no-cache",
    },
  });
}
