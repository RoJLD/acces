# Accès

The list of tokens, keys and logins: what each one opens, on which machine, until when, and where to renew or cut it.
**It never holds a value.** The page is in French.

Its only input is one JSON file on your computer. It depends on no other project of its author.

## The list

`data/acces.json`, on this computer only and out of git, since it names machines and private repositories. A person or
another tool writes it; the server only reads it, at each request.

```json
{
  "v": 1,
  "accesses": [
    {
      "id": "zephyr-sessions",
      "service": "github",
      "machine": "zephyr",
      "purpose": "this machine pushes its work",
      "kind": "token",
      "rights": ["contents: write"],
      "reach": ["example/one"],
      "ends": "2030-03-26",
      "renews": false,
      "checked": null,
      "renew": "https://github.com/settings/personal-access-tokens",
      "revoke": "https://github.com/settings/personal-access-tokens"
    }
  ]
}
```

- `kind`: `app`, `token`, `key`, `login` or `password`. `ends`: a day, `"never"`, or `null` when nobody has written it down.
- `renews: true` for what renews itself, such as a GitHub App's login: it is said ended only once its day is past.
- The most urgent first: ended, to renew (14 days or less), end unknown, no end, fine, renews itself.

`node src/import-cards.ts <cards.json>` brings token cards kept by another tool into the list: a plan, then `--apply`.
The cards stay where they are: they are read from a local file and never copied here. `src/cards.ts` is the only file
that knows their shape.

## The reminders

```powershell
node src/remind.ts             # what is due, with the names, in your terminal
node src/remind.ts --notify    # a notification on this computer's desktop, with the numbers only
```

- 14 days before an end, 7 days, the day before, then each week once it has ended. An end nobody wrote down is said once.
  Days missed with the computer off are caught up in one reminder. A renewed access starts again.
- The notification says « 2 accès à renouveler » and no name, since a locked screen may show it.
- `data/reminders.json` remembers what was said, once the notification was shown: one that failed is tried again.
- Nothing is turned on: run it each day with your computer's own scheduler if you want it. Windows and Linux (`notify-send`).

It opens no port, takes no key and calls no service.

## What keeps a value out

- A closed shape: an unknown field refuses the whole list. Half a list would hide an access.
- Any text that has the form of a secret refuses it too: the known prefixes, and long runs that read as drawn at random.
  It is a net, not a proof: a short password written in `purpose` passes, and so do a few keys in 100 made of letters
  alone. It refuses a few real names by mistake (3 of 113 tried): write them another way.
- A refusal names the place, never the text. The addresses are plain `https` ones, with no parameter.
- No field of the page takes a token or a password, and nothing on the port takes a write.

**What answers on the port** (127.0.0.1, `src/surface.ts`): the page, `GET /api/health`, `GET /api/accesses` (`no-store`) and
the kit's styles under `/ui`. The kit's notifications, messaging, mailbox, update and developer routes are not in this app.

**Who can read the list.** The file: your account. The port: every account of this computer, while the app runs. They
learn what exists, not how to open it. On a computer shared with people or services you do not trust, do not run it
(SECURITY.md, « Known limits »).

## Install it

The page and the server are built on a public kit, [app-kit](https://github.com/RoJLD/app-kit): this repository holds
the app's own code (`src/`, `web/`) and names the kit it takes (`kit.json`), never the kit's files (`.gitignore`'s block).
With Node 24, pnpm and git:

```powershell
node setup.mjs                    # the plan
node setup.mjs --apply            # lays the kit out of git, installs, builds
node tools/app.mjs open           # http://127.0.0.1:9150/
pnpm test; pnpm typecheck; pnpm lint
```

Set up before 2026-12-29, from another address of the kit? Once: copy `data/acces.json` elsewhere (the app's own copies do not hold
it), then `node tools/app.mjs stop`, `git pull`, `node setup.mjs --apply`. Then `node tools/app.mjs update` works as before.

The rules of the list need no kit: `npm ci --prefix ci --ignore-scripts`, then
`ci/node_modules/.bin/vitest run tests/access.test.ts tests/reminders.test.ts tests/entry.test.ts`.

## Next

1. An access of the owner's own, so that the other accounts of the computer get nothing. It comes before the deposit.
2. The deposit: a hidden field that hands a value to the target machine's own vault command and forgets it. Its own
   pull request, reviewed for security by someone else before any merge.

Licence: [PolyForm Noncommercial 1.0.0](LICENSE.md).
