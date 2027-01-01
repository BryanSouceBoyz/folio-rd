import { useState } from "react";
import {
  CheckCheck,
  ChevronDown,
  CircleCheck,
  FilePenLine,
  History,
  ListChecks,
  MessageCircle,
  MessageSquareText,
  Plus,
  ReceiptText,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { calculate, money } from "../server/domain.ts";
import { extractLocal } from "../server/parse.ts";
import { examples } from "./examples.ts";
import "./home.css";

export function Brand() {
  return (
    <a className="brand" href="#inicio" aria-label="Folio, inicio">
      <img width="37" height="37" alt="" src="/marca.svg" />
      Folio
    </a>
  );
}

const features = [
  {
    Icon: MessageSquareText,
    title: "Pega el pedido",
    text: "Folio identifica al cliente, las cantidades y los precios en su mensaje.",
  },
  {
    Icon: SlidersHorizontal,
    title: "Revisa cada importe",
    text: "Ajusta precios y descuentos. Elige si el ITBIS se suma o ya está incluido.",
  },
  {
    Icon: History,
    title: "Sigue cada envío",
    text: "Corrige rechazos o reintenta sin duplicar la factura original.",
  },
];
const questions = [
  [
    "¿Qué debe incluir el mensaje?",
    "Indica para quién es la factura, qué compró, las cantidades y el precio en RD$. Especifica si el ITBIS se suma o viene incluido. Si falta información, puedes completarla en el borrador.",
  ],
  [
    "¿Cómo reconoce los pedidos?",
    "Esta versión simula la extracción con reglas locales. Puedes revisar cada dato antes de confirmar. El proyecto incluye una conexión opcional a un modelo de IA, desactivada en esta demostración.",
  ],
  [
    "¿Las facturas tienen validez fiscal?",
    "Los envíos se hacen a un servicio simulado. El número y la confirmación son de prueba y no tienen validez ante la DGII. Usa únicamente datos ficticios.",
  ],
  [
    "¿Dónde se guardan mis facturas?",
    "Se guardan en una base de datos. Abre el historial desde el mismo navegador para ver las 100 más recientes. Si borras sus datos o cierras una sesión privada, perderás el acceso a ese historial.",
  ],
];

function Sample({ index }: { index: number }) {
  const sample = examples[index];
  const draft = extractLocal(sample.text).draft!;
  const amounts = calculate(draft);
  return (
    <>
      <div className="chat">
        <div className="chatMeta">
          <MessageCircle size={16} />
          Pedido recibido
          <CheckCheck size={19} />
        </div>
        {sample.text}
      </div>
      <div className="ticket">
        <div className="ticketTop">
          <span className="ticketIcon">
            <ReceiptText size={22} />
          </span>
          <div>
            <small>Factura de ejemplo</small>
            <strong>{draft.customer}</strong>
          </div>
          <span className="badge ok">
            <CircleCheck size={15} />
            Aceptada
          </span>
        </div>
        <div className="ticketLines">
          {draft.lines.map((item, i) => (
            <div className="pair" key={i}>
              <span>
                <b>{item.quantity} ×</b> {item.description}
              </span>
              <strong>{money(item.quantity * item.unitCents)}</strong>
            </div>
          ))}
          {amounts.discount > 0 && (
            <div className="pair">
              <span>Descuento ({draft.discountBp / 100} %)</span>
              <strong>−{money(amounts.discount)}</strong>
            </div>
          )}
        </div>
        <div className="taxBlock">
          <div className="pair">
            <span>Subtotal</span>
            <strong>{money(amounts.subtotal)}</strong>
          </div>
          <div className="pair">
            <span>ITBIS (18 %){draft.tax === "included" ? " incluido" : ""}</span>
            <strong>{money(amounts.itbis)}</strong>
          </div>
        </div>
        <div className="pair ticketTotal">
          <b>Total</b>
          <strong>{money(amounts.total)}</strong>
        </div>
      </div>
    </>
  );
}

export function Home({ start }: { start: (order?: string) => void }) {
  const [index, select] = useState(0);
  return (
    <div className="home" id="inicio">
      <header className="shell topbar">
        <Brand />
        <nav aria-label="Secciones">
          <a href="#como">Cómo funciona</a>
          <a href="#dudas">Preguntas frecuentes</a>
        </nav>
        <button className="openApp" onClick={() => start()}>
          Abrir Folio
        </button>
      </header>
      <section className="hero shell">
        <div className="pitch">
          <div className="country">
            <svg width="23" height="16" viewBox="0 0 23 16" aria-hidden="true">
              <rect width="23" height="16" rx="2" fill="#fff" />
              <path d="M2 0H10V6.6H0V2Q0 0 2 0M13 9.4H23V14Q23 16 21 16H13Z" fill="#224779" />
              <path d="M13 0H21Q23 0 23 2V6.6H13ZM0 9.4H10V16H2Q0 16 0 14Z" fill="#cf344c" />
              <circle cx="11.5" cy="8" r="1.1" fill="#51855f" />
            </svg>{" "}
            Facturación en pesos dominicanos
          </div>
          <h1>
            Del mensaje
            <br />
            <em>a la factura.</em>
          </h1>
          <p>
            Pega un pedido y revisa la factura antes de enviarla. Folio organiza los productos y
            calcula el ITBIS por ti.
          </p>
          <div className="ctas">
            <button className="primary large" onClick={() => start()}>
              <Plus size={20} />
              Crear factura
            </button>
            <button className="outline large" onClick={() => start(examples[index].text)}>
              <FilePenLine size={18} />
              Probar ejemplo
            </button>
          </div>
          <div className="safety">
            <ShieldCheck size={16} />
            Sin registro · Envíos simulados
          </div>
        </div>
        <div className="showcase" aria-label="Ejemplo de un pedido y su factura">
          <div className="stage">
            <svg
              className="waves"
              viewBox="0 0 680 520"
              fill="none"
              aria-hidden="true"
              preserveAspectRatio="none"
            >
              {Array.from({ length: 39 }, (_, i) => (
                <path
                  key={i}
                  d={`M-10 ${338 + i * 4} C 180 ${410 + i * 7} ${245 + i * 5} ${-225 + i * 12} 710 ${175 + i * 8}`}
                  stroke="currentColor"
                  strokeWidth=".92"
                />
              ))}
            </svg>
            <div className="sample" aria-live="polite" aria-atomic="true" key={index}>
              <Sample index={index} />
            </div>
          </div>
          <div className="tabs" role="group" aria-label="Ejemplos de factura">
            {examples.slice(0, 3).map(({ title }, i) => (
              <button key={title} aria-pressed={i === index} onClick={() => select(i)}>
                {title}
              </button>
            ))}
          </div>
        </div>
      </section>
      <section id="como" aria-label="Cómo funciona" className="benefits shell">
        {features.map(({ Icon, title, text }) => (
          <article key={title}>
            <Icon strokeWidth={1.8} size={26} />
            <h2>{title}</h2>
            <p>{text}</p>
          </article>
        ))}
      </section>
      <section id="dudas" className="shell faq">
        <div>
          <h2>Preguntas frecuentes</h2>
          <button className="link" onClick={() => start(examples[index].text)}>
            <ListChecks size={19} />
            Probar con un pedido
          </button>
        </div>
        <div>
          {questions.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <ChevronDown size={20} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <footer className="shell">
        <Brand />
        <span>Entorno de prueba · Sin validez fiscal</span>
      </footer>
    </div>
  );
}
