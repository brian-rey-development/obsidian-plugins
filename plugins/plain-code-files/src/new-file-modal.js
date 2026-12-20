const { Modal } = require("obsidian");
const { NAME_EXAMPLE, NAME_INPUT_CLASS } = require("./constants");

class NewFileModal extends Modal {
  constructor(app, onSubmit) {
    super(app);
    this.onSubmit = onSubmit;
  }

  onOpen() {
    this.titleEl.setText("New file");
    const input = this.contentEl.createEl("input", {
      type: "text",
      cls: NAME_INPUT_CLASS,
      placeholder: `Name with extension, like ${NAME_EXAMPLE}`,
    });
    input.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.isComposing) return;
      event.preventDefault();
      this.close();
      this.onSubmit(input.value.trim());
    });
    input.focus();
  }

  onClose() {
    this.contentEl.empty();
  }
}

module.exports = { NewFileModal };
