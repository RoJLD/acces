// The list of accesses: which token, key or login opens what, on which machine, until when, and where to renew or cut it.
// NEVER a value. The list is a closed shape (every key is known, every text is short), and whatever looks like a secret
// makes the whole list refused. An error names the place, never what is written there: the text at fault may be a token.

export const LIST_V = 1;
export const KINDS = ["app", "token", "key", "login", "password"] as const;
export type Kind = (typeof KINDS)[number];

export interface Access {
  /** Its name, unique in the list: `zephyr-sessions`. */
  id: string;
  /** What it opens: `github`, `forgejo`, `gitlab`... */
  service: string;
  /** Where it is kept. */
  machine: string;
  /** What it is for, in one sentence. */
  purpose: string;
  kind: Kind;
  rights: string[];
  /** What it reaches: repositories, projects. */
  reach: string[];
  /** Its last day (YYYY-MM-DD), "never", or null when nobody has written it down. */
  ends: string | null;
  /** It renews itself: its end is not something to do. */
  renews: boolean;
  /** The day it was last checked, or null. */
  checked: string | null;
  /** The pages where its owner renews it and cuts it. */
  renew: string | null;
  revoke: string | null;
}

export type State = "expired" | "soon" | "unknown" | "endless" | "ok" | "auto";
/** The most urgent first: the page's order. */
export const STATES: readonly State[] = ["expired", "soon", "unknown", "endless", "ok", "auto"];
export const SOON_DAYS = 14;

/** The list cannot be used. Its message is safe to show. */
export class ListError extends Error {}

const ID = /^[a-z0-9][a-z0-9-]{0,59}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KNOWN = [
  /gh[a-z]_[A-Za-z0-9]{8}/, /github_pat_/, /gl[a-z]{2,6}-[A-Za-z0-9_-]{8}/, /\bsk-[A-Za-z0-9_-]{8}/, /\bxox[a-z]-/, /\bAKIA[A-Z0-9]{12}/,
  /\bAIza[A-Za-z0-9_-]{20}/, /AGE-SECRET-KEY/i, /-----BEGIN/, /\beyJ[A-Za-z0-9_-]{8,}\./,
];

/** Whether a run reads as base64, whose `/` and `+` pass for a path: small letters, capitals and digits that change
 * places all the time (6 times in 10 in a draw, 3 or 4 in a name written in words). One draw in 2,000 has no digit.
 * Each stretch is read alone: a long path before the value would hide it in an average. */
function looksDrawn(run: string): boolean {
  const kinds = [...run.replace(/[^A-Za-z0-9]/g, "")].map((c) => (/\d/.test(c) ? 0 : c === c.toLowerCase() ? 1 : 2));
  const drawn = (part: number[], from: number) => part.includes(1) && part.includes(2)
    && part.filter((kind, i) => i > 0 && kind !== part[i - 1]).length / part.length >= from;
  // Letters alone change places less often (5 times in 10): a stretch without a digit is asked less.
  return drawn(kinds, 0.35) || kinds.some((_, at) => {
    const stretch = kinds.slice(at, at + STRETCH);
    return stretch.length === STRETCH && drawn(stretch, stretch.includes(0) ? 0.43 : 0.36);
  });
}
const STRETCH = 28;

/** Whether a text may hold a secret: a known form, or a long run without a space that reads as drawn at random. */
export function looksSecret(text: string): boolean {
  if (KNOWN.some((form) => form.test(text))) return true;
  if ((text.match(/[A-Za-z0-9_+/=-]{28,}/g) ?? []).some(looksDrawn)) return true;
  return (text.match(/[A-Za-z0-9_+=-]{20,}/g) ?? []).some((run) => {
    if (/^[0-9a-f]{32,}$/i.test(run)) return true;
    // Names are words and numbers joined by dashes; a drawn value mixes them inside one piece. base64url draws dashes
    // too, so a short piece counts when it holds small letters, capitals and digits at once.
    return run.split(/[-_]/).some((piece) => /\d/.test(piece)
      && ((piece.length >= 16 && /[a-z]/i.test(piece)) || (piece.length >= 5 && /[a-z]/.test(piece) && /[A-Z]/.test(piece))));
  });
}

type Raw = Record<string, unknown>;
const isObject = (x: unknown): x is Raw => typeof x === "object" && x !== null && !Array.isArray(x);
const FIELDS = ["id", "service", "machine", "purpose", "kind", "rights", "reach", "ends", "renews", "checked", "renew", "revoke"];

function isDay(text: string): boolean {
  if (!DAY.test(text)) return false;
  const at = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === text;
}

function readOne(raw: unknown, at: string): Access {
  const wrong = (what: string): never => { throw new ListError(`${at} : ${what}`); };
  if (!isObject(raw)) return wrong("un accès est attendu");
  if (Object.keys(raw).some((key) => !FIELDS.includes(key))) return wrong("un champ inconnu");

  const text = (field: string, max: number): string => {
    const value = raw[field];
    if (typeof value !== "string" || !value.trim() || value.length > max) return wrong(`${field} : un texte de 1 à ${max} caractères`);
    if (looksSecret(value)) return wrong(`${field} : cela ressemble à un secret. Retire-le, puis révoque-le chez le fournisseur`);
    return value.trim();
  };
  const name = (field: string): string => {
    const value = text(field, 60);
    return ID.test(value) ? value : wrong(`${field} : lettres minuscules, chiffres et tirets`);
  };
  const texts = (field: string): string[] => {
    const value = raw[field] ?? [];
    if (!Array.isArray(value) || value.length > 200) return wrong(`${field} : une liste`);
    return value.map((item: unknown) => {
      if (typeof item !== "string" || !item.trim() || item.length > 120) return wrong(`${field} : des textes de 1 à 120 caractères`);
      if (looksSecret(item)) return wrong(`${field} : cela ressemble à un secret. Retire-le, puis révoque-le chez le fournisseur`);
      return item.trim();
    });
  };
  const day = (field: string, also?: string): string | null => {
    const value = raw[field] ?? null;
    if (value === null || (also !== undefined && value === also)) return value;
    return typeof value === "string" && isDay(value) ? value : wrong(`${field} : un jour (AAAA-MM-JJ)`);
  };
  // A page's address: no name or password in it, no query and no fragment, where a token would travel.
  const page = (field: string): string | null => {
    if ((raw[field] ?? null) === null) return null;
    const value = text(field, 200);
    let url: URL;
    try { url = new URL(value); } catch { return wrong(`${field} : une adresse https`); }
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || /[?#@]/.test(value)) {
      return wrong(`${field} : une adresse https simple, sans identifiant ni paramètre`);
    }
    return url.href;
  };

  const kind = raw["kind"];
  if (!KINDS.includes(kind as Kind)) return wrong(`kind : ${KINDS.join(", ")}`);
  const renews = raw["renews"] ?? false;
  if (typeof renews !== "boolean") return wrong("renews : true ou false");
  return {
    id: name("id"), service: name("service"), machine: name("machine"), purpose: text("purpose", 240), kind: kind as Kind,
    rights: texts("rights"), reach: texts("reach"), ends: day("ends", "never"), renews, checked: day("checked"),
    renew: page("renew"), revoke: page("revoke"),
  };
}

/** The list, read whole or refused whole: half a list would hide an access. */
export function readList(raw: unknown): Access[] {
  if (!isObject(raw) || raw["v"] !== LIST_V || !Array.isArray(raw["accesses"]) || Object.keys(raw).some((k) => k !== "v" && k !== "accesses")) {
    throw new ListError(`la liste attend v: ${LIST_V} et accesses`);
  }
  const list = raw["accesses"].map((one: unknown, i: number) => readOne(one, `accès n° ${i + 1}`));
  if (new Set(list.map((a) => a.id)).size !== list.length) throw new ListError("deux accès portent le même id");
  return list;
}

/** Whole days from one day to another. */
const daysTo = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export interface Shown extends Access {
  state: State;
  /** Days left before its last day; null when it has none. */
  days: number | null;
}

export function show(access: Access, today: string): Shown {
  const dated = access.ends !== null && access.ends !== "never";
  const days = dated ? daysTo(today, access.ends as string) : null;
  // A date gone by is said even for an access that renews itself: it means the renewal stopped.
  const state: State = days !== null && days < 0 ? "expired"
    : access.renews ? "auto"
    : days !== null ? (days <= SOON_DAYS ? "soon" : "ok")
    : access.ends === "never" ? "endless" : "unknown";
  return { ...access, state, days };
}

/** The most urgent first, then the nearest end, then the name. */
export function ordered(list: Access[], today: string): Shown[] {
  return list.map((a) => show(a, today)).sort((a, b) =>
    STATES.indexOf(a.state) - STATES.indexOf(b.state) || (a.days ?? Infinity) - (b.days ?? Infinity) || a.id.localeCompare(b.id));
}
