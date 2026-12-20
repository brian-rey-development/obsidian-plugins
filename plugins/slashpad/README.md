# Slashpad

Type `/` in a note, pick a snippet and press Enter. It also saves pasted SVG code as a file and keeps your attachments in folders.

## Snippets

| Command | Inserts |
|---|---|
| `/fig` | Centered diagram embed |
| `/img` | Image |
| `/img-black` | Image with a black background |
| `/figure` | Image with a caption |
| `/diagram` | SVG diagram with two boxes |
| `/mermaid` | Mermaid flowchart |
| `/table` | HTML table |
| `/cols` | Two columns |
| `/details` | Collapsible section |
| `/video` | Video |
| `/iframe` | Embedded web page |
| `/center` | Centered block |
| `/link` | HTML link |
| `/kbd` | Keyboard key |
| `/exercise` | Numeric exercise block for Exercise Blocks |
| `/exercise-choice` | Multiple choice exercise block |
| `/exercise-formula` | Formula exercise block |
| `/idea`, `/definition`, `/formula`, `/example`, `/question`, `/mistake`, `/summary`, `/tip` | Callout of that type |

To add your own, edit `snippets.json` in the installed plugin folder and run **Reload snippets** from the command palette. `{{cursor}}` marks where the cursor goes. Copying the plugin again overwrites this file, so keep a copy of your changes.

```json
{ "trigger": "mark", "label": "Highlighted text", "body": "<mark>{{cursor}}</mark>" }
```

## Pasted SVG

Paste a diagram from ChatGPT or any other source and the plugin turns it into a figure on its own. It handles raw SVG code, an SVG in the HTML clipboard, and a `data:image/svg+xml...` address, either alone or inside `![](...)` or `<img src>`. The SVG goes to `Media/SVG` as a `.fig.svg` file named after its first label, for example `objetivos-3fa91c2e.fig.svg`, and the note gets a centered embed with a width that reads well, such as `![[objetivos-3fa91c2e.fig.svg|558]]`. Pasting the same diagram twice reuses the file.

The plugin also fixes the SVG so it looks right in light and dark mode.

- Sets the ink color to the dark ink of a light note, and drops a white or black backdrop rectangle.
- Flips the light grays of diagrams drawn for a dark chat window.
- Gives the figure a numeric size, a sans serif font when it has none, and a grid frame.
- Removes scripts and `on*` handlers.
- Inverts the figure in dark mode with a CSS filter, so any palette keeps its hue.

For notes that already hold a long data image or address, run **Convert inline SVG images in this note to figures** or **Convert inline SVG images in all notes to figures** from the command palette. Data images inside fenced code blocks are left alone.

## Attachment folders

New files in `Media` or `Media/Images` move to a folder by type, and Obsidian updates their links.

| File | Folder |
|---|---|
| `.svg` | `Media/SVG` |
| `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp` | `Media/Images` |

The folder names are constants at the top of `main.js`.

## Install

Copy this folder to `.obsidian/plugins/slashpad` in your vault. Then enable **Slashpad** in **Settings → Community plugins**.
