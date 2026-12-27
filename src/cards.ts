// Token cards kept elsewhere, turned into accesses. This is the only file that knows their shape, and nothing of the app
// depends on it: the list is plain JSON that a person or another tool can write.
import { type Access, LIST_V, ListError, readList } from "./access.ts";

type Raw = Record<string, unknown>;
const isObject = (x: unknown): x is Raw => typeof x === "object" && x !== null && !Array.isArray(x);
const PAGE = "https://github.com/settings/personal-access-tokens";

/** The accesses of a cards file (`v: 1`, `cards: {name: {about, machine, permissions, repositories, ends}}`). */
export function fromCards(raw: unknown): Access[] {
  if (!isObject(raw) || raw["v"] !== 1 || !isObject(raw["cards"])) throw new ListError("les fiches attendent v: 1 et cards");
  const accesses = Object.entries(raw["cards"]).map(([id, card]) => {
    if (!isObject(card)) throw new ListError("une fiche est attendue");
    const permissions = isObject(card["permissions"]) ? card["permissions"] : {};
    return {
      id, service: "github", machine: card["machine"], purpose: card["about"], kind: "token",
      rights: Object.entries(permissions).map(([right, level]) => `${right} : ${level === "write" ? "écriture" : "lecture"}`),
      reach: card["repositories"], ends: card["ends"] ?? null, renew: PAGE, revoke: PAGE,
    };
  });
  return readList({ v: LIST_V, accesses });
}

/** The list with these accesses in it: one of the same id is replaced, the others stay as they are. */
export function merge(list: Access[], fresh: Access[]): { list: Access[]; added: string[]; changed: string[] } {
  const kept = new Map(list.map((a) => [a.id, a]));
  const added: string[] = [], changed: string[] = [];
  for (const one of fresh) {
    const before = kept.get(one.id);
    // The day it was checked, and an end written by hand here, are not the card's to erase.
    const next = before ? { ...one, checked: one.checked ?? before.checked, ends: one.ends ?? before.ends } : one;
    if (!before) added.push(one.id);
    else if (JSON.stringify(before) !== JSON.stringify(next)) changed.push(one.id);
    kept.set(one.id, next);
  }
  return { list: [...kept.values()], added, changed };
}
