// The reminders, run once: by hand, or each day by whatever schedules things on this computer. Node alone runs it.
//   node src/remind.ts             says what is due here, with the names; remembers nothing
//   node src/remind.ts --notify    shows a notification with the numbers only, then remembers what was said
// Exit: 0 nothing due, or said; 1 the list is refused, or the notification could not be shown (it will be tried again).
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ListError } from "./access.ts";
import { loadList, savePrivate } from "./list-file.ts";
import { notify } from "./notify.ts";
import { due, longText, shortText } from "./reminders.ts";

export interface Remind {
  /** This app's data folder. */
  data: string;
  today: string;
  /** Whether to show a notification, rather than answer here. */
  desktop: boolean;
  show?: (title: string, text: string) => string | null;
  say?: (line: string) => void;
}

/** What was already said; anything unreadable counts as nothing said: better twice than never. */
function toldIn(file: string): string[] {
  try {
    const raw = JSON.parse(readFileSync(file, "utf8")) as { v?: unknown; told?: unknown };
    return raw.v === 1 && Array.isArray(raw.told) ? raw.told.filter((t) => typeof t === "string") : [];
  } catch {
    return [];
  }
}

export function remind({ data, today, desktop, show = notify, say = console.log }: Remind): number {
  const memory = join(data, "reminders.json");
  let list;
  try {
    list = loadList(join(data, "acces.json")) ?? [];
  } catch (e) {
    // A refused list would hide an end: that is said too, each time.
    say(e instanceof ListError ? `La liste est refusée : ${e.message}.` : "La liste ne peut pas être lue.");
    if (desktop) show("Accès", "La liste est refusée. Ouvre Accès pour voir pourquoi.");
    return 1;
  }
  const { standing, fresh } = due(list, today, toldIn(memory));
  if (!desktop) {
    for (const reminder of standing) say(longText(reminder));
    if (!standing.length) say("Rien à rappeler.");
    return 0;
  }
  const text = shortText(fresh);
  if (text === null) return 0;
  const failed = show("Accès", text);
  if (failed !== null) {
    say(`Notification non affichée : ${failed}.`);
    return 1;
  }
  // Only what still stands is kept, so the file does not grow and a renewed access starts again.
  savePrivate(memory, { v: 1, told: standing.map((r) => r.key) });
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.some((a) => a !== "--notify")) {
    console.error("node src/remind.ts [--notify]");
    process.exitCode = 2;
  } else {
    // (sv-SE writes a day as YYYY-MM-DD)
    process.exitCode = remind({ data: resolve(import.meta.dirname, "..", "data"), today: new Date().toLocaleDateString("sv-SE"), desktop: args.includes("--notify") });
  }
}
