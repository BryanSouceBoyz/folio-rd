import { useState } from "react";
import { CircleCheck, History, Plus, Search, SearchX } from "lucide-react";
import { money, plain, serial, type Invoice, type State } from "../server/domain.ts";
import { Select, stamp, Status } from "./Editor.tsx";

const states: State[] = ["Aceptada", "Sin respuesta", "Rechazada", "Pendiente"];
type Props = {
  invoices: Invoice[];
  loading: boolean;
  open: (invoice: Invoice) => void;
  create: () => void;
};
export function HistoryView({ invoices, loading, open, create }: Props) {
  const [search, find] = useState("");
  const [filter, select] = useState("");
  const query = plain(search).replace(/^#/, "");
  const matches = invoices.filter((inv) => {
    const text = [serial(inv.number), inv.draft.customer, inv.code ?? ""].join(" ");
    return (!filter || filter === inv.state) && plain(text).includes(query);
  });
  const accepted = matches.filter((inv) => inv.state === "Aceptada");
  const total = accepted.reduce((sum, inv) => sum + inv.amounts.total, 0);
  if (loading)
    return (
      <div className="panel" role="status">
        Cargando facturas…
      </div>
    );
  if (!invoices.length)
    return (
      <div className="panel blank">
        <div className="emptyIcon">
          <History />
        </div>
        <h2>Aún no hay facturas</h2>
        <p>Aquí aparecerán los pedidos que confirmes en este navegador.</p>
        <button className="primary" onClick={create}>
          <Plus size={18} />
          Crear factura
        </button>
      </div>
    );
  return (
    <div className="panel ledger">
      <div className="filters">
        <div className="lookup">
          <Search size={18} />
          <input
            type="search"
            aria-label="Buscar factura"
            placeholder="Cliente, número o código"
            value={search}
            onChange={(e) => find(e.target.value)}
            maxLength={100}
          />
        </div>
        <Select label="Filtrar por estado" value={filter} onChange={select}>
          <option value="">Todos los estados</option>
          {states.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </div>
      <div className="found" role="status">
        <span>
          {matches.length} de {invoices.length} {invoices.length === 1 ? "factura" : "facturas"}
        </span>
        <span>
          <CircleCheck size={16} />
          Aceptadas ({accepted.length}) <strong>{money(total)}</strong>
        </span>
      </div>
      {matches.length ? (
        <>
          <div className="columnTitles" aria-hidden="true">
            <span>Factura</span>
            <span>Cliente y fecha</span>
            <span>Estado</span>
            <span>Total</span>
          </div>
          {matches.map((inv) => (
            <button className="historyline" key={inv.id} onClick={() => open(inv)}>
              <b>#{serial(inv.number)}</b>
              <span>
                <strong>{inv.draft.customer}</strong>
                <small>
                  {stamp(inv.created)} ·{" "}
                  {inv.attempts.length === 1 ? "1 intento" : inv.attempts.length + " intentos"}
                </small>
              </span>
              <Status state={inv.state} />
              <strong>{money(inv.amounts.total)}</strong>
            </button>
          ))}
        </>
      ) : (
        <div className="noResults">
          <SearchX size={26} />
          <h2>Sin coincidencias</h2>
          <button
            className="link"
            onClick={() => {
              find("");
              select("");
            }}
          >
            Limpiar filtros
          </button>
        </div>
      )}
    </div>
  );
}
