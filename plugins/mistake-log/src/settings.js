const { PluginSettingTab, Setting } = require("obsidian");
const { DEFAULT_NOTE } = require("./constants");

class MistakeLogSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName("Mistakes note")
      .setDesc("The plugin only rewrites the part between its two markers.")
      .addText((text) =>
        text.setValue(this.plugin.data.notePath).onChange(async (value) => {
          this.plugin.data.notePath = value.trim() || DEFAULT_NOTE;
          await this.plugin.saveData(this.plugin.data);
        })
      );
  }
}

module.exports = { MistakeLogSettings };
