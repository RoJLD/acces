// The list never holds a value, and what is refused is never repeated. The strings below only have the shape of secrets.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Access, ListError, looksSecret, ordered, readList, show } from "../src/access.ts";
import { fromCards, merge } from "../src/cards.ts";
import { loadList, othersMayRead, saveList } from "../src/list-file.ts";

const one = (over: Record<string, unknown> = {}) => ({
  id: "zephyr-sessions", service: "github", machine: "zephyr", purpose: "les sessions poussent leur travail", kind: "token",
  rights: ["contents : écriture"], reach: ["example/one"], ends: "2030-03-26", ...over,
});
const list = (...accesses: unknown[]) => ({ v: 1, accesses });
const read = (over: Record<string, unknown>): Access => readList(list(one(over)))[0] as Access;
const refusal = (raw: unknown): string => {
  try { readList(raw); } catch (e) { expect(e).toBeInstanceOf(ListError); return (e as Error).message; }
  throw new Error("accepted");
};

// Computed here: no text of this file has the form of a secret, and these open nothing.
const HEX = createHash("sha256").update("invented").digest("hex");
const RUN = Buffer.from(HEX, "hex").toString("base64url");
const FAKES = [
  ...["ghp_", "ghu_", "github_pat_", "glpat-", "sk-ant-"].map((prefix) => prefix + HEX.slice(0, 20)),
  ["AGE", "SECRET", "KEY", "1QQQ"].join("-"), ["-----BEGIN", "PRIVATE", "KEY-----"].join(" "), HEX.slice(0, 40), RUN,
];

describe("a value never enters the list", () => {
  it.each(FAKES)("a secret's shape is seen: case %#", (fake) => {
    expect(looksSecret(fake)).toBe(true);
    for (const over of [{ purpose: `voici ${fake}` }, { rights: [fake] }, { reach: [fake] }, { renew: `https://example.org/${encodeURIComponent(fake)}` }]) {
      const said = refusal(list(one(over)));
      expect(said).not.toContain(fake);
      expect(said).not.toContain(fake.slice(0, 12));
    }
  });

  it("a value drawn at random is seen, whatever is drawn", () => {
    const drawn = (i: number, as: "hex" | "base64url" | "base64") => createHash("sha256").update(`draw ${i}`).digest(as);
    for (const as of ["hex", "base64url", "base64"] as const) {
      // Whole, and 40 characters long as the secret half of some cloud keys.
      for (const cut of [44, 40]) {
        // Alone, then behind or before a long path that would dilute it.
        for (const [before, after] of [["", ""], [`example.org/${"a-long-path/".repeat(8)}`, ""], ["", `/${"a-long-path/".repeat(8)}`]]) {
          const all = Array.from({ length: 2000 }, (_, i) => `${before}${drawn(i, as).slice(0, cut)}${after}`);
          expect(all.filter((value) => !looksSecret(value))).toEqual([]);
        }
      }
    }
  });

  it("a drawn value of letters alone is seen most of the time, which the README says", () => {
    const letters = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const all = Array.from({ length: 2000 }, (_, i) => [...createHash("sha512").update(`draw ${i}`).digest()]
      .filter((byte) => byte < 208).slice(0, 40).map((byte) => letters[byte % 52]).join(""));
    expect(all.filter(looksSecret).length / all.length).toBeGreaterThan(0.96);
  });

  it("the installer takes no token in the kit's address, and does not repeat it", () => {
    const setup = join(dirname(fileURLToPath(import.meta.url)), "..", "setup.mjs");
    const said = (address: string) => spawnSync(process.execPath, [setup, "--kit", address], { encoding: "utf8" });
    const value = `ghp_${HEX.slice(0, 20)}`;
    const as = (scheme: string, ...before: string[]) => `${scheme}://${before.join(":")}@example.org/kit.git`;
    for (const address of [as("https", "sometoken"), as("https", "someone", "word"), as("HTTP", "sometoken"),
      "https://sometoken%40example.org/kit.git", as("ssh", "git", "sometoken"), as("ssh", "git", "some/word"), "https://example.org/kit.git?key=sometoken",
      as("ssh", "me@example.com", "sometoken"), as("ssh", "me%40example.com", "sometoken"), as("https", "me@example.com", "sometoken"), as("git", "sometoken"),
      "https://sometoken%2540example.org/kit.git", `${["me@example.com", "sometoken"].join(":")}@example.org:some/kit.git`,
      `${["git", "sometoken"].join(":")}@example.org:some/kit.git`, `${["git", "some/word"].join(":")}@example.org:some/kit.git`,
      "https://example.org/kit.git#sometoken", "https://example.org/kit.git%3Fkey=sometoken", `https://example.org/${value}/kit.git`,
      `https://example.org/${HEX.slice(0, 32)}/kit.git`, `git@example.org:${HEX.slice(0, 32)}/kit.git`, "https://example.org/%E0%A4%A/sometoken"]) {
      const { status, stdout, stderr } = said(address);
      expect([address, status, stdout]).toEqual([address, 2, ""]);
      for (const part of ["sometoken", "word", HEX.slice(0, 20)]) expect(stderr.replace("token or password", "")).not.toContain(part);
    }
    // A plan each: nothing is fetched.
    for (const address of ["ssh://git@example.org/some/kit.git", "ssh://git@example.org:2222/some/kit.git", "git@example.org:some/kit.git", "https://example.org/some-owner/some-long-kit-name-2030.git"]) {
      expect([address, said(address).status]).toEqual([address, 0]);
    }
  }, 60_000);

  it("names a person writes are not taken for secrets", () => {
    for (const name of ["example/a-rather-long-repository-name", "Example-Owner/Dynamic-Pricing-Models-V2", "https://example.org/settings/personal-access-tokens/2030","ZEPHYR-backup-before-20300529-172422", "Some-Long-Library-V2-2030", "server-12-read-only-pass", "pull_requests : écriture",
      "la machine numéro 2 pousse son travail et ouvre des demandes de fusion"]) expect(looksSecret(name)).toBe(false);
  });

  it("an unknown field refuses the list, and its name is not repeated", () => {
    expect(refusal(list(one({ value: "x" })))).toBe("accès n° 1 : un champ inconnu");
    expect(refusal({ v: 1, accesses: [], token: "x" })).not.toContain("token");
  });

  it("one wrong access refuses them all, and its place is said", () => {
    expect(refusal(list(one(), one({ id: "b", ends: "demain" })))).toContain("accès n° 2");
    expect(refusal(list(one(), one()))).toContain("même id");
  });

  it.each(["http://example.org/x", `https://${["someone", "word"].join(":")}@example.org/`, "https://someone@example.org/","https://example.org/?t=1", "https://example.org/#t", "javascript:alert(1)", "example"])(
    "a page's address is a plain https one: %s", (renew) => { expect(refusal(list(one({ renew })))).toContain("renew"); });

  it.each(["2030-02-30", "2030-13-01", "30/03/2030", 20300326])("a day is a real one: %s", (ends) => {
    expect(refusal(list(one({ ends })))).toContain("ends");
  });
});

describe("the state of an access", () => {
  const at = (ends: string | null, renews = false) => { const s = show(read({ ends, renews }), "2030-03-12"); return [s.state, s.days]; };
  it("counts whole days, the last day included", () => {
    expect(at("2030-03-11")).toEqual(["expired", -1]);
    expect(at("2030-03-12")).toEqual(["soon", 0]);
    expect(at("2030-03-26")).toEqual(["soon", 14]);
    expect(at("2030-03-27")).toEqual(["ok", 15]);
    expect(at("2030-04-01")).toEqual(["ok", 20]); // across the change of hour
  });
  it("says what has no known end, what has none, and what renews itself", () => {
    expect(at(null)).toEqual(["unknown", null]);
    expect(at("never")).toEqual(["endless", null]);
    expect(at("2030-03-13", true)).toEqual(["auto", 1]);
    expect(at("2030-03-01", true)).toEqual(["expired", -11]); // the renewal stopped
  });
  it("puts the most urgent first", () => {
    const all = readList(list(one({ id: "ok" }), one({ id: "none", ends: null }), one({ id: "late", ends: "2029-01-01" }), one({ id: "near", ends: "2030-03-14" })));
    expect(ordered(all, "2030-03-10").map((a) => a.id)).toEqual(["late", "near", "none", "ok"]);
  });
});

describe("the file", () => {
  let dir = "";
  beforeEach(() => { dir = mkdtempSync(join(tmpdir(), "acces-")); });
  afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

  it("is written and read back; there is none at first", () => {
    const file = join(dir, "data", "acces.json");
    expect(loadList(file)).toBeNull();
    saveList(file, [read({})]);
    expect(loadList(file)).toEqual([read({})]);
  });

  it("is its owner's alone at each writing, whatever a cut or a hand left there", () => {
    const file = join(dir, "acces.json");
    for (const left of [file, `${file}.new`]) writeFileSync(left, "{}", { mode: 0o644 });
    saveList(file, [read({})]);
    expect(othersMayRead(file)).toBe(false);
    expect(readdirSync(dir)).toEqual(["acces.json"]);
    if (process.platform !== "win32") {
      expect(statSync(file).mode & 0o777).toBe(0o600);
      chmodSync(file, 0o644);
      expect(othersMayRead(file)).toBe(true);
    }
  });

  it("broken, it is refused without a word of it", () => {
    const file = join(dir, "acces.json");
    writeFileSync(file, `{"v":1, ${FAKES[0]}`);
    expect(() => loadList(file)).toThrow("la liste n'est pas du JSON valide");
    expect(() => loadList(dir)).toThrow("la liste ne peut pas être lue");
  });

  it("a list with a secret is not written", () => {
    const file = join(dir, "acces.json");
    saveList(file, [read({})]);
    expect(() => saveList(file, [{ ...read({}), purpose: FAKES[0] as string }])).toThrow(ListError);
    expect(readFileSync(file, "utf8")).not.toContain(FAKES[0]);
  });
});

describe("the token cards", () => {
  const cards = { v: 1, cards: { "zephyr-sessions": { about: "les sessions", machine: "zephyr", ssh: "zephyr", days: 90, permissions: { contents: "read", workflows: "write" }, repositories: ["one", "two"] } } };
  it("give accesses, the end unknown until it is written down", () => {
    expect(fromCards(cards)).toEqual([expect.objectContaining({
      id: "zephyr-sessions", machine: "zephyr", purpose: "les sessions", rights: ["contents : lecture", "workflows : écriture"], reach: ["one", "two"], ends: null, renews: false })]);
    expect(() => fromCards({ v: 2 })).toThrow(ListError);
  });
  it("keep what was written here by hand, and the other accesses", () => {
    const mine = [read({ ends: "2030-01-01", checked: "2029-12-01" }), read({ id: "other" })];
    const { list: next, added, changed } = merge(mine, fromCards(cards));
    expect([added, changed]).toEqual([[], ["zephyr-sessions"]]);
    expect(next.map((a) => [a.id, a.ends, a.checked])).toEqual([["zephyr-sessions", "2030-01-01", "2029-12-01"], ["other", "2030-03-26", null]]);
    expect(merge(next, fromCards(cards))).toMatchObject({ added: [], changed: [] });
  });
});
