import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ListError, readList } from "../src/access.ts";
import { createApp, localDay } from "../src/app.ts";
import { endText, STATE_WORDS, summary } from "../web/words.js";

const list = () => readList({ v: 1, accesses: [{ id: "a", service: "github", machine: "zephyr", purpose: "essai", kind: "token", ends: "2030-01-05" }] });
const today = () => "2030-01-01";

describe("app", () => {
  it("answers the hub's health check on /api/health", async () => {
    const res = await createApp().request("/api/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, app: "acces" });
  });

  it("gives the list with its states, never to be kept", async () => {
    const res = await createApp({ load: list, today }).request("/api/accesses");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.json()).toMatchObject({ today: "2030-01-01", missing: false, accesses: [{ id: "a", state: "soon", days: 4 }] });
  });

  it("says when there is no list, and why one is refused", async () => {
    expect(await (await createApp({ load: () => null }).request("/api/accesses")).json()).toMatchObject({ missing: true, accesses: [] });
    const refused = await createApp({ load: () => { throw new ListError("accès n° 1 : un champ inconnu"); } }).request("/api/accesses");
    expect([refused.status, await refused.json()]).toEqual([500, { error: "accès n° 1 : un champ inconnu" }]);
  });

  it("an error that is not ours is not repeated", async () => {
    const res = await createApp({ load: () => { throw new Error("a value"); } }).request("/api/accesses");
    expect(await res.text()).not.toContain("a value");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("takes no write", async () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      expect((await createApp({ load: list, today }).request("/api/accesses", { method })).status).toBe(404);
    }
  });

  it("today is a day where the process runs", () => {
    expect(localDay(new Date(2030, 0, 2, 0, 30))).toBe("2030-01-02");
  });
});

describe("the page", () => {
  const page = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "web", "app.js"), "utf8");
  it("writes the list as text, never as HTML", () => {
    expect(page).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  });
  it("has a sign and a word for each state, and says the end in French", () => {
    for (const word of Object.values(STATE_WORDS)) expect(word.icon && word.text).toBeTruthy();
    expect(endText({ ends: "2030-01-05", days: 4 })).toBe("5 janvier 2030 (dans 4 jours)");
    expect(endText({ ends: "2030-01-05", days: 0 })).toContain("aujourd'hui");
    expect(endText({ ends: "2030-01-05", days: -1 })).toContain("il y a 1 jour)");
    expect(endText({ ends: null, days: null })).toBe("pas encore notée");
    expect(endText({ ends: "never", days: null })).toContain("aucune");
    expect(summary([{ state: "ok" }])).toBe("1 accès, rien à faire.");
    expect(summary([{ state: "soon" }, { state: "expired" }, { state: "expired" }])).toBe("3 accès : 2 terminés, 1 à renouveler.");
  });
});
