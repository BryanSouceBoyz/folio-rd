import assert from "node:assert/strict";
import worker from "../dist/server/index.js";
import { openLocal } from "../server/sqlite.ts";
import { messages } from "../tests/messages.ts";
const { db, close } = openLocal();
const session = crypto.randomUUID();
async function request(path, data) {
  const req = new Request("https://demo.invalid" + path, {
    method: data ? "POST" : "GET",
    headers: { "content-type": "application/json", "x-folio-session": session },
    body: data ? JSON.stringify(data) : undefined,
  });
  const response = await worker.fetch(req, { DB: db });
  assert.equal(response.status, 200);
  return path.startsWith("/api/") ? response.json() : response.text();
}
try {
  for (const path of ["/", "/app.css", "/app.js", "/marca.svg"])
    assert.ok((await request(path)).length > 150);
  const { draft } = await request("/api/extract", { text: messages[4] });
  const id = crypto.randomUUID();
  let result = await request("/api/invoices", { id, mode: "timeout", draft });
  assert.equal(result.invoice.state, "Sin respuesta");
  result = await request("/api/retry", { id });
  assert.equal(result.invoice.state, "Aceptada");
  assert.equal(result.invoice.amounts.total, 384090);
  assert.equal((await request("/api/invoices")).invoices.length, 1);
  console.log(
    "Versión compilada verificada con SQLite. Páginas, API, reintento e historial correctos.",
  );
} finally {
  close();
}
