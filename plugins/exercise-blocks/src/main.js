const { Plugin, parseYaml } = require("obsidian");
const { BLOCK_LANGUAGE, ATTEMPT_EVENT } = require("./constants");
const { ExerciseCard } = require("./card");
const { createEl } = require("./dom");
const { parseSpec, answerText, titleOf } = require("./spec");

module.exports = class ExerciseBlocks extends Plugin {
  async onload() {
    this.data = { attempts: {}, ...(await this.loadData()) };
    this.registerMarkdownCodeBlockProcessor(BLOCK_LANGUAGE, (source, el, ctx) => this.render(source, el, ctx));
  }

  render(source, el, ctx) {
    const spec = parseSpec(source, parseYaml);
    if (spec.error) {
      createEl(el, "div", "exb-card exb-error", `Exercise block error: ${spec.error}`);
      return;
    }
    ctx.addChild(new ExerciseCard(this, spec, el.createDiv(), ctx.sourcePath));
  }

  stateOf(key) {
    return this.data.attempts[key];
  }

  async record(key, spec, path, given, correct) {
    const previous = this.data.attempts[key];
    const tries = (previous?.tries ?? 0) + 1;
    const solved = correct || Boolean(previous?.solved);
    this.data.attempts[key] = { tries, solved, last: Date.now() };
    await this.saveData(this.data);
    const payload = { path, id: spec.id, title: titleOf(spec), given, expected: answerText(spec), correct, tries };
    this.app.workspace.trigger(ATTEMPT_EVENT, payload);
  }
};
