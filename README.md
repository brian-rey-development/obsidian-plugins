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
cp -R plugins/* "$VAULT/.obsidian/plugins/"
cp -R themes/* "$VAULT/.obsidian/themes/"
```

Then enable the plugins in **Settings → Community plugins** and pick the theme in **Settings → Appearance**.

To add a snippet, edit `plugins/slashpad/snippets.json` in this repository and mark the cursor position with `{{cursor}}`. Then copy the files again and run **Reload snippets** from the command palette. The copy overwrites the snippets in your vault so always edit them in the repository.

## License

The code is under the [MIT license](LICENSE).

This is an unofficial fan theme. The Spider-Man name and emblem belong to Marvel and the MIT license does not cover them.
