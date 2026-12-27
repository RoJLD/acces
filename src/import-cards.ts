// Token cards kept by another tool, brought into the list: a plan, then --apply. Node alone runs it.
//   node src/import-cards.ts <cards.json> [--apply]
// It reads that one local file and writes data/acces.json only. It runs nothing and calls no one.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ListError } from "./access.ts";
import { fromCards, merge } from "./cards.ts";
import { loadList, saveList } from "./list-file.ts";

const FILE = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "acces.json");
const args = process.argv.slice(2);
const from = args.find((a) => !a.startsWith("--"));

function read(path: string): unknown {
  let text: string;
  try { text = readFileSync(path, "utf8"); } catch { throw new ListError("le fichier des fiches ne peut pas être lu"); }
  // (JSON.parse quotes the text at fault in its message)
  try { return JSON.parse(text.replace(/^\uFEFF/, "")) as unknown; } catch { throw new ListError("le fichier des fiches n'est pas du JSON valide"); }
}

if (!from) {
  console.error("node src/import-cards.ts <fiches.json> [--apply]");
  process.exitCode = 2;
} else {
  try {
    const { list, added, changed } = merge(loadList(FILE) ?? [], fromCards(read(from)));
    console.log(`à ajouter : ${added.join(", ") || "rien"}\nà changer : ${changed.join(", ") || "rien"}\nau total : ${list.length} accès`);
    if (!args.includes("--apply")) console.log("Un plan : relance avec --apply pour écrire data/acces.json.");
    else if (added.length + changed.length) { saveList(FILE, list); console.log("data/acces.json est écrit."); }
  } catch (e) {
    console.error(e instanceof ListError ? e.message : "erreur inattendue : rien n'est écrit");
    process.exitCode = 1;
  }
}
