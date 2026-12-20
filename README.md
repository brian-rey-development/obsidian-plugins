# Obsidian plugins

This repository holds eight plugins and a Spider-Man theme for [Obsidian](https://obsidian.md). They are plain JavaScript and CSS so you can install them without a build step. I use them on macOS with Obsidian 1.15.1, and the theme uses the Avenir Next font that ships with macOS.

![Obsidian with the Spider-Man theme, split between light mode and dark mode](assets/cover.png)

| Folder | What it does |
|---|---|
| [`plugins/slashpad`](plugins/slashpad) | Type `/` to insert a snippet. Turns pasted SVG diagrams into figures that work in light and dark mode, and sorts new attachments into `Media/SVG` and `Media/Images`. |
| [`plugins/spider-toggle`](plugins/spider-toggle) | Click the spider in the top left corner to switch between light and dark mode. Needs the Spider-Man theme. |
| [`plugins/paste-reflow`](plugins/paste-reflow) | Joins hard-wrapped pasted lines into paragraphs and converts LaTeX delimiters to Obsidian math. |
| [`plugins/plain-code-files`](plugins/plain-code-files) | Creates, opens and edits code files with syntax highlighting. |
| [`plugins/exercise-blocks`](plugins/exercise-blocks) | Turns an `exercise` code block into a card with a checked answer, a hint and a solution. |
| [`plugins/mistake-log`](plugins/mistake-log) | Collects failed exercises and `[!mistake]` callouts in one note. |
| [`plugins/callout-recall`](plugins/callout-recall) | Reviews question and definition callouts with spaced repetition. |
| [`plugins/auto-linker`](plugins/auto-linker) | Links the first mention of each note title and suggests links while you type. |
| `themes/Spider-Man` | Light mode is Peter Parker in red and blue. Dark mode is Miles Morales in black and red. |

## Theme callouts

Every callout is a comic panel with a tag, an icon and a hard shadow. The theme has a style for `idea`, `definition`, `formula`, `example`, `question`, `mistake`, `summary`, `tip` and the standard types.

![Callouts in light mode on the left and dark mode on the right](assets/callouts.png)

## Install

Download or clone this repository. Then run these commands from its folder with the path of your vault.

```sh
VAULT="/path/to/vault"
mkdir -p "$VAULT/.obsidian/plugins" "$VAULT/.obsidian/themes"
rsync -a --exclude src --exclude README.md plugins/ "$VAULT/.obsidian/plugins/"
cp -R themes/* "$VAULT/.obsidian/themes/"
```

The `main.js` files in the repository are already built, so you do not need Node to install.

Then enable the plugins in **Settings → Community plugins** and pick the theme in **Settings → Appearance**.

To add a snippet, edit `plugins/slashpad/snippets.json` in this repository and mark the cursor position with `{{cursor}}`. Then copy the files again and run **Reload snippets** from the command palette. The copy overwrites the snippets in your vault so always edit them in the repository.

## Repository layout

```
.
├── plugins/
│   └── <plugin>/
│       ├── manifest.json   Obsidian plugin id, name and version
│       ├── main.js         generated bundle that Obsidian loads, do not edit
│       ├── styles.css      plugin styles, when the plugin has any
│       ├── README.md       what the plugin does and how its source is organized
│       └── src/            the source, split into small modules
│           ├── main.js     the plugin class that wires everything together
│           ├── constants.js
│           └── <topic>.js  one responsibility per file
├── themes/Spider-Man/      the theme, in a single theme.css
├── scripts/build.mjs       bundles each plugin's src/ into its main.js
└── assets/                 images used by this README
```

## Development

You need Node and [pnpm](https://pnpm.io). Edit the files in `src/`, then rebuild.

```sh
pnpm install
pnpm build                  # all plugins
pnpm build slashpad         # one plugin
pnpm check                  # fails when a main.js is out of date
```

Commit the rebuilt `main.js` together with the source, because that is the file people copy into Obsidian. A `main.js` is never edited by hand.

Each plugin follows the same rules.

- `src/main.js` holds only the plugin class, which registers commands and events.
- Constants live in `src/constants.js` and logic lives in modules with one responsibility.
- Modules that do not need Obsidian do not import it, so plain Node can run them.
- Functions stay short, and a comment appears only when it explains a non-obvious reason.

## License

The code is under the [MIT license](LICENSE).

This is an unofficial fan theme. The Spider-Man name and emblem belong to Marvel and the MIT license does not cover them.
