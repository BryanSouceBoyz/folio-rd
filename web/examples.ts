import type { Mode } from "../server/domain.ts";

// Solo se rellenan el pedido y el escenario de envío. No hay resultados precalculados.
export const examples = [
  {
    title: "Productos",
    text: "Factúrale a Muebles Sol 2 sillas a RD$1,500 cada una y 1 mesa a RD$4,000, más ITBIS.",
    mode: "accept",
  },
  {
    title: "ITBIS incluido",
    text: "Hazle una factura a Ferretería Luna por RD$5,900 con el ITBIS incluido.",
    mode: "accept",
  },
  {
    title: "Descuento",
    text: "Cóbrale a Librería Nube 4 cajas de papel a RD$1,250 cada una, con 10 % de descuento, más ITBIS.",
    mode: "accept",
  },
  {
    title: "Faltan datos",
    text: "klk, mándale la factura a Juan por lo de siempre",
    mode: "accept",
  },
  {
    title: "Sin respuesta",
    text: "Factúrale a Colmado Brisa 10 cajas de vasos a RD$325.50 cada una, más ITBIS.",
    mode: "timeout",
  },
  {
    title: "Rechazo",
    text: "Hazle una factura a Taller Mota por 3 horas de servicio a RD$1,200 la hora, más ITBIS.",
    mode: "reject",
  },
  {
    title: "Decimales con coma",
    text: "Factúrale a Café Faro 2 termos a RD$1.250,50 cada uno, más ITBIS.",
    mode: "accept",
  },
] satisfies { title: string; text: string; mode: Mode }[];
