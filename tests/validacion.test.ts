import { test } from "node:test";
import assert from "node:assert/strict";
import { calculate, checkDraft, Problem } from "../server/domain.ts";
import { extractLocal } from "../server/parse.ts";
import { extract } from "../server/extract.ts";
import { openLocal } from "../server/sqlite.ts";
import { api } from "../server/api.ts";
import { messages } from "./messages.ts";

const config = { AI_MODEL: "pruebas", AI_KEY: "pruebas", AI_URL: "https://example.invalid" };
const valid = (text: string) => checkDraft(extractLocal(text).draft!);
const model = (value: unknown) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] });

test("Una línea de chat por producto conserva los centavos y el cliente", () => {
  const order = "Para Casa Azul:\n2 cortinas a RD$500\n1 mantel a RD$200\nMás ITBIS.";
  const d = valid(order);
  assert.equal(d.customer, "Casa Azul");
  assert.deepEqual(d.lines, [
    { quantity: 2, description: "cortinas", unitCents: 50000 },
    { quantity: 1, description: "mantel", unitCents: 20000 },
  ]);
  assert.equal(calculate(d).total, 141600);
});

test("La tasa de ITBIS no se interpreta como descuento", () => {
  const d = valid("Factúrale a Julia 3 libros a RD$50, más ITBIS 18 %.");
  assert.equal(d.discountBp, 0);
  assert.equal(calculate(d).total, 17700);
  const included = valid("Para Julia por RD$590 con ITBIS (18 %) incluido.");
  assert.equal(calculate(included).itbis, 9000);
  assert.throws(() => valid("Para Julia por RD$590, más ITBIS 16 %."), Problem);
});

test("Un descuento puede ir antes o después del porcentaje. Dos requieren aclaración", () => {
  const order = "Factúrale a Casa Azul 2 cortinas a RD$500 con ";
  for (const text of ["10 % de descuento", "descuento de 10%", "rebaja del 10 %"]) {
    assert.equal(calculate(valid(order + text + ", más ITBIS.")).total, 106200);
  }
  for (const text of [
    "10 % de descuento y 5 % de descuento",
    "10% de descuento y 5%",
    "-5 % de rebaja",
    "rebaja de 200 pesos",
  ]) {
    const res = extractLocal(order + text + ", más ITBIS.");
    assert.throws(() => checkDraft(res.draft!), Problem, text);
    assert.match(res.notices.join(" "), /descuento/i);
  }
});

test("Un precio o una cantidad ausente en otra línea impiden el envío parcial", () => {
  for (const text of [
    "Para Ana:\n2 platos a RD$250\n1 vaso\nMás ITBIS.",
    "Para Ana:\n2 platos\n1 vaso a RD$100\nMás ITBIS.",
    "Para Ana 2 platos a RD$250 y 1 vaso a RD$-100, más ITBIS.",
  ])
    assert.throws(() => valid(text), Problem);
});

test("El modelo no puede inventar cantidades ni rescatar un precio como subcadena", async (t) => {
  const line = { description: "tazas", quantity: 99, unitCents: 5000 };
  const proposal = { customer: "Ana", lines: [line], tax: "extra", discountBp: 0 };
  t.mock.method(globalThis, "fetch", async () => model(proposal));
  for (const text of [
    "Para Ana, tazas a RD$500, más ITBIS.",
    "Para Ana, 99 tazas RD$500, más ITBIS.",
    "Para Ana, 2 tazas RD$50, más ITBIS.",
    "Para Ana, 99 tazas RD$50 y 2 vasos RD$125, más ITBIS.",
  ]) {
    const result = await extract(text, config);
    assert.equal(result.source, "local", text);
    assert.deepEqual(result.draft, extractLocal(text).draft);
  }
});

test("Se admite una propuesta de IA respaldada por el texto aunque falte el conector de precio", async (t) => {
  const order = "Para Ana, 2 tazas RD$50, más ITBIS.";
  const draft = valid("Para Ana, 2 tazas a RD$50, más ITBIS.");
  t.mock.method(globalThis, "fetch", async () => model(draft));
  const result = await extract(order, config);
  assert.equal(result.source, "ia");
  assert.deepEqual(result.draft, draft);
});

test("Una respuesta no válida, una caída o un cambio de precio conservan la revisión local", async (t) => {
  const altered = valid(messages[0]);
  altered.lines[0].unitCents++;
  const responses = [
    () => model(altered),
    () => new Response("no disponible", { status: 503 }),
    () => new Response("sin JSON"),
    () => {
      throw new Error("Sin conexión");
    },
  ];
  const mock = t.mock.method(globalThis, "fetch", async () => responses.shift()!());
  for (let i = 0; i < 4; i++) {
    const result = await extract(messages[0], config);
    assert.equal(result.source, "local");
    assert.deepEqual(result.draft, valid(messages[0]));
    assert.match(result.notices.join(" "), /local/);
  }
  assert.equal(mock.mock.callCount(), 4);
});

test("La API impide corregir o reintentar una factura desde otra sesión", async () => {
  const { db, close } = openLocal();
  const id = crypto.randomUUID();
  const owner = crypto.randomUUID();
  const other = crypto.randomUUID();
  const draft = valid(messages[4]);
  const call = (session: string, route: string) =>
    api(
      new Request("https://demo.invalid/api/" + route, {
        method: "POST",
        headers: { "x-folio-session": session, "content-type": "application/json" },
        body: JSON.stringify({ id, draft, mode: "timeout" }),
      }),
      db,
    );
  try {
    assert.equal((await call(owner, "invoices")).status, 200);
    for (const route of ["retry", "correct"]) assert.equal((await call(other, route)).status, 404);
    const { invoice } = await (await call(owner, "retry")).json();
    assert.equal(invoice.state, "Aceptada");
    assert.equal(invoice.attempts.length, 2);
    assert.equal(invoice.number, 1);
  } finally {
    close();
  }
});
