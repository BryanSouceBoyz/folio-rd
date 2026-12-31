import { checkDraft, Problem } from "./domain.ts";
import { extract, type AIConfig } from "./extract.ts";
import { Ledger, type DB } from "./db.ts";
import { suspicious } from "./parse.ts";

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });
function validId(id: unknown): id is string {
  return (
    typeof id === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
  );
}
export async function api(req: Request, db: DB, env: AIConfig = {}): Promise<Response> {
  try {
    const path = new URL(req.url).pathname;
    const owner = req.headers.get("x-folio-session");
    if (!validId(owner)) throw new Problem("Sesión inválida. Recarga la página.", 400);
    const ledger = new Ledger(db, owner);
    if (path === "/api/invoices" && req.method === "GET")
      return json({ invoices: await ledger.history() });
    if (req.method !== "POST") throw new Problem("Método no permitido.", 405);
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      throw new Problem("Se requiere JSON.", 415);
    const body = await req.text();
    if (body.length > 25000) throw new Problem("Solicitud demasiado larga.", 413);
    const data = JSON.parse(body);
    if (!data || typeof data !== "object" || Array.isArray(data))
      throw new Problem("Solicitud no válida.", 400);
    if (path === "/api/extract") {
      if (typeof data.text !== "string" || !data.text.trim() || data.text.length > 1500)
        throw new Problem("Escribe un pedido de hasta 1,500 caracteres.");
      return json(await extract(data.text, env));
    }
    if (!validId(data.id)) throw new Problem("El borrador necesita un identificador.", 400);
    if (path === "/api/retry") return json({ invoice: await ledger.amend(data.id, "retry") });
    if (!["/api/invoices", "/api/correct"].includes(path))
      throw new Problem("Ruta desconocida.", 404);
    const draft = checkDraft(data.draft);
    if (suspicious(draft.customer) || draft.lines.some((l) => suspicious(l.description)))
      throw new Problem("Escribe solo los datos del pedido.");
    if (path === "/api/correct")
      return json({ invoice: await ledger.amend(data.id, "correct", draft) });
    if (!["accept", "timeout", "reject"].includes(data.mode))
      throw new Problem("Elige una respuesta del simulador.");
    const result = await ledger.issue(data.id, draft, data.mode, data.allowRepeat === true);
    return json(result, "duplicate" in result ? 409 : 200);
  } catch (err) {
    if (err instanceof Problem) return json({ error: err.message }, err.status);
    if (err instanceof SyntaxError)
      return json({ error: "El formato de la solicitud no es válido." }, 400);
    console.error("Fallo interno en la API", err instanceof Error ? err.name : "Error");
    return json(
      { error: "No se completó la operación. Revisa el historial antes de reintentar." },
      500,
    );
  }
}
