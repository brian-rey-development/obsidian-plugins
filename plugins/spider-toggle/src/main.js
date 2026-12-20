const { Plugin } = require("obsidian");

const LIGHT_THEME = "moonstone";
const DARK_THEME = "obsidian";
const DARK_BODY_CLASS = "theme-dark";
const BUTTON_CLASS = "spider-toggle";
const COMMAND_ID = "toggle";
const LABEL = "Toggle light and dark mode";
const THEME_SETTING = "theme";

module.exports = class SpiderToggle extends Plugin {
  onload() {
    this.app.workspace.onLayoutReady(() => this.addButton());
    this.addCommand({ id: COMMAND_ID, name: LABEL, callback: () => this.toggle() });
  }

  addButton() {
    const button = document.body.createEl("button", {
      cls: BUTTON_CLASS,
      attr: { "aria-label": LABEL },
    });
    this.registerDomEvent(button, "click", () => this.toggle());
    this.register(() => button.remove());
  }

  toggle() {
    const isDark = document.body.classList.contains(DARK_BODY_CLASS);
    const theme = isDark ? LIGHT_THEME : DARK_THEME;
    this.app.changeTheme(theme);
    this.app.vault.setConfig(THEME_SETTING, theme);
  }
};
