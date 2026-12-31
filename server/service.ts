import { plain, type Invoice, type Mode, type Draft, type Attempt } from "./domain.ts";

// El servicio simulado nunca interpreta instrucciones dentro del pedido.
export function respond(mode: Mode, draft: Draft, prior: Attempt[], code: string) {
  let state: Invoice["state"] = "Aceptada";
  let note = "El servicio confirmó la recepción.";
  if (mode === "timeout" && prior.length === 0) {
    state = "Sin respuesta";
    note = "El servicio no respondió. Reintenta con el mismo número.";
  } else if (
    mode === "reject" &&
    (!prior.length ||
      draft.lines.some((l) => /^(?:horas? de )?servicios?$/.test(plain(l.description))))
  ) {
    state = "Rechazada";
    note = "Falta describir el servicio";
  }
  return {
    state,
    code: state === "Aceptada" ? code : null,
    attempts: [...prior, { state, note, at: new Date().toISOString() }],
  };
}
