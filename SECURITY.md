# Security

## Reporting a vulnerability

Please report it privately, through GitHub's private vulnerability reporting: the **Security** tab of this repository,
then **Report a vulnerability**. Do not open a public issue for it. Never put a real token in a report.

## What matters here

Accès lists tokens, keys and logins without holding any. What it must never do:

- keep, show, log or repeat a value: a text with the form of a secret refuses the list, and the refusal names its place only;
- ask for one: no field of its page takes a token or a password;
- publish the list: it names machines and private repositories. It stays in `data/`, out of git, and the server sends
  it with `Cache-Control: no-store`, on 127.0.0.1;
- run anything from the list: its texts are written as text, and its links are plain `https` addresses;
- print or keep a token given in the kit's address, before the host, as a parameter or as a fragment: `setup.mjs` refuses
  these three always. In the path it refuses the common forms only.

A report on any of these is in scope.

## What answers on the port

`src/surface.ts` holds all of it: the page, `GET /api/health`, `GET /api/accesses` and the kit's styles under `/ui`. The
kit's template also has notifications, a messaging robot's setting, a mailbox's, updates and developer routes: this
app takes none of them (`kit.json`, `declined`). Two tests fail if one comes back: `tests/entry.test.ts` reads the sources, in the
public CI too; `tests/surface.test.ts` asks the real server, where the kit is.

## The reminders

`src/remind.ts` is a command of its own: the server does not import it. `src/notify.ts` alone runs another program, the
desktop's notification: its script is fixed, and the texts are given beside it, never inside. A notification holds numbers and no
name. Nothing leaves the computer.

It keeps a second file beside the list, `data/reminders.json`: the names of the accesses and their last days, to say each
reminder once. It is as private as the list, out of git and written the same way. Schedule the `--notify` form only: the
other prints the names, which a scheduler may keep.

## Known limits

- **Every account of the computer can read the list while the app runs.** The file is closed to the others, but a local
  port has no owner: any program of any account may ask 127.0.0.1. On a computer shared with people or services you do
  not trust, do not run it. An access of the owner's own comes before anything on this page takes a value.
- **Never put this app behind a proxy or a tunnel.** It has no sign-in: the check of the host's name is its only gate, and
  a proxy that rewrites that name publishes the list to whoever reaches it. The kit's command that opens an app at a
  public address (`place`) is not for this one.
- The check of a secret's form is a net, not a proof: a short password, or a value of small letters only, passes. Never
  type one, not even in `purpose`.
- Copies: a tool that backs up `data/` takes the list along. It is not encrypted here.
- Under Windows a file has the rights of its folder: the app closes nothing by itself there.

## Changing it

`kit.json` names the commit of the kit that the installer fetches and runs, and `setup.mjs` runs it. A pull request that
changes either, `src/surface.ts`, `src/node/server.ts`, `src/notify.ts`, `tests/entry.test.ts`, `ci/` or `.github/` is read line by line before a merge.

## Supported versions

The `main` branch.
