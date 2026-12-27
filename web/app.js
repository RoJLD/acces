// Accès's page: the list of accesses, the most urgent first. It only reads. The answer is `no-store` and stays out of
// the kit's kept reads (/kit/reads.js), so nothing of the list is left on a device.
import { STATE_WORDS, endText, summary } from "/words.js";

const $ = (id) => document.getElementById(id);

/** An element, its text set as text: nothing of the list is ever read as HTML. */
function make(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function link(text, href) {
  const a = make("a", text);
  a.href = href; // an https page the server has checked (src/access.ts)
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

function card(access) {
  const word = STATE_WORDS[access.state];
  const li = make("li", "", "card access");
  li.dataset.state = access.state;
  const head = make("div", "", "access-head");
  head.append(make("h2", access.id), make("span", `${word.icon} ${word.text}`, "tag state"));
  const facts = make("dl");
  const fact = (name, value) => { if (value) facts.append(make("dt", name), make("dd", value)); };
  fact("Fin", endText(access));
  fact("Machine", access.machine);
  fact("Service", access.service);
  fact("Ouvre", access.reach.join(", "));
  fact("Droits", access.rights.join(", "));
  fact("Contrôlé", access.checked || "jamais noté");
  const doors = make("p", "", "doors");
  if (access.renew) doors.append(link("Renouveler", access.renew));
  if (access.revoke) doors.append(link("Couper", access.revoke));
  li.append(head, make("p", access.purpose), facts, doors);
  return li;
}

async function refresh() {
  let body;
  try {
    const r = await fetch("/api/accesses", { cache: "no-store" });
    body = await r.json();
    if (!r.ok) throw new Error(body.error);
  } catch (e) {
    // An old list on the screen would pass for today's.
    $("list").replaceChildren();
    $("summary").textContent = body && body.error ? `La liste est refusée : ${e.message}.` : "Le serveur ne répond pas : la liste n'est pas affichée.";
    return;
  }
  $("summary").textContent = body.missing ? "Aucune liste sur ce PC pour l'instant (data/acces.json)." : summary(body.accesses);
  $("list").replaceChildren(...body.accesses.map(card));
}

if (globalThis.hubui && globalThis.hubui.status) globalThis.hubui.status.mount({ health: "/api/health" });
if (globalThis.hubui && globalThis.hubui.look) globalThis.hubui.look.mount("#look").catch(() => undefined);
document.addEventListener("hubui:status", refresh);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
refresh();

// The browser installs the app and opens it offline; a refusal (a browser without it) changes nothing.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
