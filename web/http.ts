const storageKey = "folio-demo-session-v1";
function session() {
  const stored = localStorage.getItem(storageKey);
  if (stored) return stored;
  const key = crypto.randomUUID();
  localStorage.setItem(storageKey, key);
  return key;
}

export async function call(route: string, body?: object) {
  let key: string;
  try {
    key = session();
  } catch {
    throw Error("Permite el almacenamiento de este sitio para guardar y consultar tus facturas.");
  }
  let response: Response;
  try {
    response = await fetch("/api/" + route, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", "x-folio-session": key },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(16000),
    });
  } catch {
    throw Error(
      "Falló la conexión. Revisa el historial o vuelve a intentarlo con el mismo borrador.",
    );
  }
  const result = await response.json().catch(() => null);
  if (!result || typeof result !== "object")
    throw Error("Respuesta inesperada. Revisa el historial antes de volver a enviar.");
  if (!response.ok && !result.duplicate)
    throw Error(result.error || "No se pudo completar la solicitud.");
  return result;
}
