// Accès on this computer: src/surface.ts on 127.0.0.1 only (the kit's server has no option for another address).
// In place of the kit's own entry, which mounts more. `pnpm build` bundles it into dist/server.js.
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { privateData } from "@hub/web-kit/alone/private";
import { portFrom, startServer } from "@hub/web-kit/server/node";
import { othersMayRead } from "../list-file.ts";
import { surface } from "../surface.ts";

// The app's folder: the nearest one up with a package.json, from src/node/ (the sources) or dist/ (the bundle).
function appRoot(from: string): string {
  for (let dir = from; ; dir = dirname(dir)) {
    if (existsSync(join(dir, "package.json"))) return dir;
    if (dirname(dir) === dir) return from;
  }
}

const root = appRoot(dirname(fileURLToPath(import.meta.url)));
const port = portFrom(process.argv.slice(2), process.env, { envVar: "ACCES_PORT", fallback: 9150, name: "acces" });
privateData(root); // data/ closed to the other accounts
startServer({ fetch: surface(root, port).fetch, port }, () => {
  console.log(`acces: http://127.0.0.1:${port}/`);
  if (othersMayRead(join(root, "data", "acces.json"))) console.warn("acces: the list's file can be read by other accounts: chmod 600 data/acces.json");
});
