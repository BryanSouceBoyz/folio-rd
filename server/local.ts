import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { openLocal } from "./sqlite.ts";
import { handle } from "./site.ts";

const port = Number(process.env.PORT || 3000);
const dir = process.env.FOLIO_DATA_DIR || "data";
mkdirSync(dir, { recursive: true });
const { db } = openLocal(dir + "/folio.sqlite");
const files = JSON.parse(readFileSync("dist/local-assets.json", "utf8"));
const config = {
  AI_KEY: process.env.AI_KEY,
  AI_URL: process.env.AI_URL,
  AI_MODEL: process.env.AI_MODEL,
};
createServer(async (req, res) => {
  try {
    const chunks: Buffer[] = [];
    let length = 0;
    for await (const chunk of req) {
      length += chunk.length;
      if (length > 64000) {
        res.writeHead(413);
        res.end();
        return;
      }
      chunks.push(chunk);
    }
    const request = new Request("http://localhost" + req.url, {
      method: req.method,
      headers: req.headers as HeadersInit,
      body: length ? Buffer.concat(chunks) : undefined,
    });
    const response = await handle(request, db, config, files);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500);
    res.end("Error al procesar la solicitud.");
  }
}).listen(port, "0.0.0.0", () => console.log("Folio en http://localhost:" + port));
