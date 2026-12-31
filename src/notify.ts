// A notification of this computer's own desktop: Windows' and Linux's. Nothing leaves the computer, and no key is needed.
import { spawnSync } from "node:child_process";
import { dirname } from "node:path";

/** The program, its fixed arguments, and what it is given beside them; null where there is no way known. */
export interface Call {
  program: string;
  args: string[];
  env: Record<string, string>;
}

/** What the script answers when Windows would show nothing: a number of its own, since PowerShell answers 1 for an error. */
export const OFF = 4;

// A fixed script: the texts come through the environment and enter as text nodes, so neither is ever read as code.
// The identifier is PowerShell's own: Windows shows no notification from a program it does not know.
const TOAST = `$ErrorActionPreference = 'Stop'
[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
$xml = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent('ToastText02')
$lines = $xml.GetElementsByTagName('text')
[void]$lines.Item(0).AppendChild($xml.CreateTextNode($env:ACCES_TITLE))
[void]$lines.Item(1).AppendChild($xml.CreateTextNode($env:ACCES_TEXT))
$id = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\\WindowsPowerShell\\v1.0\\powershell.exe'
$notifier = [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($id)
# Turned off, Windows takes the notification, shows nothing and says no error. Do not disturb is not seen here: the
# notification then goes to Windows' centre without a banner.
if ("$($notifier.Setting)" -ne 'Enabled') { exit ${OFF} }
$notifier.Show([Windows.UI.Notifications.ToastNotification]::new($xml))`;

/** The program by its whole path: a bare name would first be looked for where the command runs, then in the PATH. */
export function callFor(platform: string, title: string, text: string, windows: string = process.env["SystemRoot"] ?? "C:\\Windows"): Call | null {
  if (platform === "win32") {
    if (!/^[A-Za-z]:\\/.test(windows)) return null; // not a folder of this computer, by its whole path
    return { program: `${windows}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`, args: ["-NoProfile", "-NonInteractive", "-Command", TOAST], env: { ACCES_TITLE: title, ACCES_TEXT: text } };
  }
  if (platform === "linux") return { program: "/usr/bin/notify-send", args: ["--app-name=Accès", "--", title, text], env: {} };
  return null;
}

/** Why it was not shown, from what the program answered; null when it was handed to the desktop. */
export function whyNot(program: string, status: number | null, failed: boolean): string | null {
  if (failed) return `${program} n'a pas pu être lancé`;
  if (status === OFF) return "les notifications sont coupées dans Windows (Paramètres, Système, Notifications)";
  return status === 0 ? null : `${program} a échoué`;
}

/** Shows it; answers null, or why it could not be. What the program itself says is not repeated. */
export function notify(title: string, text: string, platform: string = process.platform): string | null {
  const call = callFor(platform, title, text);
  if (!call) return "pas de notification connue sur ce système";
  // This process's own environment goes along: the desktop is found through it, and this app puts nothing else in it.
  const r = spawnSync(call.program, call.args, { env: { ...process.env, ...call.env }, cwd: dirname(call.program), stdio: "ignore", timeout: 30_000, windowsHide: true });
  return whyNot(call.program, r.status, r.error !== undefined);
}
