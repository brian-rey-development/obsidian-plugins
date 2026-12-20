# Paste Reflow

Text copied from a PDF usually breaks in the middle of each sentence. This plugin joins those lines into paragraphs when you paste, and converts LaTeX to Obsidian math.

## What changes on paste

| You paste | You get |
|---|---|
| Lines cut at the page width | One paragraph |
| A word split with a hyphen at the end of a line | The whole word |
| `\(x^2\)` | `$x^2$` |
| `\[x^2\]` | `$$x^2$$` |
| Mermaid code that starts with `graph TD`, `flowchart LR`, `sequenceDiagram` and similar | A `mermaid` code block, unless the cursor is already inside a code block |

Headings, lists, quotes and tables keep their own lines. Text with a code block keeps all its line breaks, and the LaTeX inside code stays as it is. Lines that hold only a textbook figure code, such as `FIG12 3.4`, are removed.

It works in notes and in canvas cards.

## Preview

When the plugin joins three or more lines, it shows the original and the reflowed text side by side. Press Enter to paste the reflowed text, or choose to paste the original. The setting **Preview before pasting** has three values: `off`, `large` (the default) and `always`.

## Commands

| Command | What it does |
|---|---|
| **Reflow selection into paragraphs** | Joins the lines of the selected text |
| **Fix LaTeX in selection or whole note** | Converts LaTeX delimiters in text that is already in the note |

## Install

Copy this folder to `.obsidian/plugins/paste-reflow` in your vault. Then enable **Paste Reflow** in **Settings → Community plugins**.
