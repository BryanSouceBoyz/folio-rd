import { useState, useEffect, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  CircleCheck,
  Clock3,
  FileText,
  ListPlus,
  Calculator,
  Plus,
  Printer,
  RefreshCw,
  Send,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  calculate,
  checkDraft,
  money,
  serial,
  type Draft,
  type Invoice,
  type Line,
  type State,
} from "../server/domain.ts";

export const stamp = (iso: string) =>
  new Date(iso).toLocaleString("es-DO", {
    timeZone: "America/Santo_Domingo",
    year: "numeric",
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
export function Status({ state }: { state: State }) {
  const C = state === "Aceptada" ? CircleCheck : state === "Rechazada" ? XCircle : Clock3;
  return (
    <span
      className={"badge " + (state === "Aceptada" ? "ok" : state === "Rechazada" ? "bad" : "wait")}
    >
      <C size={16} />
      {state}
    </span>
  );
}
export function Select({
  value,
  onChange,
  children,
  label,
  disabled,
}: {
  disabled?: boolean;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
  label: string;
}) {
  return (
    <div className="select">
      <select
        disabled={disabled}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {children}
      </select>
      <ChevronDown size={18} />
    </div>
  );
}
function Numeric({
  value,
  change,
  label,
  integer = false,
}: {
  value: number;
  change: (n: number) => void;
  label: string;
  integer?: boolean;
}) {
  const [active, setActive] = useState(false);
  const show = (v: number) =>
    v < 0 || !Number.isFinite(v) ? "" : integer ? String(v) : (v / 100).toFixed(2);
  const [input, update] = useState(show(value));
  useEffect(() => {
    if (!active) update(show(value));
  }, [value, active]);
  function type(raw: string) {
    update(raw);
    const s = raw.replace(",", ".");
    if (!(integer ? /^\d{1,5}$/ : /^\d{1,7}(?:\.\d{0,2})?$/).test(s)) {
      change(-1);
      return;
    }
    const [a, b = ""] = s.split(".");
    change(integer ? Number(a) : Number(a) * 100 + Number(b.padEnd(2, "0")));
  }
  return (
    <input
      type="text"
      aria-label={label}
      aria-invalid={value < 0}
      className="num"
      value={input}
      inputMode={integer ? "numeric" : "decimal"}
      onFocus={(e) => {
        setActive(true);
        e.target.select();
      }}
      onChange={(e) => type(e.target.value)}
      onBlur={() => setActive(false)}
      placeholder={integer ? "1" : "0.00"}
    />
  );
}
export function Totals({ draft }: { draft: Draft }) {
  const amounts = calculate(draft);
  const net = amounts.gross - amounts.discount;
  return (
    <div className="totals">
      {amounts.discount > 0 && (
        <>
          <div className="pair">
            <span>Importe original</span>
            <b>{money(amounts.gross)}</b>
          </div>
          <div className="pair">
            <span>Descuento ({draft.discountBp / 100} %)</span>
            <b>−{money(amounts.discount)}</b>
          </div>
        </>
      )}
      <div className="pair">
        <span>Subtotal</span>
        <b>{money(amounts.subtotal)}</b>
      </div>
      <div className="pair">
        <span>ITBIS (18 %) {draft.tax === "included" ? "incluido" : ""}</span>
        <b>{money(amounts.itbis)}</b>
      </div>
      <div className="pair last">
        <span>Total</span>
        <b>{money(amounts.total)}</b>
      </div>
      <details className="math">
        <summary>
          <Calculator size={16} />
          Cómo se calculó
          <ChevronDown size={16} />
        </summary>
        <div>
          <p>Importe de los productos o servicios</p>
          {draft.lines.map((line, i) => (
            <p key={i}>
              {line.quantity} × {money(line.unitCents)} ={" "}
              <strong>{money(line.quantity * line.unitCents)}</strong>
            </p>
          ))}
          {amounts.discount > 0 && (
            <p>
              Después del descuento de {draft.discountBp / 100} %<br />
              {money(amounts.gross)} − {money(amounts.discount)} = <strong>{money(net)}</strong>
            </p>
          )}
          {draft.tax === "included" ? (
            <>
              <p>El precio ya incluye el ITBIS. Para separar la base dividimos entre 1.18.</p>
              <p>
                {money(net)} ÷ 1.18 = <strong>{money(amounts.subtotal)}</strong>
              </p>
              <p>
                ITBIS = {money(net)} − {money(amounts.subtotal)} ={" "}
                <strong>{money(amounts.itbis)}</strong>
              </p>
            </>
          ) : (
            <p>
              ITBIS = {money(net)} × 18 % = <strong>{money(amounts.itbis)}</strong>
            </p>
          )}
          <p>
            Total = {money(amounts.subtotal)} + {money(amounts.itbis)} ={" "}
            <strong>{money(amounts.total)}</strong>
          </p>
        </div>
      </details>
    </div>
  );
}

export function Editor({
  draft,
  setDraft,
  submit,
  busy,
  correction,
  duplicate,
  cancel,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  submit: (confirmed: boolean) => void;
  busy: boolean;
  correction?: Invoice;
  duplicate: number | null;
  cancel: () => void;
}) {
  function change(i: number, p: Partial<Line>) {
    setDraft({ ...draft, lines: draft.lines.map((l, k) => (k === i ? { ...l, ...p } : l)) });
  }
  let issue = "";
  try {
    checkDraft(draft);
  } catch (e) {
    issue = (e as Error).message;
  }
  if (
    correction &&
    JSON.stringify(draft.lines.map((l) => l.description.trim())) ===
      JSON.stringify(correction.draft.lines.map((l) => l.description))
  )
    issue = "Cambia la descripción del servicio para reenviar.";
  return (
    <div className="sheet panel">
      <div className="panelHeading">
        <h2>
          <FileText />
          {correction ? "Corregir factura #" + serial(correction.number) : "Borrador"}
        </h2>
        {correction ? <Status state={correction.state} /> : <span className="tag">Editable</span>}
      </div>
      {correction && (
        <div className="notice rose">
          <AlertTriangle />
          {correction.attempts.at(-1)?.note}
        </div>
      )}
      <fieldset disabled={busy}>
        <label>
          Cliente
          <input
            placeholder="Nombre o razón social"
            maxLength={100}
            value={draft.customer}
            onChange={(e) => setDraft({ ...draft, customer: e.target.value })}
          />
        </label>
        <div className="lineLabels">
          <span>Concepto</span>
          <span>Cant.</span>
          <span>Precio (RD$)</span>
        </div>
        {draft.lines.map((line, i) => (
          <div key={i} className="line">
            <label>
              <span>Concepto</span>
              <input
                aria-label={"Concepto " + (i + 1)}
                value={line.description}
                placeholder="Producto o servicio"
                maxLength={140}
                onChange={(e) => change(i, { description: e.target.value })}
              />
            </label>
            <label>
              <span>Cantidad</span>
              <Numeric
                value={line.quantity}
                label={"Cantidad " + (i + 1)}
                integer
                change={(n) => change(i, { quantity: n })}
              />
            </label>
            <label>
              <span>Precio (RD$)</span>
              <Numeric
                value={line.unitCents}
                label={"Precio " + (i + 1)}
                change={(n) => change(i, { unitCents: n })}
              />
            </label>
            <button
              title="Eliminar concepto"
              aria-label={"Eliminar concepto " + (i + 1)}
              className="quiet"
              onClick={() => setDraft({ ...draft, lines: draft.lines.filter((_, k) => k !== i) })}
            >
              <Trash2 size={17} />
            </button>
          </div>
        ))}
        <button
          className="link"
          disabled={draft.lines.length >= 25}
          onClick={() =>
            setDraft({
              ...draft,
              lines: [...draft.lines, { description: "", quantity: 1, unitCents: -1 }],
            })
          }
        >
          <ListPlus size={18} />
          Agregar concepto
        </button>
        <div className="split">
          <label>
            Impuesto
            <Select
              label="Impuesto"
              value={draft.tax}
              onChange={(tax) => setDraft({ ...draft, tax: tax as Draft["tax"] })}
            >
              <option value="unknown" disabled>
                Por definir
              </option>
              <option value="extra">Sumar ITBIS (18 %)</option>
              <option value="included">ITBIS incluido</option>
            </Select>
          </label>
          <label>
            Descuento (%)
            <Numeric
              label="Descuento (%)"
              value={draft.discountBp}
              change={(n) => setDraft({ ...draft, discountBp: n })}
            />
          </label>
        </div>
      </fieldset>
      {issue ? (
        <div className="notice">
          <AlertTriangle />
          {issue}
        </div>
      ) : (
        <Totals draft={draft} />
      )}
      {duplicate !== null ? (
        <div className="confirmRepeat" role="alert">
          <h3>Este pedido coincide con la factura #{serial(duplicate)}</h3>
          <p>
            Si es la misma venta, conserva la factura anterior. Solo crea otra si se trata de una
            compra distinta.
          </p>
          <div className="buttonRow">
            <button className="primary" disabled={busy} onClick={cancel}>
              <Check size={18} />
              Conservar la anterior
            </button>
            <button className="outline" disabled={busy} onClick={() => submit(true)}>
              Es otra venta
            </button>
          </div>
        </div>
      ) : (
        <button className="primary wide" disabled={busy || !!issue} onClick={() => submit(false)}>
          <Send size={17} />
          {busy ? "Procesando…" : correction ? "Guardar y reenviar" : "Confirmar y enviar"}
        </button>
      )}
    </div>
  );
}
export function Result({
  inv, busy, retry, reset,
}: {
  inv: Invoice;
  busy: boolean;
  retry: () => void;
  reset: () => void;
}) {
  return (
    <div className="sheet panel result">
      <div className="panelHeading">
        <h2>
          <FileText />
          Factura #{serial(inv.number)}
        </h2>
        <Status state={inv.state} />
      </div>
      <div className="pair customer">
        <h3>{inv.draft.customer}</h3>
        <span>{stamp(inv.created)}</span>
      </div>
      {inv.draft.lines.map((l, i) => (
        <div key={i} className="pair item">
          <span>
            {l.quantity} × {l.description}
            <small>{money(l.unitCents)} por unidad</small>
          </span>
          <b>{money(l.unitCents * l.quantity)}</b>
        </div>
      ))}
      <Totals draft={inv.draft} />
      {inv.code ? (
        <div className="notice green">
          <CircleCheck />
          <div>
            Confirmación del servicio<strong className="code">{inv.code}</strong>
          </div>
        </div>
      ) : (
        <div className="notice">
          <Clock3 />
          {inv.attempts.at(-1)?.note || "Pendiente de envío."}
        </div>
      )}
      <div className="buttonRow">
        {inv.state !== "Aceptada" && (
          <button className="primary" disabled={busy} onClick={retry}>
            <RefreshCw size={17} />
            {busy ? "Reintentando…" : "Reintentar envío"}
          </button>
        )}
        {inv.code && (
          <button className="primary mobileReset" onClick={reset}>
            <Plus size={18} />
            Nueva factura
          </button>
        )}
        {inv.code && (
          <button className="outline" onClick={() => window.print()}>
            <Printer size={18} />
            Imprimir o guardar PDF
          </button>
        )}
      </div>
      <small className="disclaimer">Folio · Comprobante de prueba sin validez fiscal.</small>
    </div>
  );
}
