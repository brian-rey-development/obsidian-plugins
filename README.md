# Obsidian plugins

This repository holds four plugins and a Spider-Man theme for [Obsidian](https://obsidian.md). They are plain JavaScript and CSS so you can install them without a build step. I use them on macOS with Obsidian 1.15.1, and the theme uses the Avenir Next font that ships with macOS.

![Obsidian with the Spider-Man theme, split between light mode and dark mode](assets/cover.png)

| Folder | What it does |
|---|---|
| [`plugins/slash-snippets`](plugins/slash-snippets) | Type `/` to insert a snippet. Saves pasted SVG code as a figure and sorts new attachments into `Media/Diagrams`, `Media/SVG` and `Media/Images`. |
| [`plugins/spider-toggle`](plugins/spider-toggle) | Click the spider in the top left corner to switch between light and dark mode. Needs the Spider-Man theme. |
| [`plugins/paste-reflow`](plugins/paste-reflow) | Joins hard-wrapped pasted lines into paragraphs and converts LaTeX delimiters to Obsidian math. |
| [`plugins/plain-code-files`](plugins/plain-code-files) | Creates, opens and edits code files with syntax highlighting. |
| `themes/Spider-Man` | Light mode is Peter Parker in red and blue. Dark mode is Miles Morales in black and red. |

## Install

Download or clone this repository. Then run these commands from its folder with the path of your vault.

```sh
VAULT="/path/to/vault"
mkdir -p "$VAULT/.obsidian/plugins" "$VAULT/.obsidian/themes"
cp -R plugins/* "$VAULT/.obsidian/plugins/"
cp -R themes/* "$VAULT/.obsidian/themes/"
```

Then enable the plugins in **Settings → Community plugins** and pick the theme in **Settings → Appearance**.

To add a snippet, edit `plugins/slash-snippets/snippets.json` in this repository and mark the cursor position with `{{cursor}}`. Then copy the files again and run **Reload snippets** from the command palette. The copy overwrites the snippets in your vault so always edit them in the repository.

## License

The code is under the [MIT license](LICENSE).

This is an unofficial fan theme. The Spider-Man name and emblem belong to Marvel and the MIT license does not cover them.
