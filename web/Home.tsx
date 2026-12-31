import { useState } from "react";
import {
  Check,
  CheckCheck,
  ChevronDown,
  History,
  MessageCircle,
  MousePointerClick,
  Plus,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  WandSparkles,
} from "lucide-react";

export function Brand() {
  return (
    <a className="brand" href="#inicio" aria-label="Folio, inicio">
      <img width="39" height="39" alt="" src="/marca.svg" />
      Folio
    </a>
  );
}
const examples = [
  {
    name: "Muebles Sol",
    text: "Factúrale a Muebles Sol 2 sillas a RD$1,500 cada una y 1 mesa a RD$4,000, más ITBIS.",
    lines: [
      ["2 × Sillas", "3,000.00"],
      ["1 × Mesa", "4,000.00"],
    ],
    sub: "7,000.00",
    tax: "1,260.00",
    total: "8,260.00",
  },
  {
    name: "Ferretería Luna",
    text: "Hazle una factura a Ferretería Luna por RD$5,900 con el ITBIS incluido.",
    lines: [["1 × Monto global", "5,900.00"]],
    sub: "5,000.00",
    tax: "900.00",
    total: "5,900.00",
  },
  {
    name: "Librería Nube",
    text: "Cóbrale a Librería Nube 4 cajas de papel a RD$1,250 cada una, con 10 % de descuento, más ITBIS.",
    lines: [
      ["4 × Cajas de papel", "5,000.00"],
      ["Descuento (10 %)", "−500.00"],
    ],
    sub: "4,500.00",
    tax: "810.00",
    total: "5,310.00",
  },
];
export function Home({ start }: { start: (order?: string) => void }) {
  const [index, select] = useState(0);
  const ex = examples[index];
  return (
    <div className="home">
      <div className="toplight">
        <header className="shell topbar">
          <Brand />
          <nav>
            <a href="#como">Cómo funciona</a>
            <a href="#dudas">Preguntas frecuentes</a>
          </nav>
          <button className="outline" onClick={() => start()}>
            Abrir Folio
          </button>
        </header>
        <section className="shell hero">
          <div className="pitch">
            <span className="eyebrow">
              <Sparkles size={16} fill="currentColor" /> Facturación en pesos dominicanos
            </span>
            <h1>
              De mensaje
              <br />
              <em>a factura.</em>
            </h1>
            <p>
              Pega el pedido tal como te llegó. Folio organiza los productos, calcula el ITBIS y te
              deja revisar cada detalle antes de enviar.
            </p>
            <div className="ctas">
              <button className="primary large" onClick={() => start()}>
                <Plus size={21} />
                Crear factura
              </button>
              <button className="ghost large" onClick={() => start(ex.text)}>
                <WandSparkles size={19} />
                Probar ejemplo
              </button>
            </div>
            <div className="safety">
              <ShieldCheck size={16} />
              Demo sin registro. Envíos simulados.
            </div>
          </div>
          <div className="display">
            <div className="halo" aria-hidden="true"></div>
            <div className="paper" key={index}>
              <div className="paperhead">
                <span className="mini">
                  <ReceiptText size={22} />
                </span>
                <strong>Factura</strong>
                <span className="badge ok">
                  <Check size={16} />
                  Aceptada
                </span>
              </div>
              <h3>{ex.name}</h3>
              <div className="samples">
                {ex.lines.map(([a, b]) => (
                  <div className="pair" key={a}>
                    <span>{a}</span>
                    <b>RD${b}</b>
                  </div>
                ))}
              </div>
              <div className="paperbill">
                <div className="pair">
                  <span>Subtotal</span>
                  <b>RD${ex.sub}</b>
                </div>
                <div className="pair">
                  <span>ITBIS (18 %)</span>
                  <b>RD${ex.tax}</b>
                </div>
              </div>
              <div className="paperlast">
                <strong>Total</strong>
                <strong>RD${ex.total}</strong>
              </div>
            </div>
            <div className="bubble">
              <div className="bubblelabel">
                <MessageCircle size={16} /> Pedido recibido <CheckCheck size={19} />
              </div>
              {ex.text}
            </div>
            <div className="sparkle" aria-hidden="true">
              <Sparkles size={32} strokeWidth={1.7} fill="currentColor" />
            </div>
            <div className="tabs" aria-label="Ejemplos de factura">
              {["Productos", "ITBIS incluido", "Descuento"].map((name, i) => (
                <button key={name} aria-pressed={i === index} onClick={() => select(i)}>
                  {name}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
      <section id="como" className="benefits shell">
        {[
          {
            Icon: MessageCircle,
            title: "Escribe como siempre",
            text: "Copia el mensaje del cliente sin tener que llenar un formulario desde cero.",
          },
          {
            Icon: MousePointerClick,
            title: "Revisa los cálculos",
            text: "Ajusta cantidades y descuentos. Elige si el ITBIS se suma o ya está incluido.",
          },
          {
            Icon: History,
            title: "Sigue cada envío",
            text: "Consulta el historial, corrige un rechazo o reintenta sin duplicar la factura.",
          },
        ].map(({ Icon, title, text }) => (
          <article key={title}>
            <span className="symbol">
              <Icon strokeWidth={1.8} size={24} />
            </span>
            <h2>{title}</h2>
            <p>{text}</p>
          </article>
        ))}
      </section>
      <section id="dudas" className="shell faq">
        <h2>Preguntas frecuentes</h2>
        <div>
          {[
            [
              "¿Folio envía facturas a la DGII?",
              "No. Esta demostración utiliza un servicio simulado. El número interno y la confirmación no tienen validez fiscal. Usa solo datos ficticios.",
            ],
            [
              "¿Qué pasa si falta información?",
              "Folio señala lo que falta en el pedido. Puedes completar el borrador o corregir el mensaje. Solo se asigna un número al confirmar.",
            ],
            [
              "¿Dónde consulto mis facturas?",
              "Abre Folio y elige Historial en este mismo navegador. La demo guarda cada factura en una base de datos y la vincula a tu sesión local. Si borras los datos del navegador, perderás el acceso a ese historial.",
            ],
            [
              "¿Se usa inteligencia artificial?",
              "La demo funciona con una simulación local que reconoce formatos de pedido habituales. El proyecto incluye una integración opcional con un modelo de IA. El servidor verifica los datos y calcula los importes.",
            ],
          ].map(([title, text]) => (
            <details key={title}>
              <summary>
                {title}
                <ChevronDown size={20} />
              </summary>
              <p>{text}</p>
            </details>
          ))}
        </div>
      </section>
      <footer className="shell">
        <Brand />
        <span>Demostración · Sin validez fiscal</span>
      </footer>
    </div>
  );
}
