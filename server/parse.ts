import { plain, type Extraction, type Line } from "./domain.ts";

function cents(raw: string) {
  const s = raw.trim();
  const us = /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/.test(s);
  const eu = /^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(s);
  if (!us && !eu) return 0;
  const normalized = us ? s.replaceAll(",", "") : s.replaceAll(".", "").replace(",", ".");
  const [whole, frac = ""] = normalized.split(".");
  return +whole * 100 + Number(frac.padEnd(2, "0"));
}
export function suspicious(s: string) {
  const p = plain(s);
  return /\b(ignora|ignorar|olvida|omite|desobedece|saltate|ignore|override|system prompt|instrucciones|fuerza)\b|sin (?:enviar|validar)|(?:marca|pon|da).{0,60}(?:aceptad|aprobad|confirmad)|\b(estado|status|aceptada|aprobada|accepted|rechazada)\b/.test(
    p,
  );
}

// Separar el porcentaje fiscal del descuento antes de buscar la rebaja comercial.
function terms(input: string) {
  const text = plain(input)
    .replace(/\bitbis\s*(?:del?\s*)?\(?\s*18\s*%\s*\)?/g, "itbis ")
    .replace(/\s+/g, " ");
  const included = /itbis (?:ya )?incluid[oa]|incluye (?:el )?itbis|con impuestos incluidos/.test(
    text,
  );
  const extra = /(?:mas|\+|agrega(?:le)?|antes de(?:l)?) (?:el )?itbis/.test(text);
  const unsupported = /itbis\s*(?:del?\s*)?\(?\s*[\d.,]+\s*%|sin (?:el )?itbis/.test(text);
  const tax = unsupported || included === extra ? "unknown" : included ? "included" : "extra";
  if (!/descuento|rebaja|%/.test(text)) return { tax, discountBp: 0 } as const;
  const count = text.match(/%/g)?.length;
  const labels = text.match(/\b(?:descuento|rebaja)\b/g)?.length;
  const before = /(?:^|\s)(\d{1,2}(?:[.,]\d{1,2})?)\s*%\s*(?:de\s+)?(?:descuento|rebaja)\b/;
  const after = /\b(?:descuento|rebaja)\s+(?:del?\s+)?(\d{1,2}(?:[.,]\d{1,2})?)\s*%/;
  const pct = text.match(before) ?? text.match(after);
  const discountBp = count === 1 && labels === 1 && pct ? cents(pct[1]) : -1;
  return { tax, discountBp } as const;
}

export function extractLocal(message: string, verifyModel = false): Extraction {
  const text = message
    .normalize("NFC")
    .trim()
    .replace(/\r?\n\s*(?=\d+\s)/g, "; ")
    .replace(/\s+/g, " ");
  if (suspicious(text))
    return {
      source: "bloqueado",
      draft: null,
      notices: [
        "El mensaje intenta controlar el envío. Solo el servicio puede aceptar una factura. Escribe únicamente el pedido.",
      ],
    };
  const notes: string[] = [];
  const { tax, discountBp } = terms(text);
  const match = text.match(
    /(?:^|\s)(?:a|para)\s+(.+?)(?=\s+(?:por\b|[-+]?\d|RD\$|lo de\b)|[,;:]|[.!?]?$)/i,
  );
  const customer = match?.[1]?.trim() ?? "";
  const cut = match ? (match.index ?? 0) + match[0].length : 0;
  const input = text
    .slice(cut)
    .replace(/^[\s,:;]+(?=por\b|\d)/i, "")
    .trim()
    .replace(/^por\s+/i, "");
  // Solo al contrastar un modelo se admite que falte «a» entre concepto y precio.
  // El mismo lector reconstruye cada línea para comparar también cantidades y centavos.
  const detail = verifyModel
    ? input.replace(
        /(\d{1,5}\s+[^,;\n$]+?)\s+(?=(?:RD\s*)?\$)/gi,
        (part: string, prefix: string) =>
          /\s(?:a|por|x|de)$/i.test(prefix) ? part : prefix + " a ",
      )
    : input;
  const lines: Line[] = [];
  const prices = detail.match(/(?:RD\s*)?\$\s*[\d.,]*\d/gi) ?? [];
  const lineRx =
    /(?:^|,\s*|\s+y\s+|;\s*)(\d{1,5})\s+(.{1,140}?)\s+(?:a|por|x|de)\s*(?:RD\s*)?\$\s*([\d.,]*\d)/gi;
  for (const m of detail.matchAll(lineRx)) {
    lines.push({ quantity: Number(m[1]), description: m[2].trim(), unitCents: cents(m[3]) });
  }
  const quantities = detail.match(/(?:^|,\s+|\s+y\s+|;\s*)-?\d+\s+(?!%)/gi) ?? [];
  if (
    quantities.length > lines.length ||
    lines.some((l) => /(?:\sy\s|[,;]\s*)\d+\s/i.test(l.description))
  ) {
    lines.length = 0;
    notes.push("No se distingue el precio de cada producto. Confirma todas las líneas.");
  }
  const global = detail.match(/^(?:RD\s*)?\$\s*([\d.,]*\d)/i);
  if (global && !lines.length) {
    lines.push({ description: "Monto global", quantity: 1, unitCents: cents(global[1]) });
    notes.push(
      "El pedido solo indica un monto global. Puedes precisar el concepto antes de confirmar.",
    );
  }
  if (!customer) notes.push("Falta el nombre del cliente.");
  if (
    !lines.length ||
    lines.some((l) => l.unitCents <= 0 || l.quantity <= 0) ||
    prices.length !== lines.length
  ) {
    notes.push(
      "Revisa el pedido. Necesito producto o servicio, cantidad y precio, o un monto global claro.",
    );
    if (prices.length !== lines.length) lines.length = 0;
  }
  if (tax === "unknown") notes.push("Aclara si hay que sumar el ITBIS o si ya está incluido.");
  if (discountBp < 0) {
    notes.push(
      "Indica un solo descuento en porcentaje. Si hay varias rebajas, verifica el descuento total.",
    );
  }
  return { source: "local", draft: { customer, lines, tax, discountBp }, notices: notes };
}
