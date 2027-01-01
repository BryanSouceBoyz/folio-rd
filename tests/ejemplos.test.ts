import { test } from "node:test";
import assert from "node:assert/strict";
import { examples } from "../web/examples.ts";
import { calculate, checkDraft, Problem } from "../server/domain.ts";
import { extractLocal } from "../server/parse.ts";
import { Ledger } from "../server/db.ts";
import { openLocal } from "../server/sqlite.ts";
import { messages } from "./messages.ts";

test("La portada usa los importes calculados con los pedidos originales", () => {
  const expected = [
    { position: 0, subtotal: 700000, itbis: 126000, total: 826000 },
    { position: 1, subtotal: 500000, itbis: 90000, total: 590000 },
    { position: 6, subtotal: 450000, itbis: 81000, total: 531000 },
  ];
  for (const [i, sample] of examples.slice(0, 3).entries()) {
    const e = expected[i];
    assert.equal(sample.text, messages[e.position]);
    const amounts = calculate(checkDraft(extractLocal(sample.text).draft!));
    assert.equal(amounts.subtotal, e.subtotal);
    assert.equal(amounts.itbis, e.itbis);
    assert.equal(amounts.total, e.total);
  }
});

test("El ejemplo incompleto no se puede confirmar y los decimales con coma sí", () => {
  const incomplete = examples.find((e) => e.title === "Faltan datos")!;
  assert.equal(incomplete.text, messages[2]);
  assert.throws(() => checkDraft(extractLocal(incomplete.text).draft!), Problem);
  const extra = examples.find((e) => e.title === "Decimales con coma")!;
  assert.equal(calculate(checkDraft(extractLocal(extra.text).draft!)).total, 295118);
});

test("Los ejemplos de incidencias activan el simulador y conservan el número original", async () => {
  const { db, close } = openLocal();
  try {
    const ledger = new Ledger(db, crypto.randomUUID());
    for (const i of [4, 5]) {
      const example = examples.find((e) => e.text === messages[i])!;
      const draft = checkDraft(extractLocal(example.text).draft!);
      const id = crypto.randomUUID();
      const first = (await ledger.issue(id, draft, example.mode, false)).invoice!;
      assert.equal(first.state, i === 4 ? "Sin respuesta" : "Rechazada");
      if (i === 5) draft.lines[0].description = "Horas de mantenimiento de motor";
      const last = i === 4
        ? await ledger.amend(id, "retry")
        : await ledger.amend(id, "correct", draft);
      assert.equal(last.state, "Aceptada");
      assert.equal(last.number, first.number);
      assert.equal(last.attempts.length, 2);
      assert.equal(last.amounts.total, first.amounts.total);
    }
    assert.equal((await ledger.history()).length, 2);
  } finally {
    close();
  }
});
