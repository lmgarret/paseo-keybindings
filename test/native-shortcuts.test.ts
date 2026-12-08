import { afterEach, describe, expect, it } from "vitest";
import {
  ALL_COMMANDS,
  offeredCommands,
  PASEO_ACTION_NAMES,
  PASEO_COMMANDS,
  preferredCommand,
  resolveCommand,
} from "../client/catalog";
import { compileKeybindings, dispatchKeybinding } from "../client/keybindings";
import { parseChord } from "../client/keys";
import {
  LEGACY_SHORTCUTS,
  nativeShortcuts,
  REGISTRY_SHORTCUTS,
  setPaseoActionRegistry,
} from "../client/native-shortcuts";
import { PASEO_COMMAND_IDS, paseoTrigger } from "../client/paseo-actions";
import { buildRows, editRow, nativeRows, removeRow, writtenCommand } from "../client/table-model";
import { analyzeUserKeybindings } from "../client/user-bindings";

const MAC = { mac: true, desktop: true };

afterEach(() => setPaseoActionRegistry(false));

// Paseo 0.20 renamed actions but kept binding ids, and the user's rebinds are stored by binding id.
// Commands keep their pre-0.20 ids, so a keybindings.json works on every Paseo version.
describe("Paseo before 0.20 and 0.20+", () => {
  const registry = new Map(REGISTRY_SHORTCUTS.map((s) => [s.id, s]));

  it("has every pre-0.20 binding in 0.20, with the same command and args", () => {
    for (const legacy of LEGACY_SHORTCUTS) {
      const current = registry.get(legacy.id);
      expect(current, legacy.id).toBeDefined();
      expect({ command: current!.command, args: current!.args }, legacy.id).toEqual({
        command: legacy.command,
        args: legacy.args,
      });
    }
  });

  it("offers every command of both versions, except hold-to-cycle ones", () => {
    const ids = PASEO_COMMANDS.map((c) => c.id);
    for (const s of [...LEGACY_SHORTCUTS, ...REGISTRY_SHORTCUTS]) {
      expect(ids.includes(s.command), s.command).toBe(!s.hold);
      expect(PASEO_COMMAND_IDS.includes(s.command), s.command).toBe(!s.hold);
    }
  });
});

describe("setPaseoActionRegistry", () => {
  it("defaults to the pre-0.20 table and switches to the 0.20 one", () => {
    expect(nativeShortcuts()).toBe(LEGACY_SHORTCUTS);
    setPaseoActionRegistry(true);
    expect(nativeShortcuts()).toBe(REGISTRY_SHORTCUTS);
    setPaseoActionRegistry(false);
    expect(nativeShortcuts()).toBe(LEGACY_SHORTCUTS);
  });

  it("drives rows and triggers", () => {
    const hasSwitcher = () => nativeRows(MAC).some((r) => r.command === "workspace.switcher.next");
    expect(hasSwitcher()).toBe(false);
    setPaseoActionRegistry(true);
    expect(hasSwitcher()).toBe(true);
    expect(paseoTrigger("workspace.navigate.relative", { delta: 1 }, MAC, {})?.strokes.length).toBe(1);
  });

  it("never presses a hold-to-cycle key, and shows it read-only", () => {
    setPaseoActionRegistry(true);
    expect(paseoTrigger("workspace.switcher.next", undefined, MAC, {})).toBeNull();
    const row = nativeRows(MAC).find((r) => r.command === "workspace.switcher.next");
    expect(row?.readOnly).toMatch(/Held to cycle/);
  });
});

describe("Paseo 0.20 action names", () => {
  it("resolve to the pre-0.20 command and the args they imply, with or without paseo/", () => {
    expect(resolveCommand("paseo/workspace.next", undefined)).toEqual({ command: "workspace.navigate.relative", args: { delta: 1 } });
    expect(resolveCommand("workspace.tab.previous", undefined)).toEqual({
      command: "workspace.tab.navigate.relative",
      args: { delta: -1 },
    });
    expect(resolveCommand("paseo/project.open", undefined)).toEqual({ command: "agent.new", args: undefined });
    expect(resolveCommand("paseo/workspace.navigate.index", { index: 3 })).toEqual({
      command: "workspace.navigate.index",
      args: { index: 3 },
    });
    expect(resolveCommand("workspace.navigate.relative", { delta: 1 })).toEqual({
      command: "workspace.navigate.relative",
      args: { delta: 1 },
    });
  });

  it("never shadow another command's id or alias", () => {
    const taken = new Set(ALL_COMMANDS.flatMap((c) => [c.id, ...(c.aliases ?? [])]));
    for (const name of PASEO_ACTION_NAMES) {
      for (const alias of name.aliases ?? []) expect(taken.has(alias), alias).toBe(false);
      expect(taken.has(name.id), name.id).toBe(false);
    }
  });

  it("run with the implied args", () => {
    const seen: unknown[] = [];
    const compiled = compileKeybindings([{ key: "ctrl+j", command: "paseo/workspace.tab.next" }]);
    dispatchKeybinding(compiled, parseChord("ctrl+j"), {}, {
      "workspace.tab.navigate.relative": (args) => (seen.push(args), true),
    });
    expect(seen).toEqual([{ delta: 1 }]);
  });

  it("validate without diagnostics", () => {
    const text = JSON.stringify([
      { key: "ctrl+j", command: "paseo/workspace.next" },
      { key: "ctrl+k", command: "-workspace.previous" },
    ]);
    expect(analyzeUserKeybindings(text).diagnostics).toEqual([]);
  });

  it("are preferred only on Paseo 0.20 and later", () => {
    expect(preferredCommand("workspace.navigate.relative", { delta: -1 })).toEqual({
      command: "workspace.navigate.relative",
      args: { delta: -1 },
    });
    expect(offeredCommands()).toBe(ALL_COMMANDS);
    setPaseoActionRegistry(true);
    expect(preferredCommand("workspace.navigate.relative", { delta: -1 })).toEqual({
      command: "paseo/workspace.previous",
      args: undefined,
    });
    expect(preferredCommand("agent.new", undefined).command).toBe("paseo/project.open");
    expect(preferredCommand("editor.copy", undefined).command).toBe("editor.copy");
    const offered = offeredCommands().map((c) => c.id);
    expect(offered).toContain("paseo/workspace.next");
    expect(offered).not.toContain("workspace.navigate.relative");
    expect(offered).toContain("editor.copy");
  });

  it("are shown and written by the table on Paseo 0.20 and later; user rows keep their spelling", () => {
    setPaseoActionRegistry(true);
    const text = JSON.stringify([{ key: "ctrl+j", command: "workspace.navigate.relative", args: { delta: 1 } }]);
    const user = analyzeUserKeybindings(text);
    const rows = buildRows([], user, { platform: MAC, overrides: {}, menuShortcuts: [] });
    const native = rows.find((r) => r.source === "paseo" && r.title === "Previous workspace")!;
    expect(native.name).toBe("paseo/workspace.previous");
    expect(writtenCommand(native)).toEqual({ command: "paseo/workspace.previous", args: undefined });
    expect(rows.find((r) => r.source === "user")!.name).toBeUndefined();

    // Saving a Paseo row unchanged writes nothing; removing it writes the 0.20 name.
    expect(editRow(text, user, native, { key: native.key, ...writtenCommand(native) } as never).text).toBe(text);
    expect(removeRow(text, user, native).text).toContain('"-paseo/workspace.previous"');
  });
});
