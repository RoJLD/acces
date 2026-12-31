// The reminders: when, how often, what a locked screen shows, and what happens when a notification fails. No kit needed.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readList } from "../src/access.ts";
import { saveList } from "../src/list-file.ts";
import { callFor, notify, OFF, whyNot } from "../src/notify.ts";
import { remind } from "../src/remind.ts";
import { due, longText, shortText } from "../src/reminders.ts";

const one = (id: string, ends: string | null, renews = false) => ({ id, service: "github", machine: "zephyr", purpose: "un essai", kind: "token", ends, renews });
const list = (...accesses: ReturnType<typeof one>[]) => readList({ v: 1, accesses });
const day = (n: number) => new Date(Date.UTC(2030, 2, 1 + n)).toISOString().slice(0, 10);

describe("when", () => {
  it("14 days, 7 days and the day before, then each week once ended; each once", () => {
    const access = list(one("a", day(30)));
    let told: string[] = [];
    const said: number[] = [];
    for (let n = 0; n <= 50; n++) {
      const { standing, fresh } = due(access, day(n), told);
      if (fresh.length) said.push(30 - n);
      if (fresh.length) told = standing.map((r) => r.key);
    }
    expect(said).toEqual([14, 7, 1, -1, -8, -15]);
  });

  it("days missed (the computer was off) are caught up in one reminder", () => {
    const access = list(one("a", day(30)));
    const told = due(access, day(16), []).standing.map((r) => r.key);
    expect(due(access, day(28), told).fresh).toHaveLength(1);
  });

  it("a new end starts again; what renews itself is said only when it stopped; no end and a far end are not said", () => {
    const told = due(list(one("a", day(10))), day(0), []).standing.map((r) => r.key);
    expect(due(list(one("a", day(12))), day(0), told).fresh).toHaveLength(1);
    expect(due(list(one("a", day(1), true), one("b", "never"), one("c", day(90))), day(0), []).standing).toEqual([]);
    expect(due(list(one("a", day(-1), true)), day(0), []).fresh).toHaveLength(1);
  });

  it("an end nobody wrote down is said once", () => {
    const first = due(list(one("a", null)), day(0), []);
    expect(first.fresh).toHaveLength(1);
    expect(due(list(one("a", null)), day(300), first.standing.map((r) => r.key)).fresh).toEqual([]);
  });
});

describe("what is said", () => {
  const all = due(list(one("secretname", day(-3)), one("othername", day(0)), one("thirdname", day(1)), one("fourthname", null)), day(0), []).standing;
  it("a notification has numbers and no name", () => {
    expect(shortText(all)).toBe("1 accès terminé, 2 accès à renouveler, 1 date de fin à noter. Ouvre Accès pour voir lesquels.");
    expect(shortText([])).toBeNull();
  });
  it("the terminal has the names, the most urgent first", () => {
    expect(all.map(longText)).toEqual(["secretname : terminé le 2030-02-26, il y a 3 jours", "othername : se termine le 2030-03-01, aujourd'hui",
      "thirdname : se termine le 2030-03-02, dans 1 jour", "fourthname : date de fin à noter"]);
  });
});

describe("one run", () => {
  let data = "";
  let shown: string[] = [];
  let lines: string[] = [];
  let fails = false;
  const run = (today: string, desktop = true) => remind({ data, today, desktop, say: (l) => lines.push(l), show: (_t, text) => { shown.push(text); return fails ? "panne" : null; } });
  beforeEach(() => { data = mkdtempSync(join(tmpdir(), "acces-")); shown = []; lines = []; fails = false; });
  afterEach(() => { rmSync(data, { recursive: true, force: true }); });
  const memory = () => readFileSync(join(data, "reminders.json"), "utf8");

  it("says it once, and by hand as often as asked, remembering nothing", () => {
    saveList(join(data, "acces.json"), list(one("a", day(5))));
    expect(run(day(0), false)).toBe(0);
    expect(lines).toEqual(["a : se termine le 2030-03-06, dans 5 jours"]);
    expect([run(day(0)), run(day(0)), run(day(1))]).toEqual([0, 0, 0]);
    expect(shown).toHaveLength(1);
  });

  it("a notification that failed is tried again", () => {
    saveList(join(data, "acces.json"), list(one("a", day(5))));
    fails = true;
    expect(run(day(0))).toBe(1);
    expect(memory).toThrow();
    fails = false;
    expect(run(day(0))).toBe(0);
    expect(shown).toHaveLength(2);
  });

  it("a refused list is said, without a word of it, and a missing one is not a fault", () => {
    expect(run(day(0))).toBe(0);
    writeFileSync(join(data, "acces.json"), '{"v":1,"accesses":[{"hidden":"word"}]}');
    expect(run(day(0))).toBe(1);
    expect(shown).toEqual(["La liste est refusée. Ouvre Accès pour voir pourquoi."]);
    expect(lines.join()).not.toMatch(/hidden|word/);
  });

  it("a broken memory says it again rather than never; the memory does not grow", () => {
    saveList(join(data, "acces.json"), list(one("a", day(5)), one("b", day(3))));
    writeFileSync(join(data, "reminders.json"), "{");
    expect(run(day(0))).toBe(0);
    saveList(join(data, "acces.json"), list(one("b", day(3))));
    expect(run(day(2))).toBe(0);
    expect(JSON.parse(memory())).toEqual({ v: 1, told: [`b ${day(3)} in-1`] });
  });
});

describe("the desktop's own notification", () => {
  it("never puts a text in the code it runs", () => {
    const nasty = "'; Remove-Item x; $(whoami) `n <b>";
    const windows = callFor("win32", "Accès", nasty);
    expect(windows?.args.join(" ")).not.toContain("whoami");
    expect(windows?.env["ACCES_TEXT"]).toBe(nasty);
    expect(callFor("linux", "Accès", "--help")?.args).toEqual(["--app-name=Accès", "--", "Accès", "--help"]);
  });
  it("runs the system's own program, by its whole path", () => {
    expect(callFor("win32", "a", "b", "D:\\Windows")?.program).toBe("D:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe");
    for (const windows of ["", "Windows", "\\\\server\\share", "..\\x"]) expect(callFor("win32", "a", "b", windows)).toBeNull();
    expect(callFor("linux", "a", "b")?.program).toBe("/usr/bin/notify-send");
  });
  it("turned off in Windows, it is a failure that says so, never a reminder said", () => {
    // Windows itself takes the notification without an error, so the script asks first.
    const script = callFor("win32", "a", "b", "C:\\Windows")?.args.at(-1) ?? "";
    expect(script.indexOf(`exit ${OFF}`)).toBeGreaterThan(0);
    expect(script.indexOf(`exit ${OFF}`)).toBeLessThan(script.indexOf(".Show("));
    expect(whyNot("x", OFF, false)).toContain("coupées dans Windows");
    expect([whyNot("x", 0, false), whyNot("x", 1, false), whyNot("x", null, false), whyNot("x", null, true)])
      .toEqual([null, "x a échoué", "x a échoué", "x n'a pas pu être lancé"]);
  });
  it("says where there is none", () => {
    expect(notify("Accès", "x", "plan9")).toContain("pas de notification");
  });
});
