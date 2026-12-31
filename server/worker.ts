import { handle } from "./site.ts";
import type { DB } from "./db.ts";
import type { AIConfig } from "./extract.ts";

declare const ASSETS: Record<string, string>;
export default {
  fetch(req: Request, env: AIConfig & { DB: DB }) {
    return handle(req, env.DB, env, ASSETS);
  },
};
