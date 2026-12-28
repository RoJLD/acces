// What the port may answer, read in the sources: it needs no kit, so the public CI runs it. tests/surface.test.ts asks the
// real server, where the kit is. A new route, or a new piece of the kit in the app, is a change of this file.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
// health.ts is the kit's, laid at the installation: it is not in this repository.
const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).map((f) => f.replaceAll("\\", "/")).filter((f) => f.endsWith(".ts") && f !== "health.ts").sort();
const read = (file: string) => readFileSync(join(SRC, file), "utf8");
const all = (pattern: RegExp) => [...new Set(files.flatMap((f) => [...read(f).matchAll(pattern)].map((m) => `${f}: ${m[1]}`)))].sort();

it("the app has these files, and takes these two pieces of the kit's server", () => {
  expect(files).toEqual(["access.ts", "app.ts", "cards.ts", "import-cards.ts", "list-file.ts", "node/server.ts", "notify.ts", "remind.ts",
    "reminders.ts", "surface.ts"]);
  // One file runs another program, the reminders are a command of their own, and the server never reaches either.
  expect(all(/["']((?:node:)?(?:child_process|cluster|worker_threads|vm|net|tls|dgram|dns|http|https|http2|inspector)(?:\/[a-z]+)?)["']/g)).toEqual(["notify.ts: node:child_process"]);
  expect(all(/\b((?:import|require|eval|createRequire|getBuiltinModule|WebSocket|EventSource)\s*\()/g)).toEqual([]);
  expect(all(/["']\.\.?\/((?:notify|remind|reminders)\.ts)["']/g)).toEqual(["remind.ts: notify.ts", "remind.ts: reminders.ts"]);
  expect(all(/\b(fetch\()/g)).toEqual([]);
  expect(all(/["'](@hub\/[^"']+)["']/g)).toEqual([
    "node/server.ts: @hub/web-kit/alone/private", "node/server.ts: @hub/web-kit/server/node", "surface.ts: @hub/web-kit/server/node"]);
});

it("the app answers two reads, and mounts its page and the kit's styles", () => {
  expect(all(/\.((?:get|post|put|patch|delete|all|use|on|route|mount)\(\s*["'`][^"'`]*["'`])/g)).toEqual(['app.ts: get("/api/accesses"', 'app.ts: get("/api/health"']);
  expect(all(/\.((?:post|put|patch|delete|all|use|on|route|mount)\()/g)).toEqual([]);
  expect(all(/(prefix: "[^"]*")/g)).toEqual(['surface.ts: prefix: "/ui"']);
  expect(all(/((?:allowedHosts|admit|spaFallback|createServer|listen\())/g)).toEqual([]);
});
