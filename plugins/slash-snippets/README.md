# Slash Snippets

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

To add your own, edit `snippets.json` in the installed plugin folder and run **Reload snippets** from the command palette. `{{cursor}}` marks where the cursor goes. Copying the plugin again overwrites this file, so keep a copy of your changes.

```json
{ "trigger": "mark", "label": "Highlighted text", "body": "<mark>{{cursor}}</mark>" }
```

## Pasted SVG

When you paste SVG code into a note, the plugin saves it to `Media/Diagrams` as a `.fig.svg` file with a grid background. Then it embeds the file in the note. The [Spider-Man theme](../../themes/Spider-Man) centers these figures and adapts them to dark mode.

## Attachment folders

New files in `Media` or `Media/Images` move to a folder by type, and Obsidian updates their links.

| File | Folder |
|---|---|
| `.fig.svg` | `Media/Diagrams` |
| Other `.svg` | `Media/SVG` |
| `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp` | `Media/Images` |

The folder names are constants at the top of `main.js`.

## Install

Copy this folder to `.obsidian/plugins/slash-snippets` in your vault. Then enable **Slash Snippets** in **Settings → Community plugins**.
