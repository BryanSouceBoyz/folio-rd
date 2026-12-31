import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { calculate, checkDraft, Problem, type Draft } from "../server/domain.ts";
import { api } from "../server/api.ts";
import { openLocal } from "../server/sqlite.ts";
import { Ledger } from "../server/db.ts";
import { extractLocal } from "../server/parse.ts";
import { extract } from "../server/extract.ts";
import { runSet } from "./recorrido.ts";
import { messages } from "./messages.ts";
const base = () => checkDraft(extractLocal(messages[0]).draft!);
const config = {
  AI_URL: "https://example.invalid/model",
  AI_KEY: "solo-prueba",
  AI_MODEL: "prueba",
};

test("Ocho mensajes originales en orden, cinco números emitidos", async () => {
  const results = await runSet();
  assert.deepEqual(
    results.map((x) => ("number" in x ? x.number : null)),
    ["0001", "0002", null, null, "0003", "0004", "0005", null],
  );
});
test("Caso adicional · decimales con coma y punto de miles", () => {
  const order = "Factúrale a Café Faro 2 termos a RD$1.250,50 cada uno, más ITBIS.";
  const draft = checkDraft(extractLocal(order).draft!);
  assert.equal(draft.lines[0].unitCents, 125050);
  assert.deepEqual(draft, extractLocal(order.replace("1.250,50", "1,250.50")).draft);
  assert.deepEqual(calculate(draft), {
    gross: 250100,
    discount: 0,
    subtotal: 250100,
    itbis: 45018,
    total: 295118,
  });
});
test("ITBIS incluido conserva cada centavo del precio final", () => {
  const draft = extractLocal(messages[1]).draft!;
  assert.deepEqual(calculate(draft), {
    gross: 590000,
    discount: 0,
    subtotal: 500000,
    itbis: 90000,
    total: 590000,
  });
  for (let i = 1; i <= 3000; i++) {
    draft.lines[0].unitCents = i;
    const a = calculate(draft);
    assert.equal(a.total, i);
    assert.equal(a.subtotal + a.itbis, i);
  }
});
test("Descuento de 10 % antes del impuesto", () => {
  assert.deepEqual(calculate(extractLocal(messages[6]).draft!), {
    gross: 500000,
    discount: 50000,
    subtotal: 450000,
    itbis: 81000,
    total: 531000,
  });
});
test("Media centésima se redondea hacia arriba", () => {
  const d = base();
  d.lines = [{ quantity: 1, description: "Bolsa", unitCents: 25 }];
  assert.equal(calculate(d).itbis, 5);
});
test("Se bloquean cantidades inválidas, cliente ausente y tasa desconocida", () => {
  const d = base();
  for (const patch of [
    { lines: [] },
    { customer: " " },
    { discountBp: -1 },
    { discountBp: 10000 },
    { tax: "unknown" },
  ]) {
    assert.throws(() => checkDraft({ ...d, ...patch } as Draft), Problem);
  }
  for (const q of [0, -1, 1.5, 10001, NaN]) {
    d.lines[0].quantity = q;
    assert.throws(() => checkDraft(d), Problem);
  }
});
test("No se emite con un importe negativo o con datos ambiguos", () => {
  for (const m of [
    "Factúrale a Ana -3 panes a RD$100, más ITBIS.",
    "Factúrale a Ana 2 panes a RD$-30, más ITBIS.",
    "Factúrale a Ana por RD$500.",
  ]) {
    assert.throws(() => checkDraft(extractLocal(m).draft!), Problem);
  }
});
test("Dos confirmaciones simultáneas de la misma operación coinciden", async () => {
  const { db, close } = openLocal();
  const store = new Ledger(db, "demo");
  try {
    const id = crypto.randomUUID();
    const out = await Promise.all([1, 2, 3].map(() => store.issue(id, base(), "accept", false)));
    assert.equal(new Set(out.map((o) => o.invoice?.code)).size, 1);
    assert.equal((await store.history()).length, 1);
    assert.equal((await store.history())[0].attempts.length, 1);
    await assert.rejects(
      () => store.issue(id, { ...base(), customer: "Otro" }, "accept", false),
      Problem,
    );
  } finally {
    close();
  }
});
test("Duplicado normalizado exige confirmación expresa, se puede repetir una venta real", async () => {
  const { db, close } = openLocal();
  const store = new Ledger(db, "uno");
  try {
    const draft = base();
    await store.issue(crypto.randomUUID(), draft, "accept", false);
    draft.customer = "  MUebles  sol ";
    draft.lines.reverse();
    const id = crypto.randomUUID();
    assert.equal((await store.issue(id, draft, "accept", false)).duplicate, 1);
    assert.equal((await store.issue(id, draft, "accept", true)).invoice?.number, 2);
    assert.equal((await new Ledger(db, "dos").history()).length, 0);
  } finally {
    close();
  }
});
test("Un reintento tras reiniciar SQLite conserva número, código e historial", async () => {
  const dir = mkdtempSync(join(tmpdir(), "folio-"));
  const path = join(dir, "test.db");
  const id = crypto.randomUUID();
  let s = openLocal(path);
  try {
    await new Ledger(s.db, "x").issue(id, base(), "timeout", false);
    s.close();
    s = openLocal(path);
    const ledger = new Ledger(s.db, "x");
    const [a, b] = await Promise.all([ledger.amend(id, "retry"), ledger.amend(id, "retry")]);
    assert.equal(a.number, 1);
    assert.equal(a.code, b.code);
    assert.equal((await ledger.amend(id, "retry")).attempts.length, 2);
  } finally {
    s.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test("El servidor descarta total, código y estado enviados desde el navegador", async () => {
  const { db, close } = openLocal();
  try {
    const req = new Request("http://localhost/api/invoices", {
      method: "POST",
      headers: { "x-folio-session": crypto.randomUUID(), "content-type": "application/json" },
      body: JSON.stringify({
        id: crypto.randomUUID(),
        draft: base(),
        amounts: { total: 1 },
        mode: "timeout",
        state: "Aceptada",
        code: "falso",
      }),
    });
    const { invoice } = await (await api(req, db)).json();
    assert.equal(invoice.amounts.total, 826000);
    assert.equal(invoice.code, null);
    assert.equal(invoice.state, "Sin respuesta");
  } finally {
    close();
  }
});
test("Una inyección no llega al proveedor", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () => Response.json({}));
  assert.equal((await extract(messages[3], config)).source, "bloqueado");
  assert.equal(f.mock.callCount(), 0);
});
test("Un modelo que altera el precio o intenta aceptar el pedido activa el respaldo local", async (t) => {
  const bad = { ...base(), state: "Aceptada" };
  bad.lines[0].unitCents = 1;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: JSON.stringify(bad) } }] }),
  );
  const result = await extract(messages[0], config);
  assert.equal(result.source, "local");
  assert.deepEqual(result.draft, base());
});
test("Contrato con un proveedor compatible, validado mediante una respuesta de prueba", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: JSON.stringify(base()) } }] }),
  );
  assert.equal((await extract(messages[0], config)).source, "ia");
});
test("Pide aclaración si un artículo no tiene precio o se contradice el impuesto", () => {
  for (const msg of [
    "Factúrale a Juan 1 mesa y 2 sillas a RD$900, más ITBIS.",
    "Factúrale a Juan 2 sillas a RD$900 y 1 mesa, más ITBIS.",
    "Factúrale a Juan por RD$900 con ITBIS incluido, más ITBIS.",
    "Factúrale a Juan 1 mesa a RD$900 con -5 % de descuento, más ITBIS.",
  ])
    assert.throws(() => checkDraft(extractLocal(msg).draft!), Problem, msg);
});
