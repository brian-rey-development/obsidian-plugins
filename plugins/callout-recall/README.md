# Callout Recall

Turns the callouts you already write into flashcards. The callout title is the front and the body is the back. Reviews follow the FSRS-4.5 schedule with a target retention of 90 percent.

## Which callouts become cards

`[!question]`, `[!help]`, `[!faq]`, `[!definition]` and `[!formula]`.

```
> [!question] What does the max operation do?
> It returns the larger of two values.
```

## Review

The status bar shows `Recall N` with the number of cards due. Press Space or Enter to show the answer, then rate it with the buttons or the keys 1 to 4.

| Key | Rating |
|---|---|
| 1 | Again |
| 2 | Hard |
| 3 | Good |
| 4 | Easy |

| Command | What it does |
|---|---|
| **Review due cards** | Reviews every due card in the vault |
| **Review cards in this note** | Reviews only the current note |

The setting **New cards per day** is 20 by default.

## Name

This plugin does not replace the community plugin Spaced Repetition. It only uses callouts and has no decks or tags.

## Install

Copy this folder to `.obsidian/plugins/callout-recall` in your vault. Then enable **Callout Recall** in **Settings → Community plugins**.
