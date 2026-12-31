const storageKey = "folio-demo-session-v1";
let key = localStorage.getItem(storageKey);
if (!key) {
  key = crypto.randomUUID();
  localStorage.setItem(storageKey, key);
}
export async function call(route: string, body?: object) {
  let response: Response;
  try {
    response = await fetch("/api/" + route, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", "x-folio-session": key! },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(16000),
    });
  } catch {
    throw Error(
      "Falló la conexión. Revisa el historial o vuelve a intentarlo con el mismo borrador.",
    );
  }
  const result = await response.json();
  if (!response.ok && !result.duplicate)
    throw Error(result.error || "No se pudo completar la solicitud.");
  return result;
}
