import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  AlertTriangle,
  CircleCheck,
  FlaskConical,
  FilePlus2,
  History,
  Info,
  Plus,
  ReceiptText,
  X,
} from "lucide-react";
import { Home, Brand } from "./Home.tsx";
import { Editor, Result, Status, stamp } from "./Editor.tsx";
import { Order, Blank } from "./Order.tsx";
import { HistoryView } from "./History.tsx";
import { call } from "./http.ts";
import { serial, type Draft, type Invoice, type Mode, type Extraction } from "../server/domain.ts";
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
  const [loading, load] = useState(true);
  const panel = useRef<HTMLDivElement>(null);
  const lock = useRef(false);
  useEffect(() => {
    const handler = () => {
      setView(route());
      if (route() === "history") load(true);
      fail("");
      tell("");
      if (!["#dudas", "#como"].includes(location.hash)) window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);
  useEffect(() => {
    if (view !== "history" || busy) return;
    let active = true;
    load(true);
    list([]);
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
        panel.current?.scrollIntoView({ block: "start", behavior: "auto" });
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
      window.scrollTo({ top: 0, behavior: "auto" });
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function prepare(order = text) {
    run(async () => {
      const res: Extraction = await call("extract", { text: order });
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
  if (view === "home")
    return (
      <Home
        start={(order) => {
          reset(order);
          if (order) prepare(order);
        }}
      />
    );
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
          <span className="demo">
            <FlaskConical size={16} /> Entorno de prueba
          </span>
        </header>
      </div>
      <section className="shell editor">
        <div className={view === "new" && invoice?.code ? "editorhead hasResult" : "editorhead"}>
          <div>
            <h1>
              {view === "history" ? "Historial" : invoice ? "Detalle de factura" : "Nueva factura"}
            </h1>
            <p>
              {view === "history"
                ? "Consulta hasta 100 facturas recientes de este navegador."
                : invoice
                  ? "Consulta el resultado del envío simulado."
                  : "Prepara el borrador y revisa los importes antes de enviar."}
            </p>
          </div>
          {(view === "history" || invoice || analysis || text) && (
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
          !error && (
            <HistoryView
              invoices={history}
              loading={loading || busy}
              create={() => reset()}
              open={(inv) => {
                setText("");
                show(inv);
                location.hash = "nueva";
              }}
            />
          )
        ) : (
          <div className="columns">
            <div className="inputcol">
              {!invoice ? (
                <Order
                  text={text}
                  mode={mode}
                  busy={busy}
                  ready={!!draft}
                  change={updateMessage}
                  simulate={(m) => {
                    setMode(m);
                    warn(null);
                  }}
                  prepare={() => prepare()}
                />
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
                  <div className="activity">
                    <h3>Historial de envío</h3>
                    {invoice.attempts.map((attempt, i) => (
                      <div key={i}>
                        <strong>
                          Intento {i + 1} · {attempt.state}
                        </strong>
                        <small>{stamp(attempt.at)}</small>
                        <p>{attempt.note}</p>
                      </div>
                    ))}
                  </div>
                  <a href="#historial" className="link">
                    <History size={17} />
                    Consultar historial
                  </a>
                </div>
              )}
            </div>
            <div ref={panel} className="papercol" aria-live="polite">
              {analysis && !draft && (
                <div className="notice rose" role="alert">
                  <Info />
                  {analysis.notices.join(" ")}
                </div>
              )}
              {analysis && draft && (
                <div className="origin">
                  <span>
                    {analysis.source === "ia"
                      ? "Propuesta de IA verificada"
                      : "Extracción local · IA simulada"}
                  </span>
                  {analysis.notices.length > 0 && (
                    <details open={draft === analysis.draft}>
                      <summary>Observaciones del pedido original</summary>
                      <div>
                        {analysis.notices.map((n) => (
                          <p key={n}>{n}</p>
                        ))}
                      </div>
                    </details>
                  )}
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
                <Blank blocked={!!analysis} />
              )}
            </div>
          </div>
        )}
        <div className="editorfoot">
          Folio · Pesos dominicanos (RD$) · Simulación sin validez fiscal
        </div>
      </section>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
