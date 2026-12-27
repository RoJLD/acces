// What answers on the port, and nothing else: the page, two reads, the kit's styles. The entry has no route of its own.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { surface } from "../src/surface.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const server = surface(ROOT, 9040, { load: () => [] });
const ask = async (path: string, init: RequestInit = {}, host = "127.0.0.1:9040") =>
  (await server.request(`http://127.0.0.1:9040${path}`, { ...init, headers: { host, ...(init.headers as Record<string, string>) } })).status;

describe("the port", () => {
  it("answers the page, its two reads and its styles", async () => {
    for (const path of ["/", "/app.js", "/words.js", "/api/health", "/api/accesses", "/ui/base.css", "/ui/status.js"]) expect([path, await ask(path)]).toEqual([path, 200]);
  });

  it("has none of the kit's other routes: notifications, robot, mailbox, update, developer", async () => {
    for (const path of ["/api/push", "/api/alerts", "/api/alerts/ways", "/api/alerts/setup", "/api/app/update", "/api/hub/dev", "/api/hub/keep", "/devkit/devkit.js", "/kit/update.js", "/kit/alerts.js"]) {
      for (const method of ["GET", "POST", "PUT"]) expect([method, path, await ask(path, { method })]).toEqual([method, path, 404]);
    }
    const routes = server.routes.filter((r) => r.method !== "ALL").map((r) => `${r.method} ${r.path}`);
    expect([...new Set(routes)].sort()).toEqual(["GET /api/accesses", "GET /api/health"]);
  });

  it("serves no file of the data, whatever the path", async () => {
    for (const path of ["/data/acces.json", "/../data/acces.json", "/..%2fdata/acces.json", "/ui/../data/acces.json", "/ui/..%2f..%2fdata/acces.json", "/kit.json"]) {
      expect([path, (await ask(path)) >= 400]).toEqual([path, true]);
    }
  });

  it("refuses another host's name and another site's write", async () => {
    expect(await ask("/api/accesses", {}, "example.org")).toBe(403);
    expect(await ask("/api/accesses", { method: "POST", headers: { origin: "https://example.org", "sec-fetch-site": "cross-site" } })).toBe(403);
  });

  it("the entry only listens: every route is in src/surface.ts", () => {
    const entry = readFileSync(join(ROOT, "src", "node", "server.ts"), "utf8");
    expect(entry).not.toMatch(/\.route\(|\.(get|post|put|all|use)\(|web-kit\/(alerts|push|update|hub|dev)/);
  });
});
