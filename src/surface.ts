// Everything that answers on the port: the app's two reads, its page, and the kit's styles and page scripts it uses.
// The kit's template also mounts notifications, a messaging robot's setting, updates and developer routes, some of
// which take writes or a token typed in a page. None is here: a new route on this port is a change of this file.
import { join } from "node:path";
import { buildServer } from "@hub/web-kit/server/node";
import { type AppOptions, createApp } from "./app.ts";

/** @param root this app's folder; @param port the one it listens on, which the Host check needs. */
export function surface(root: string, port: number, options?: AppOptions) {
  return buildServer({
    routes: createApp(options),
    port,
    webRoot: join(root, "web"),
    mounts: [{ prefix: "/ui", dir: join(root, "ui") }],
    authLimit: false, // no sign-in here
    bodyMax: 1024, // nothing takes a body
  });
}
