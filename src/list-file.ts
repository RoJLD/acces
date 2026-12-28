// The list's file on this PC: data/acces.json, out of git (it names machines and private repositories).
import { chmodSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { type Access, LIST_V, ListError, readList } from "./access.ts";

/** The list, or null when there is no file yet. Its errors never quote the file. */
export function loadList(file: string): Access[] | null {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw new ListError("la liste ne peut pas être lue");
  }
  let raw: unknown;
  // (JSON.parse quotes the text at fault in its message)
  try { raw = JSON.parse(text.replace(/^\uFEFF/, "")); } catch { throw new ListError("la liste n'est pas du JSON valide"); }
  return readList(raw);
}

/** The list written, once it passes its own rules. */
export function saveList(file: string, list: Access[]): void {
  readList({ v: LIST_V, accesses: list });
  savePrivate(file, { v: LIST_V, accesses: list });
}

/** Written beside, then put in place: a cut in the middle leaves the one before. Its owner's alone, whatever was there. */
export function savePrivate(file: string, content: object): void {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const fresh = `${file}.new`;
  rmSync(fresh, { force: true }); // one left by a cut would keep its own rights
  writeFileSync(fresh, JSON.stringify(content, null, 2) + "\n", { encoding: "utf8", mode: 0o600, flag: "wx" });
  chmodSync(fresh, 0o600);
  renameSync(fresh, file);
}

/** Whether other accounts may read the file, by its mode; Windows has none: the folder's rights decide there. */
export function othersMayRead(file: string): boolean {
  if (process.platform === "win32") return false;
  try { return (statSync(file).mode & 0o077) !== 0; } catch { return false; }
}
