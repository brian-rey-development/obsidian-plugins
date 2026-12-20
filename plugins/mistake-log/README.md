# Mistake Log

Writes one note with everything you got wrong, so you know what to study again. It needs no setup and works best with Exercise Blocks.

## What the note holds

The plugin writes `Study/Mistakes.md` between the markers `<!-- mistake-log:start -->` and `<!-- mistake-log:end -->`. Text outside the markers stays yours.

| Section | Content |
|---|---|
| To review | Exercises you failed and have not solved yet, with the number of tries |
| Marked mistakes | Notes that have a `[!mistake]`, `[!failure]` or `[!fail]` callout, with a link |
| Fixed | The last 20 exercises you solved after a failure |

## Commands

| Command | What it does |
|---|---|
| **Update mistakes note** | Rebuilds the note |
| **Open mistakes note** | Opens it |

The note path is a setting.

## Structure

```
mistake-log/
  main.js            generated bundle, do not edit
  src/
    main.js          plugin class
    constants.js     named constants
    entries.js       open and fixed entries
    note.js          note text builders
    settings.js      settings tab
```

- `main.js` listens to attempts, collects marked callouts and writes the note.
- `constants.js` holds every named constant of the plugin.
- `entries.js` builds the open entry and the fixed list after an attempt.
- `note.js` formats rows and lines, and replaces the block between the markers.
- `settings.js` shows the setting for the note path.

## Install

Copy this folder to `.obsidian/plugins/mistake-log` in your vault. Then enable **Mistake Log** in **Settings → Community plugins**.
