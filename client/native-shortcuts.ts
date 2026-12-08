// Paseo's built-in shortcuts with their default keys. The plugin exposes each as a command (Paseo's
// implementation runs when it has a key), lists them in the Keyboard Shortcuts table, and reads the
// user's rebinds from Paseo's storage by binding id (see client/paseo-actions.ts).
//
// Paseo 0.20 moved its shortcuts to an action registry. Both versions have a generated table
// (scripts/extract-native-shortcuts.mjs); the plugin picks one when it loads. Binding ids, and so the
// user's rebinds, are the same in both, and the commands keep their pre-0.20 ids.
import { LEGACY_SHORTCUTS } from "./native-shortcuts-legacy";
import { REGISTRY_SHORTCUTS } from "./native-shortcuts-registry";

export interface NativeShortcut {
  /** Paseo binding id; Paseo stores the user's rebinds under it. */
  id: string;
  /** Command id: Paseo's action id before 0.20, or "message-input.<kind>" for composer actions. */
  command: string;
  /** Paseo's action id when it differs from `command`. */
  action?: string;
  label: string;
  /** Default key in Paseo's syntax ("Cmd+Shift+\\", "Mod+/", "Alt+Digit"). */
  combo: string;
  /** Command args this binding answers to, e.g. { delta: -1 }. */
  args?: Readonly<Record<string, unknown>>;
  /** Only on macOS (true) or only elsewhere (false). */
  mac?: boolean;
  /** Only in the desktop app (true) or only in a browser (false). */
  desktop?: boolean;
  /** Held to cycle, and runs when the modifier is released (workspace switcher): no command runs it. */
  hold?: boolean;
  /** Focus conditions, in words. */
  note?: string;
}

export { LEGACY_SHORTCUTS, REGISTRY_SHORTCUTS };

let active: readonly NativeShortcut[] = LEGACY_SHORTCUTS;

/** Picks the table: Paseo 0.20 and later (`registry`) or an earlier Paseo. */
export function setPaseoActionRegistry(registry: boolean): void {
  active = registry ? REGISTRY_SHORTCUTS : LEGACY_SHORTCUTS;
}

/** True on Paseo 0.20 and later. */
export const isPaseoActionRegistry = (): boolean => active === REGISTRY_SHORTCUTS;

/** Paseo's shortcuts in the running Paseo. */
export const nativeShortcuts = (): readonly NativeShortcut[] => active;

/** Shortcuts of every supported Paseo version, newest first, for the command catalog. */
export const ALL_NATIVE_SHORTCUTS: readonly NativeShortcut[] = [...REGISTRY_SHORTCUTS, ...LEGACY_SHORTCUTS];
