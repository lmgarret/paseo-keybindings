<p align="center"><img src="assets/icon.svg" width="112" alt="Keybindings logo"></p>

<h1 align="center">Keybindings</h1>

<p align="center">VS Code-style, focus-aware keyboard shortcuts for the Paseo desktop and web app.</p>

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/keyboard-shortcuts.png" alt="Keyboard Shortcuts table listing Paseo shortcuts and a user Ctrl+C binding with a when clause"><br>
      <sub><b>Keyboard Shortcuts</b>: every command and Paseo shortcut, searchable, with a key recorder.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/json-editor.png" alt="keybindings.json editor with syntax highlighting and the commands reference"><br>
      <sub><b>keybindings.json</b>: JSON editor with validation, completion, and a commands reference.</sub>
    </td>
  </tr>
</table>

One `keybindings.json` of `{ key, command, when }` entries remaps both the plugin's commands (copy,
paste, cursor movement, terminal keys) and Paseo's own actions (workspaces, panes, tabs, composer).
A `when` clause lets the same key do different things in the terminal and in chat.

No bindings ship by default: until you add one, every key behaves as before.

## Install

Requires Paseo 0.17.3 or later, with plugins enabled (Settings → Plugins).

Install it from the Paseo plugin registry:

```bash
paseo plugin add lmgarret/keybindings
```

Or directly from npm or GitHub:

```bash
paseo plugin install npm:@lmgarret/paseo-keybindings
paseo plugin install github:lmgarret/paseo-keybindings
```

## Quick start

Open the Command Center (Cmd/Ctrl+K) and type `key`:

<p align="center">
  <img src="assets/screenshots/command-center.png" width="480" alt="Command Center showing the two Preferences: Open Keyboard Shortcuts entries">
</p>

- **Preferences: Open Keyboard Shortcuts**: a searchable table of every command and Paseo
  shortcut. Click the pencil on a row, press the new key combination, then Enter.
- **Preferences: Open Keyboard Shortcuts (JSON)**: edit `~/.paseo/keybindings.json` directly, with
  validation and completion (Ctrl+Space).

Changes apply as soon as you save. No reload needed.

### Example: Ctrl+C copies in chat, interrupts in the terminal

Useful on macOS when a tool like Karabiner-Elements maps Cmd shortcuts to Ctrl but leaves raw
Ctrl+C to the terminal:

```json
[
  { "key": "ctrl+c", "command": "editor.copy", "when": "!terminalFocus && hasSelection" }
]
```

With text selected in chat, the composer, or agent output, Ctrl+C copies it. In a focused terminal
it still reaches the shell as SIGINT.

### Example: mouse bindings

Mouse buttons and the wheel work like keys, with modifiers and `when` clauses:

```json
[
  { "key": "rightclick", "command": "terminal.paste", "when": "terminalFocus" },
  { "key": "alt+wheeldown", "command": "workspace.tab.navigate.relative", "args": { "delta": 1 } }
]
```

### Example: move a Paseo shortcut

As in VS Code, bind the new key and free the old one with a `-command` entry:

```json
[
  { "key": "cmd+d", "command": "workspace.pane.split.right" },
  { "key": "cmd+\\", "command": "-workspace.pane.split.right" }
]
```

## Documentation

- [Editing bindings](docs/editing.md): the Keyboard Shortcuts table and the JSON editor.
- [Reference](docs/reference.md): binding format, keys and mouse buttons, `when` contexts, commands,
  Paseo actions, and precedence.
- [Limitations](docs/limitations.md): platforms, how the Paseo integration works, known gaps.
- [Development](docs/development.md): local install, tests, and source layout.

## License

[MIT](LICENSE)
