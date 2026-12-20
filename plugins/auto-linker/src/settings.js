const { PluginSettingTab, Setting } = require("obsidian");
const { MIN_CHARS_SETTING } = require("./constants");

class AutoLinkerSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl, plugin } = this;
    containerEl.empty();
    new Setting(containerEl)
      .setName("Suggest links while typing")
      .setDesc("Shows a note name after you type the first letters of it.")
      .addToggle((toggle) => toggle.setValue(plugin.settings.live).onChange((value) => this.save({ live: value })));
    new Setting(containerEl)
      .setName("Letters before suggesting")
      .addText((text) => text.setValue(String(plugin.settings.minChars)).onChange((value) => this.saveMinChars(value)));
  }

  saveMinChars(value) {
    const amount = Number.parseInt(value, 10);
    if (amount >= MIN_CHARS_SETTING) this.save({ minChars: amount });
  }

  save(patch) {
    Object.assign(this.plugin.settings, patch);
    return this.plugin.saveData(this.plugin.settings);
  }
}

module.exports = { AutoLinkerSettings };
