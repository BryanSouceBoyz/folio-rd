import {
  ChevronDown,
  FileText,
  FlaskConical,
  Info,
  MessageSquareText,
  NotebookTabs,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import type { Mode } from "../server/domain.ts";
import { examples } from "./examples.ts";
import { Select } from "./Editor.tsx";

type Input = {
  text: string;
  mode: Mode;
  busy: boolean;
  ready: boolean;
  change: (value: string) => void;
  simulate: (mode: Mode) => void;
  prepare: () => void;
};

export function Order({ text, mode, busy, ready, change, simulate, prepare }: Input) {
  return (
    <div className="panel order">
      <div className="panelHeading">
        <h2>
          <MessageSquareText />
          Pedido del cliente
        </h2>
        <label className="pick">
          <NotebookTabs size={16} />
          Ejemplos
          <ChevronDown size={15} />
          <select
            value=""
            disabled={busy}
            aria-label="Cargar ejemplo"
            onChange={(e) => {
              const sample = examples[Number(e.target.value)];
              if (sample) {
                change(sample.text);
                simulate(sample.mode);
              }
            }}
          >
            <option value="" disabled>
              Elegir un pedido de prueba
            </option>
            {examples.map(({ title }, i) => (
              <option key={title} value={i}>
                {title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <textarea
        value={text}
        maxLength={1500}
        aria-label="Pedido del cliente"
        placeholder="Ej. Factúrale a Ana 2 lámparas a RD$850 cada una, más ITBIS."
        disabled={busy}
        onChange={(e) => change(e.target.value)}
      />
      <div className="underInput">
        <span>Usa solo datos ficticios</span>
        <span>{text.length} / 1500</span>
      </div>
      <div className="simulation">
        <label>
          <span>
            <FlaskConical size={16} />
            Respuesta al enviar
          </span>
          <Select
            label="Respuesta al enviar"
            value={mode}
            disabled={busy}
            onChange={(m) => simulate(m as Mode)}
          >
            <option value="accept">Aceptada</option>
            <option value="timeout">Sin respuesta al primer intento</option>
            <option value="reject">Rechazo por falta de descripción</option>
          </Select>
        </label>
        <p className="helper">
          <Info size={16} />
          {mode === "timeout"
            ? "Podrás reintentar sin crear otra factura."
            : mode === "reject"
              ? "El servicio pedirá una descripción más precisa."
              : "El servicio simulado devolverá un código de confirmación."}
        </p>
      </div>
      {ready ? (
        <div className="reviewHint">
          <ShieldCheck size={19} />
          Revisa el borrador. Si cambias el mensaje, tendrás que volver a prepararlo.
        </div>
      ) : (
        <button className="primary wide" disabled={!text.trim() || busy} onClick={prepare}>
          <FileText size={18} />
          {busy ? "Preparando…" : "Preparar borrador"}
        </button>
      )}
    </div>
  );
}
export function Blank({ blocked }: { blocked: boolean }) {
  return (
    <div className={"panel blank previewBlank" + (blocked ? " blocked" : "")}>
      <div className="stub" aria-hidden="true">
        <ReceiptText size={23} />
        <i />
        <i />
        <i />
        <i />
      </div>
      <h2>{blocked ? "Revisa el mensaje" : "Vista previa de la factura"}</h2>
      <p>
        {blocked
          ? "Escribe únicamente los datos del pedido y vuelve a preparar el borrador."
          : "Aquí podrás editar los productos y comprobar el total antes de confirmar."}
      </p>
    </div>
  );
}
