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

The page and the server are built on a kit that is not published: this repository holds the app's own code (`src/`,
`web/`) and names the kit it takes (`kit.json`), never the kit's files (`.gitignore`'s block). So today the app
installs only where that kit can be reached:

```powershell
node setup.mjs --kit <the kit's folder or git address>            # the plan
node setup.mjs --kit <the kit's folder or git address> --apply    # lays the kit out of git, installs, builds
node tools/app.mjs open                                           # http://127.0.0.1:9150/
pnpm test; pnpm typecheck; pnpm lint
```

The rules of the list need no kit: `npm ci --prefix ci --ignore-scripts`, then
`ci/node_modules/.bin/vitest run tests/access.test.ts tests/entry.test.ts`.

## Next

1. This list, read only.
2. Reminders before an end, each way to be told turned on by its owner; what it adds to the port is read for security.
3. An access of the owner's own, so that the other accounts of the computer get nothing. It comes before the deposit.
4. The deposit: a hidden field that hands a value to the target machine's own vault command and forgets it. Its own
   pull request, reviewed for security by someone else before any merge.

Licence: [PolyForm Noncommercial 1.0.0](LICENSE.md).
