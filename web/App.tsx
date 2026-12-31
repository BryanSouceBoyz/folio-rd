import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  AlertTriangle,
  CircleCheck,
  CopyPlus,
  FilePlus2,
  History,
  Info,
  MessageSquareText,
  Plus,
  ReceiptText,
  Sparkles,
  X,
} from "lucide-react";
import { Home, Brand } from "./Home.tsx";
import { Editor, Result, Select, Status, stamp } from "./Editor.tsx";
import { call } from "./http.ts";
import {
  money,
  serial,
  type Draft,
  type Invoice,
  type Mode,
  type Extraction,
} from "../server/domain.ts";
import "./style.css";

function route() {
  return location.hash === "#nueva" ? "new" : location.hash === "#historial" ? "history" : "home";
}
function App() {
  const [view, setView] = useState(route);
  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode>("accept");
  const [analysis, analyze] = useState<Extraction | null>(null);
  const [draft, edit] = useState<Draft | null>(null);
  const [id, setId] = useState("");
  const [invoice, save] = useState<Invoice | null>(null);
  const [history, list] = useState<Invoice[]>([]);
  const [duplicate, warn] = useState<number | null>(null);
  const [error, fail] = useState("");
  const [info, tell] = useState("");
  const [busy, wait] = useState(false);
  const [loading, load] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const lock = useRef(false);
  useEffect(() => {
    const handler = () => {
      setView(route());
      fail("");
      if (!["#dudas", "#como"].includes(location.hash)) window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);
  useEffect(() => {
    if (view !== "history") return;
    let active = true;
    load(true);
    call("invoices")
      .then((x) => {
        if (active) list(x.invoices);
      })
      .catch((e) => {
        if (active) fail(e.message);
      })
      .finally(() => {
        if (active) load(false);
      });
    return () => {
      active = false;
    };
  }, [view, busy]);
  function reset(order = "", notification = "") {
    if (lock.current) return;
    setText(order);
    setMode("accept");
    analyze(null);
    edit(null);
    setId("");
    save(null);
    warn(null);
    fail("");
    tell(notification);
    location.hash = "nueva";
    window.scrollTo(0, 0);
  }
  function reveal() {
    requestAnimationFrame(() => {
      if (window.innerWidth < 881 || Number(panel.current?.getBoundingClientRect().top) < 0)
        panel.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  }
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    fail("");
    tell("");
    try {
      await task();
    } catch (e) {
      fail((e as Error).message);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function prepare() {
    run(async () => {
      const res: Extraction = await call("extract", { text });
      analyze(res);
      edit(res.draft);
      setId(crypto.randomUUID());
      warn(null);
      reveal();
    });
  }
  function show(inv: Invoice) {
    save(inv);
    setId(inv.id);
    setMode(inv.mode);
    analyze(null);
    warn(null);
    edit(inv.state === "Rechazada" ? inv.draft : null);
    tell("");
    fail("");
    reveal();
  }
  function send(allowRepeat: boolean) {
    run(async () => {
      const res = await call(invoice ? "correct" : "invoices", { id, mode, draft, allowRepeat });
      if (res.duplicate) {
        warn(res.duplicate);
        return;
      }
      show(res.invoice);
    });
  }
  const retry = () => run(async () => show((await call("retry", { id })).invoice));
  function updateMessage(value: string) {
    setText(value);
    edit(null);
    analyze(null);
    warn(null);
    fail("");
    tell("");
  }
  if (view === "home") return <Home start={(order) => reset(order)} />;
  return (
    <div className="workspace">
      <div className="appBar">
        <header className="shell topbar">
          <Brand />
          <nav className="switcher">
            <a href="#nueva" aria-current={view === "new" ? "page" : undefined}>
              <FilePlus2 size={17} />
              Facturar
            </a>
            <a href="#historial" aria-current={view === "history" ? "page" : undefined}>
              <History size={17} />
              Historial
            </a>
          </nav>
          <span className="demo">Modo demo</span>
        </header>
      </div>
      <section className="shell editor">
        <div className="editorhead">
          <div>
            <h1>
              {view === "history" ? "Historial" : invoice ? "Detalle de factura" : "Nueva factura"}
            </h1>
            <p>
              {view === "history"
                ? "Últimas 100 facturas de esta sesión."
                : invoice
                  ? "Consulta el resultado del envío simulado."
                  : "Prepara un borrador y revísalo antes de enviar."}
            </p>
          </div>
          {(view === "history" || invoice || analysis) && (
            <button className="outline" disabled={busy} onClick={() => reset()}>
              {view === "history" || invoice ? (
                <>
                  <Plus size={17} />
                  Nueva factura
                </>
              ) : (
                <>
                  <X size={17} />
                  Limpiar
                </>
              )}
            </button>
          )}
        </div>
        {error && (
          <div className="notice rose" role="alert">
            <AlertTriangle />
            {error}
          </div>
        )}
        {info && (
          <div className="notice green" role="status">
            <CircleCheck />
            {info}
          </div>
        )}
        {view === "history" ? (
          <div className="panel history">
            {loading ? (
              <p>Cargando facturas…</p>
            ) : !history.length ? (
              <div className="blank">
                <div className="emptyIcon">
                  <History />
                </div>
                <h2>Aún no hay facturas</h2>
                <p>Aquí verás los envíos que confirmes.</p>
                <button className="primary" onClick={() => reset()}>
                  <Plus size={18} />
                  Crear factura
                </button>
              </div>
            ) : (
              history.map((inv) => (
                <button
                  className="historyline"
                  key={inv.id}
                  disabled={busy}
                  onClick={() => {
                    setText("");
                    show(inv);
                    location.hash = "nueva";
                  }}
                >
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
              ))
            )}
          </div>
        ) : (
          <div className="columns">
            <div className="inputcol">
              {!invoice ? (
                <div className="panel">
                  <h2>
                    <MessageSquareText />
                    Pedido del cliente
                  </h2>
                  <textarea
                    value={text}
                    maxLength={1500}
                    aria-label="Pedido del cliente"
                    placeholder="Ej. Factúrale a Ana 2 lámparas a RD$850 cada una, más ITBIS."
                    disabled={busy}
                    onChange={(e) => updateMessage(e.target.value)}
                  />
                  <div className="pair example">
                    <button
                      className="link"
                      disabled={busy}
                      onClick={() =>
                        updateMessage(
                          "Factúrale a Muebles Sol 2 sillas a RD$1,500 cada una y 1 mesa a RD$4,000, más ITBIS.",
                        )
                      }
                    >
                      <CopyPlus size={16} />
                      Usar ejemplo
                    </button>
                    <small>{text.length}/1500</small>
                  </div>
                  <button
                    disabled={!text.trim() || busy}
                    className="primary wide"
                    onClick={prepare}
                  >
                    <Sparkles size={18} />
                    {busy && !draft
                      ? "Preparando…"
                      : draft
                        ? "Volver a interpretar"
                        : "Preparar borrador"}
                  </button>
                  <p className="caption">
                    Usa datos ficticios. La extracción es local por defecto.
                  </p>
                </div>
              ) : (
                <div className="panel">
                  <h2>
                    <ReceiptText />
                    Resumen
                  </h2>
                  {text && <blockquote>{text}</blockquote>}
                  <div className="summary">
                    <span>
                      Factura <strong>#{serial(invoice.number)}</strong>
                    </span>
                    <span>
                      Intentos <strong>{invoice.attempts.length}</strong>
                    </span>
                    <span>
                      Estado <Status state={invoice.state} />
                    </span>
                  </div>
                  <a href="#historial" className="link">
                    <History size={17} />
                    Consultar historial
                  </a>
                </div>
              )}
              {!invoice && (
                <div className="panel simulator">
                  <h2>Servicio simulado</h2>
                  <label>
                    Respuesta al enviar
                    <Select
                      label="Respuesta al enviar"
                      value={mode}
                      onChange={(m) => {
                        if (!busy) {
                          setMode(m as Mode);
                          warn(null);
                        }
                      }}
                    >
                      <option value="accept">Aceptada</option>
                      <option value="timeout">Sin respuesta al primer intento</option>
                      <option value="reject">Rechazo por falta de descripción</option>
                    </Select>
                  </label>
                  <p className="helper">
                    <Info size={16} />
                    {mode === "timeout"
                      ? "Podrás reintentar sin generar otro número."
                      : mode === "reject"
                        ? "El servicio pedirá una descripción más precisa."
                        : "El servicio devolverá un código de confirmación."}
                  </p>
                </div>
              )}
            </div>
            <div ref={panel} className="papercol" aria-live="polite">
              {analysis && (
                <div className="source">
                  {analysis.source === "ia"
                    ? "Borrador generado con IA"
                    : analysis.source === "local"
                      ? "Extracción local · IA simulada"
                      : "Pedido bloqueado · No se envió"}
                </div>
              )}
              {analysis && analysis.notices.length > 0 && (
                <div className={"notice " + (!analysis.draft ? "rose" : "")}>
                  <Info />
                  <div>
                    {analysis.notices.map((t) => (
                      <div key={t}>{t}</div>
                    ))}
                  </div>
                </div>
              )}
              {draft ? (
                <Editor
                  key={id}
                  draft={draft}
                  setDraft={(d) => {
                    edit(d);
                    warn(null);
                    fail("");
                  }}
                  submit={send}
                  busy={busy}
                  correction={invoice ?? undefined}
                  duplicate={duplicate}
                  cancel={() =>
                    reset(
                      "",
                      "Se conservó la factura #" + serial(duplicate!) + ". No se envió una copia.",
                    )
                  }
                />
              ) : invoice ? (
                <Result inv={invoice} retry={retry} busy={busy} reset={() => reset()} />
              ) : (
                <div className="panel blank">
                  <div className="emptyIcon">
                    <ReceiptText size={42} />
                  </div>
                  <h2>{analysis ? "Escribe un pedido válido" : "Aquí aparecerá tu borrador"}</h2>
                  <p>
                    Verás el cliente, los productos y el ITBIS. Puedes corregir los datos antes de
                    confirmar.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
        <div className="editorfoot">
          Folio · Facturación de prueba en RD$ · Sin conexión a la DGII
        </div>
      </section>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
