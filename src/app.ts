// Accès's routes, on any host: the health check and the list. Nothing here writes, and no answer is kept by a browser
// (`no-store`): the list says which machine opens what.
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Hono } from "hono";
import { type Access, ListError, ordered, SOON_DAYS } from "./access.ts";
import { health } from "./health.ts";
import { loadList } from "./list-file.ts";

export interface AppOptions {
  /** The list as it is now, null when there is none yet; throws a ListError when it cannot be used. Without it: this
   * app's data/acces.json, read at each request. */
  load?: () => Access[] | null;
  /** Today, YYYY-MM-DD, where the owner lives. */
  today?: () => string;
}

// This file is src/app.ts when run from the sources, and dist/server.js once bundled: both are one folder below the app's.
const LIST = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "data", "acces.json");

/** Today where this process runs: the sv-SE locale writes a day as YYYY-MM-DD. */
export const localDay = (now: Date = new Date()): string => now.toLocaleDateString("sv-SE");

export function createApp({ load = () => loadList(LIST), today = localDay }: AppOptions = {}): Hono {
  const app = new Hono();
  app.get("/api/health", (c) => c.json(health()));
  app.get("/api/accesses", (c) => {
    c.header("Cache-Control", "private, no-store");
    try {
      const list = load();
      const day = today();
      return c.json({ today: day, soon_days: SOON_DAYS, missing: list === null, accesses: ordered(list ?? [], day) });
    } catch (e) {
      // Only our own messages are known to quote nothing.
      return c.json({ error: e instanceof ListError ? e.message : "la liste ne peut pas être lue" }, 500);
    }
  });
  return app;
}
