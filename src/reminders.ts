// What to say before an access ends, and when: 14 days, 7 days and the day before, then each week once it has ended. An
// end nobody has written down is said once. Pure: no clock, no file, no notification here.
import { type Access, ordered, type Shown } from "./access.ts";

export const STEPS: readonly number[] = [1, 7, 14];

export interface Reminder {
  access: Shown;
  /** What is remembered once it has been said: a new end makes a new key, so a renewed access starts again. */
  key: string;
}

/** The step an access is at today; null when there is nothing to say. */
function stepOf({ state, days }: Shown): string | null {
  if (state === "expired") return `ended-${Math.floor((-(days ?? 0) - 1) / 7)}`;
  if (state === "unknown") return "unknown";
  if (state !== "soon" || days === null) return null;
  const step = STEPS.find((s) => days <= s);
  return step === undefined ? null : `in-${step}`;
}

/** Every reminder that stands today, the most urgent first, and those not said yet. */
export function due(list: Access[], today: string, told: readonly string[]): { standing: Reminder[]; fresh: Reminder[] } {
  const standing = ordered(list, today).flatMap((access) => {
    const step = stepOf(access);
    return step === null ? [] : [{ access, key: `${access.id} ${access.ends ?? "-"} ${step}` }];
  });
  return { standing, fresh: standing.filter((r) => !told.includes(r.key)) };
}

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

/** For a notification, which others may see on a locked screen: numbers only, no name. Null when nothing is due. */
export function shortText(reminders: readonly Reminder[]): string | null {
  const count = (state: Shown["state"]) => reminders.filter((r) => r.access.state === state).length;
  const said = [
    [count("expired"), "accès terminé", "accès terminés"], [count("soon"), "accès à renouveler", "accès à renouveler"],
    [count("unknown"), "date de fin à noter", "dates de fin à noter"],
  ].filter(([n]) => n).map(([n, one, many]) => plural(n as number, one as string, many as string));
  return said.length ? `${said.join(", ")}. Ouvre Accès pour voir lesquels.` : null;
}

/** For the owner's own terminal: one line each, with its name. */
export function longText({ access: { id, ends, days, state } }: Reminder): string {
  if (state === "unknown") return `${id} : date de fin à noter`;
  const n = days ?? 0;
  if (n < 0) return `${id} : terminé le ${ends}, il y a ${plural(-n, "jour", "jours")}`;
  return `${id} : se termine le ${ends}, ${n === 0 ? "aujourd'hui" : `dans ${plural(n, "jour", "jours")}`}`;
}
