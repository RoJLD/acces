// The page's words. A state is a sign and a word, never a colour alone.
export const STATE_WORDS = {
  expired: { icon: "✕", text: "Terminé" },
  soon: { icon: "!", text: "À renouveler" },
  unknown: { icon: "?", text: "Fin inconnue" },
  endless: { icon: "∞", text: "Sans fin" },
  ok: { icon: "✓", text: "En règle" },
  auto: { icon: "↻", text: "Se renouvelle seul" },
};

const plural = (/** @type {number} */ n, /** @type {string} */ one, /** @type {string} */ many) => `${n} ${n > 1 ? many : one}`;
const inFrench = (/** @type {string} */ day) => new Date(`${day}T00:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** @param {{ends: string | null, days: number | null}} access */
export function endText({ ends, days }) {
  if (ends === null) return "pas encore notée";
  if (days === null) return "aucune : à couper à la main quand il ne sert plus";
  const left = days < 0 ? `il y a ${plural(-days, "jour", "jours")}` : days === 0 ? "aujourd'hui" : `dans ${plural(days, "jour", "jours")}`;
  return `${inFrench(ends)} (${left})`;
}

/** @param {{state: string}[]} accesses */
export function summary(accesses) {
  const count = (/** @type {string} */ state) => accesses.filter((a) => a.state === state).length;
  /** @type {[number, string, string][]} */
  const states = [
    [count("expired"), "terminé", "terminés"], [count("soon"), "à renouveler", "à renouveler"],
    [count("unknown"), "sans fin connue", "sans fin connue"], [count("endless"), "sans fin", "sans fin"],
  ];
  const said = states.filter(([n]) => n).map(([n, one, many]) => plural(n, one, many));
  const all = plural(accesses.length, "accès", "accès");
  return said.length ? `${all} : ${said.join(", ")}.` : `${all}, rien à faire.`;
}
