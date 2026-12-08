#!/usr/bin/env node
// Regenerates a table of Paseo's own shortcuts from an installed Paseo app, so the Keyboard Shortcuts
// table can show them and flag user bindings that shadow them. Paseo 0.20 moved its shortcuts to an
// action registry, so there are two tables, picked at runtime (see client/native-shortcuts.ts):
//
//   client/native-shortcuts-legacy.ts    Paseo before 0.20 (binding table, `action` + `payload`)
//   client/native-shortcuts-registry.ts  Paseo 0.20 and later (`actionId: "paseo/…"`)
//
//   npm run native:extract                       # /Applications/Paseo.app
//   npm run native:extract -- /path/to/Paseo.app
//
// The app's format picks the file it writes. Run it when Paseo changes its shortcuts, then review the
// diff: a new native action that overlaps a catalog command fails test/catalog.test.ts.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = process.argv[2] ?? "/Applications/Paseo.app";
const jsDir = path.join(app, "Contents/Resources/app-dist/_expo/static/js/web");
const bundle = fs
  .readdirSync(jsDir)
  .filter((name) => /^index-.*\.js$/.test(name))
  .map((name) => path.join(jsDir, name))
  .sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0];
if (!bundle) throw new Error(`No app bundle in ${jsDir}`);
const plist = fs.readFileSync(path.join(app, "Contents/Info.plist"), "utf8");
const version = /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/.exec(plist)?.[1] ?? "unknown";
const source = fs.readFileSync(bundle, "utf8");

/** The object or array literal starting at `start`, evaluated. */
function literalAt(start) {
  let depth = 0;
  let inString = false;
  let i = start;
  for (; i < source.length; i++) {
    const ch = source[i];
    if (inString) {
      if (ch === "\\") i++;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") depth++;
    else if ((ch === "}" || ch === "]") && --depth === 0) break;
  }
  return Function(`return (${source.slice(start, i + 1)})`)();
}

function literals(pattern) {
  const found = [];
  for (let match; (match = pattern.exec(source)); ) found.push(literalAt(match.index));
  return found;
}

const SCOPES = { "message-input": "composer", editable: "text field", terminal: "terminal", other: "outside text fields" };
function note(when) {
  const parts = [];
  const scopes = when.focusScope === undefined ? [] : [when.focusScope].flat();
  if (scopes.length) {
    const all = ["message-input", "editable", "other"].every((s) => scopes.includes(s));
    parts.push(all ? "not in terminal" : `focus: ${scopes.map((s) => SCOPES[s] ?? s).join(" or ")}`);
  }
  if (when.terminal === false && !parts.includes("not in terminal")) parts.push("not in terminal");
  if (when.editable === false) parts.push("not in a text field");
  return parts.join(", ") || undefined;
}

// ---------------------------------------------------------------------------
// Paseo before 0.20: {id:"…",action:"…",combo:"…",when:{…},payload:{…},help:{label:"…"}}

// Our command id: Paseo's action id, except composer actions, which Paseo multiplexes through
// "message-input.action" and a payload kind (exposed as "message-input.<kind>", Paseo's own names).
function legacyCommand(b) {
  if (b.action === "message-input.action" && b.payload?.kind) return `message-input.${b.payload.kind}`;
  return b.action;
}

function legacyRows() {
  const rows = [];
  for (const b of literals(/\{id:"[a-z0-9-]+",action:"[a-z.-]+",combo:"/g)) {
    if (!b.help) continue; // Internal bindings (e.g. dictation confirm on Enter) are not listed by Paseo either.
    const row = { id: b.id, command: legacyCommand(b), label: b.help.label, combo: b.combo };
    if (row.command !== b.action) row.action = b.action;
    // Command args from the payload: { delta } for relative navigation. Index navigation takes
    // { index } from the binding, not from the table.
    if (b.payload?.type === "delta") row.args = { delta: b.payload.delta };
    if (b.when?.mac !== undefined) row.mac = b.when.mac;
    if (b.when?.desktopBindings !== undefined) row.desktop = b.when.desktopBindings;
    const n = note(b.when ?? {});
    if (n) row.note = n;
    rows.push(row);
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Paseo 0.20 and later: {id:"…",actionId:"paseo/…",combo:"…",when:{…},holdRelease:!0}, actions
// {id:"paseo/…",title:"…"}, and Settings rows {actionId:"paseo/…",labelKey:"…"}.

// Paseo 0.20 renamed or split some actions. Commands keep their pre-0.20 ids, so keybindings.json
// files work on every version. Binding ids did not change.
const REGISTRY_COMMANDS = {
  "project.open": { command: "agent.new" },
  "shortcuts-dialog.toggle": { command: "shortcuts.dialog.toggle" },
  "workspace.focus.toggle": { command: "view.toggle.focus" },
  "workspace.tab.close-current": { command: "workspace.tab.close.current" },
  "workspace.previous": { command: "workspace.navigate.relative", args: { delta: -1 } },
  "workspace.next": { command: "workspace.navigate.relative", args: { delta: 1 } },
  "workspace.tab.previous": { command: "workspace.tab.navigate.relative", args: { delta: -1 } },
  "workspace.tab.next": { command: "workspace.tab.navigate.relative", args: { delta: 1 } },
};

/** English label for a Settings label key ("settings.shortcuts.help.newTab"), or undefined. */
function labelResolver() {
  const anchor = source.indexOf('toggleCommandCenter:"');
  const start = anchor < 0 ? -1 : source.lastIndexOf("help:{", anchor);
  const help = start < 0 ? {} : literalAt(start + "help:".length);
  return (key) => {
    if (!key.includes(".")) return key; // Some rows use the English text as their key.
    if (key.startsWith("settings.shortcuts.help.")) return help[key.slice("settings.shortcuts.help.".length)];
    return undefined;
  };
}

function registryRows() {
  const titles = new Map(literals(/\{id:"paseo\/[a-z.-]+",title:"/g).map((a) => [a.id, a.title]));
  const resolve = labelResolver();
  const listed = new Map();
  for (const row of literals(/\{actionId:"paseo\/[a-z.-]+",labelKey:"/g)) listed.set(row.actionId, resolve(row.labelKey));
  if (listed.size === 0) throw new Error("No Settings → Shortcuts rows found; the bundle format changed");

  const rows = [];
  for (const b of literals(/\{id:"[a-z0-9-]+",actionId:"paseo\/[a-z.-]+",combo:"/g)) {
    if (!listed.has(b.actionId)) continue; // Internal bindings (e.g. dictation confirm on Enter) are not listed by Paseo either.
    const name = b.actionId.slice("paseo/".length);
    const mapped = REGISTRY_COMMANDS[name] ?? { command: name };
    const label = listed.get(b.actionId) ?? titles.get(b.actionId) ?? name;
    const row = { id: b.id, command: mapped.command, label, combo: b.combo };
    if (mapped.command !== b.actionId) row.action = b.actionId;
    if (mapped.args) row.args = mapped.args;
    if (b.when?.mac !== undefined) row.mac = b.when.mac;
    if (b.when?.desktop !== undefined) row.desktop = b.when.desktop;
    if (b.holdRelease) row.hold = true;
    const n = note(b.when ?? {});
    if (n) row.note = n;
    rows.push(row);
  }
  return rows;
}

// ---------------------------------------------------------------------------

const registry = /actionId:"paseo\//.test(source);
const rows = registry ? registryRows() : legacyRows();
if (rows.length === 0) throw new Error("No shortcut bindings found; the bundle format changed");
const unique = [...new Map(rows.map((row) => [JSON.stringify(row), row])).values()];

const literal = (value) =>
  value !== null && typeof value === "object"
    ? `{ ${Object.entries(value).map(([k, v]) => `${k}: ${literal(v)}`).join(", ")} }`
    : JSON.stringify(value);
const body = unique.map((row) => `  ${literal(row)},`).join("\n");
const name = registry ? "REGISTRY" : "LEGACY";
const range = registry ? "0.20 and later" : "before 0.20";
const file = registry ? "native-shortcuts-registry.ts" : "native-shortcuts-legacy.ts";
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "client", file);
fs.writeFileSync(
  out,
  `// Generated by scripts/extract-native-shortcuts.mjs from Paseo ${version}. Do not edit.
// Paseo's built-in shortcuts with their default keys, for Paseo ${range}. See client/native-shortcuts.ts.
import type { NativeShortcut } from "./native-shortcuts";

export const ${name}_SHORTCUTS_VERSION = ${JSON.stringify(version)};

export const ${name}_SHORTCUTS: readonly NativeShortcut[] = [
${body}
];
`,
);
console.error(`Wrote ${unique.length} shortcuts from Paseo ${version} to client/${file}`);
