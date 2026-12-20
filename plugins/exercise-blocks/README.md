# Exercise Blocks

Write an `exercise` code block and the plugin shows a card with an answer field, a hint, a solution and a record of your tries. It checks answers that a program can verify, such as numbers, formulas, options and short text. It does not use AI.

## Example

````
```exercise
title: Battery life
type: numeric
question: A battery holds 120 Wh and the robot uses 30 W. How many hours does it last?
answer: 4
unit: h
hint: Divide energy by power.
explain: 120 / 30 = 4
```
````

## Fields

| Field | Use |
|---|---|
| `title` | Card title |
| `type` | `numeric`, `choice`, `text` or `formula` |
| `question` | Markdown text, including math |
| `options` | List of options for `choice` |
| `answer` | Correct answer, or a list of accepted answers |
| `unit` | Unit that the plugin removes before it compares |
| `tolerance` | Allowed error for `numeric` |
| `hint`, `explain` | Text for the Hint and Show answer buttons |
| `id` | Stable id, needed only if you change the question text |

A `formula` answer is correct when it gives the same values as yours for many sample inputs, so `2x+2` and `2(x+1)` both pass. Numbers accept expressions such as `120/30` and functions such as `max`, `sqrt` and `sin`.

## Other plugins

Each try triggers a `study:attempt` workspace event. Mistake Log listens to it. Attempts are saved in the plugin `data.json`.

## Structure

```
exercise-blocks/
  main.js            generated bundle, do not edit
  src/
    main.js          plugin class
    constants.js     named constants
    parser.js        math tokenizer and parser
    grading.js       answer checking
    spec.js          block validation and helpers
    card.js          card view
    dom.js           element helper
```

- `main.js` registers the code block processor and saves attempts.
- `constants.js` holds every named constant of the plugin.
- `parser.js` turns a math expression into a function.
- `grading.js` decides if a given answer is correct.
- `spec.js` validates the YAML block and builds titles, ids and status.
- `card.js` draws the exercise card and handles its buttons.
- `dom.js` creates an element with a class and text.

## Install

Copy this folder to `.obsidian/plugins/exercise-blocks` in your vault. Then enable **Exercise Blocks** in **Settings → Community plugins**.
