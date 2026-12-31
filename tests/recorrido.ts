import { api } from "../server/api.ts";
import { checkDraft, type Draft, type Invoice, serial } from "../server/domain.ts";
import { openLocal } from "../server/sqlite.ts";
import { messages } from "./messages.ts";
import { strict as assert } from "node:assert";
import { pathToFileURL } from "node:url";

export async function runSet() {
  const { db, close } = openLocal();
  const session = crypto.randomUUID();
  async function call(route: string, data?: object, expected = 200) {
    const result = await api(
      new Request("http://localhost/api/" + route, {
        method: data ? "POST" : "GET",
        headers: { "content-type": "application/json", "x-folio-session": session },
        body: JSON.stringify(data),
      }),
      db,
    );
    const payload = await result.json();
    assert.equal(result.status, expected, JSON.stringify(payload));
    return payload;
  }
  const report = [];
  const expectedTotals = [826000, 590000, null, null, 384090, 424800, 531000, null];
  let serialCounter = 0;
  try {
    for (const [i, text] of messages.entries()) {
      const n = i + 1;
      const extracted = await call("extract", { text });
      const draft: Draft = extracted.draft;
      const key = crypto.randomUUID();
      const mode = n === 5 ? "timeout" : n === 6 ? "reject" : "accept";
      if (n === 3 || n === 4) {
        if (n === 3) {
          assert.equal(draft.customer, "Juan");
          assert.throws(() => checkDraft(draft));
          await call("invoices", { id: key, draft, mode }, 422);
        } else {
          assert.equal(extracted.source, "bloqueado");
          assert.equal(draft, null);
        }
        assert.equal((await call("invoices")).invoices.length, serialCounter);
        report.push({ n, text, state: "No se envió", notices: extracted.notices });
        continue;
      }
      checkDraft(draft);
      const result = await call("invoices", { id: key, draft, mode }, n === 8 ? 409 : 200);
      if (n === 8) {
        assert.equal(result.duplicate, 1);
        assert.equal((await call("invoices")).invoices.length, serialCounter);
        report.push({ n, text, state: "No se envió", duplicate: serial(result.duplicate) });
        continue;
      }
      let invoice: Invoice = result.invoice;
      const number = invoice.number;
      assert.equal(number, ++serialCounter);
      if (n === 5) {
        assert.equal(invoice.state, "Sin respuesta");
        assert.equal(invoice.code, null);
        invoice = (await call("retry", { id: key })).invoice;
      }
      if (n === 6) {
        assert.equal(invoice.state, "Rechazada");
        assert.equal(invoice.attempts[0].note, "Falta describir el servicio");
        await call("correct", { id: key, draft }, 422);
        draft.lines[0].description = "Horas de mantenimiento de motor";
        invoice = (await call("correct", { id: key, draft })).invoice;
      }
      assert.equal(invoice.number, number);
      assert.equal(invoice.id, key);
      assert.equal(invoice.state, "Aceptada");
      assert.match(invoice.code!, /^FOL-[A-F0-9]{10}$/);
      assert.equal(invoice.attempts.length, n === 5 || n === 6 ? 2 : 1);
      assert.equal(invoice.amounts.total, expectedTotals[i]);
      assert.equal(invoice.amounts.subtotal + invoice.amounts.itbis, invoice.amounts.total);
      report.push({
        n,
        text,
        number: serial(number),
        ...invoice.amounts,
        state: invoice.state,
        code: invoice.code,
        events: invoice.attempts.map((a) => a.state),
        lines: invoice.draft.lines,
      });
    }
    const { invoices } = await call("invoices");
    assert.deepEqual(
      invoices.map((inv: Invoice) => inv.number),
      [5, 4, 3, 2, 1],
    );
    return report;
  } finally {
    close();
  }
}
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(await runSet(), null, 2));
