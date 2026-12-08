# Development

```bash
npm install
npm run typecheck && npm test
paseo plugin install /absolute/path/to/paseo-keybindings
# after edits
paseo plugin reload paseo-keybindings
```

## Source layout

```text
index.client.tsx       listener, live user bindings, screens, Command Center items
index.server.ts        keybindings.read / keybindings.write / keybindings.watch
server/store.ts        file read, compare-and-swap write, directory watch
shared/contracts.ts    RPC and subscription contracts
client/web.ts          only DOM module: key/mouse listeners, contexts, commands, recorder, editor helpers
client/shortcuts-screen.tsx, binding-dialog.tsx   Keyboard Shortcuts table
client/json-screen.tsx, code-editor.tsx           JSON editor
client/jsonc.ts        JSONC tokenizer, parser with ranges, formatter
client/user-bindings.ts  validation and comment-preserving edits of the user file
client/table-model.ts  table rows and row actions
client/completions.ts, editor-ops.ts, catalog.ts
client/keys.ts         key string parsing, event normalization
client/mouse.ts        mouse button and wheel events as chords, wheel step detection
client/when.ts         when-clause compiler
client/keybindings.ts  binding compilation and resolution
client/text-motion.ts  word/line boundaries for inputs
client/defaults.ts     default bindings
client/native-shortcuts.ts  Paseo's built-in shortcuts: picks the table for the running Paseo
client/native-shortcuts-legacy.ts    generated table for Paseo before 0.20 (`npm run native:extract`)
client/native-shortcuts-registry.ts  generated table for Paseo 0.20 and later
client/menu-shortcuts.ts    Paseo's desktop menu shortcuts, maintained by hand
client/paseo-actions.ts     Paseo's key syntax, current keys (with rebinds), synthetic key events
scripts/               native shortcut extraction from an installed Paseo app
test/                  vitest unit tests (pure modules and the file store)
```

## Updating for a new Paseo release

Run `npm run native:extract` (optionally `-- /path/to/Paseo.app`) against a new Paseo release and
review the diff: new Paseo actions become commands with no code change.

Paseo 0.20 moved its shortcuts from a binding table to an action registry (`actionId: "paseo/…"`).
The plugin supports both: the script detects the app's format and writes
`client/native-shortcuts-legacy.ts` (before 0.20) or `client/native-shortcuts-registry.ts` (0.20 and
later), and the plugin picks a table at load time (0.20 and later have `client.addAction`). Binding
ids did not change, so Paseo rebinds carry over. Commands keep their pre-0.20 ids: the script maps
renamed 0.20 actions back (`REGISTRY_COMMANDS`), and `test/native-shortcuts.test.ts` fails if a
pre-0.20 binding has a different command or args in 0.20. The desktop menu's
shortcuts are not extracted: compare `client/menu-shortcuts.ts` with `buildApplicationMenuTemplate`
in the app's `app.asar`. `test/catalog.test.ts`
fails if one of the plugin's commands now shares an id or label with a Paseo action. The runtime
handles that (Paseo's implementation first), but check that the plugin's fallback still makes sense.

## Releasing

Git tags are the version: `package.json` keeps `0.0.0`, and the Release workflow stamps the tag's
version before publishing. Either push a `vX.Y.Z` tag, or run the Release workflow from the Actions
tab, which picks the next version from the commits since the last tag. Both publish
`@lmgarret/paseo-keybindings` to npm and create a GitHub release with a generated changelog.

npm publishing uses trusted publishing: the package's settings on npmjs.com trust the
`lmgarret/paseo-keybindings` repository, the `release.yml` workflow, and the `release`
environment, so no npm token is stored. The Paseo plugin registry lists the npm package and opens
its own bump pull request for each new version; a maintainer there merges it.
