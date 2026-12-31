export type Line = { description: string; quantity: number; unitCents: number };
export type Tax = "extra" | "included" | "unknown";
export type Draft = { customer: string; lines: Line[]; tax: Tax; discountBp: number };
export type Mode = "accept" | "timeout" | "reject";
export type State = "Pendiente" | "Aceptada" | "Sin respuesta" | "Rechazada";
export type Attempt = { state: State; at: string; note: string };
export type Invoice = {
  id: string;
  number: number;
  created: string;
  draft: Draft;
  amounts: ReturnType<typeof calculate>;
  state: State;
  code: string | null;
  attempts: Attempt[];
  mode: Mode;
};
export type Extraction = {
  draft: Draft | null;
  notices: string[];
  source: "local" | "ia" | "bloqueado";
};
export class Problem extends Error {
  status: number;
  constructor(message: string, status = 422) {
    super(message);
    this.status = status;
  }
}
export const plain = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");
export const serial = (n: number) => String(n).padStart(4, "0");
const formatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export const money = (cents: number) => "RD$" + formatter.format(cents / 100);

export function checkDraft(d: Draft): Draft {
  if (typeof d?.customer !== "string" || !d.customer.trim() || d.customer.length > 100)
    throw new Problem("Indica el nombre del cliente.");
  if (!["extra", "included"].includes(d.tax))
    throw new Problem("Indica si el precio incluye el ITBIS.");
  if (!Number.isInteger(d.discountBp) || d.discountBp < 0 || d.discountBp >= 10000)
    throw new Problem("El descuento debe estar entre 0 y 99.99 %.");
  if (!Array.isArray(d.lines) || !d.lines.length || d.lines.length > 25)
    throw new Problem("Agrega entre 1 y 25 conceptos.");
  const lines = d.lines.map((line) => {
    if (
      typeof line?.description !== "string" ||
      !line.description.trim() ||
      line.description.length > 140
    )
      throw new Problem("Describe cada producto o servicio.");
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 10000)
      throw new Problem("La cantidad debe ser un entero entre 1 y 10,000.");
    if (!Number.isSafeInteger(line.unitCents) || line.unitCents <= 0 || line.unitCents > 999999999)
      throw new Problem("Usa precios positivos de hasta RD$9,999,999.99 con máximo dos decimales.");
    return {
      description: line.description.trim(),
      quantity: line.quantity,
      unitCents: line.unitCents,
    };
  });
  const clean = { customer: d.customer.trim(), lines, discountBp: d.discountBp, tax: d.tax };
  if (calculate(clean).total <= 0) throw new Problem("El total debe ser mayor que cero.");
  return clean;
}

// Cada operación se redondea a centavos. Nunca se suman importes en punto flotante.
function ratio(cents: number, times: number, by: number) {
  return Number((BigInt(cents) * BigInt(times) + BigInt(by / 2)) / BigInt(by));
}
export function calculate(d: Draft) {
  const gross = d.lines.reduce((s, l) => s + l.unitCents * l.quantity, 0);
  const discount = ratio(gross, d.discountBp, 10000);
  const amount = gross - discount;
  const included = d.tax === "included";
  const subtotal = included ? ratio(amount, 100, 118) : amount;
  const itbis = included ? amount - subtotal : ratio(subtotal, 18, 100);
  return { gross, discount, subtotal, itbis, total: subtotal + itbis };
}
export function fingerprint(d: Draft) {
  const lines = d.lines
    .map((l) => JSON.stringify([plain(l.description), l.quantity, l.unitCents]))
    .sort();
  return JSON.stringify([plain(d.customer), lines, d.tax, d.discountBp]);
}
