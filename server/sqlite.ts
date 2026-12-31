import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import type { DB, SQLValue, Statement } from "./db.ts";

// Adaptador para ejecutar las mismas consultas SQL de la versión alojada.
export function openLocal(path: string = ":memory:") {
  const conn = new DatabaseSync(path);
  conn.exec("PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;");
  conn.exec(readFileSync(new URL("../drizzle/0000_invoices.sql", import.meta.url), "utf8"));
  const db: DB = {
    prepare(sql) {
      const compiled = conn.prepare(sql);
      let params: SQLValue[] = [];
      const q: Statement = {
        bind(...args) {
          params = args;
          return q;
        },
        async first<T>() {
          return (compiled.get(...params) as T) ?? null;
        },
        async all<T>() {
          return { results: compiled.all(...params) as T[] };
        },
      };
      return q;
    },
  };
  return { db, close: () => conn.close() };
}
