const { Plugin } = require("obsidian");

const LIGHT = "moonstone";
const DARK = "obsidian";

module.exports = class SpiderToggle extends Plugin {
  onload() {
    this.app.workspace.onLayoutReady(() => this.addButton());
    this.addCommand({
      id: "toggle",
      name: "Toggle light and dark mode",
      callback: () => this.toggle(),
    });
  }

  addButton() {
    const button = document.body.createEl("button", {
      cls: "spider-toggle",
      attr: { "aria-label": "Toggle light and dark mode" },
    });
    this.registerDomEvent(button, "click", () => this.toggle());
    this.register(() => button.remove());
  }

  toggle() {
    const mode = document.body.classList.contains("theme-dark") ? LIGHT : DARK;
    this.app.changeTheme(mode);
    this.app.vault.setConfig("theme", mode);
  }
};
