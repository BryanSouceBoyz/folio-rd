import { fingerprint, calculate, Problem, type Draft, type Mode, type Invoice } from "./domain.ts";
import { respond } from "./service.ts";

export type SQLValue = string | number | null;
export type Statement = {
  bind(...args: SQLValue[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
};
export type DB = { prepare(sql: string): Statement };
type Row = { number: number; document: string; revision: number };
const unpack = (row: Row): Invoice => ({ ...JSON.parse(row.document), number: row.number });
const fields = "number,document,revision";

export class Ledger {
  db: DB;
  owner: string;
  constructor(db: DB, owner: string) {
    this.db = db;
    this.owner = owner;
  }
  query(sql: string, ...values: SQLValue[]) {
    return this.db.prepare(sql).bind(this.owner, ...values);
  }
  async find(id: string) {
    return this.query(
      "SELECT " + fields + " FROM invoices WHERE owner=? AND id=?",
      id,
    ).first<Row>();
  }
  async history() {
    const rows = await this.query(
      "SELECT " + fields + " FROM invoices WHERE owner=? ORDER BY number DESC LIMIT 100",
    ).all<Row>();
    return rows.results.map(unpack);
  }
  async issue(id: string, draft: Draft, mode: Mode, allowRepeat: boolean) {
    const signature = fingerprint(draft);
    const doc = {
      id,
      created: new Date().toISOString(),
      draft,
      amounts: calculate(draft),
      state: "Pendiente",
      code: null,
      attempts: [],
      mode,
    };
    // Un solo INSERT decide el número, la idempotencia y el bloqueo de duplicados.
    // Un reintento no reserva números ni crea registros auxiliares.
    const inserted = await this.query(
      "INSERT INTO invoices (owner,id,number,signature,document) " +
        "SELECT ?,?,(SELECT COALESCE(MAX(number),0)+1 FROM invoices WHERE owner=?),?,? " +
        "WHERE ?=1 OR NOT EXISTS(SELECT 1 FROM invoices WHERE owner=? AND signature=?) " +
        "ON CONFLICT(owner,id) DO NOTHING RETURNING " +
        fields,
      id,
      this.owner,
      signature,
      JSON.stringify(doc),
      allowRepeat ? 1 : 0,
      this.owner,
      signature,
    ).first<Row>();
    const row = inserted ?? (await this.find(id));
    if (!row) {
      const dup = await this.query(
        "SELECT number FROM invoices WHERE owner=? AND signature=? ORDER BY number DESC LIMIT 1",
        signature,
      ).first<{ number: number }>();
      return { duplicate: dup?.number ?? null };
    }
    const prior = unpack(row);
    if (!inserted && (fingerprint(prior.draft) !== signature || prior.mode !== mode))
      throw new Problem(
        "Ese identificador ya corresponde a otra operación. Revisa el historial.",
        409,
      );
    return { invoice: prior.state === "Pendiente" ? await this.dispatch(row) : prior };
  }
  async amend(id: string, action: "retry" | "correct", draft?: Draft) {
    const row = await this.find(id);
    if (!row) throw new Problem("No se encontró la factura.", 404);
    const prev = unpack(row);
    if (prev.state === "Aceptada") return prev;
    if (action === "retry" && prev.state !== "Sin respuesta" && prev.state !== "Pendiente")
      throw new Problem("Primero corrige la descripción rechazada.", 409);
    if (action === "correct") {
      if (prev.state !== "Rechazada" || !draft)
        throw new Problem("Esta factura no admite cambios.", 409);
      if (
        JSON.stringify(draft.lines.map((l) => l.description)) ===
        JSON.stringify(prev.draft.lines.map((l) => l.description))
      )
        throw new Problem("Cambia la descripción del servicio antes de reenviar.");
      return this.dispatch(row, draft);
    }
    return this.dispatch(row);
  }
  private async dispatch(row: Row, correction?: Draft): Promise<Invoice> {
    const prev = unpack(row);
    const draft = correction ?? prev.draft;
    if (prev.attempts.length >= 20) throw new Problem("Se alcanzó el límite de intentos.", 409);
    // El código es estable incluso si la misma solicitud llega por dos pestañas.
    const code = "FOL-" + prev.id.replaceAll("-", "").slice(0, 10).toUpperCase();
    const answer = respond(prev.mode, draft, prev.attempts, code);
    const next = { ...prev, draft, amounts: calculate(draft), ...answer };
    const saved = await this.db
      .prepare(
        "UPDATE invoices SET document=?,signature=?,revision=revision+1 WHERE owner=? AND id=? AND revision=? RETURNING " +
          fields,
      )
      .bind(JSON.stringify(next), fingerprint(draft), this.owner, prev.id, row.revision)
      .first<Row>();
    const fresh = saved ?? (await this.find(prev.id));
    if (!fresh) throw new Problem("No se encontró la operación.", 404);
    return unpack(fresh);
  }
}
