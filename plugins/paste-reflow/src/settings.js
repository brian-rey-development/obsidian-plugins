const { PluginSettingTab, Setting } = require("obsidian");
const { PREVIEW_MODES } = require("./constants");

module.exports = class PasteReflowSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName("Preview before pasting")
      .setDesc("Shows the original and the reflowed text side by side, so a wrong guess never costs you text.")
      .addDropdown((dropdown) =>
        dropdown
          .addOptions(PREVIEW_MODES)
          .setValue(this.plugin.settings.preview)
          .onChange(async (value) => {
            this.plugin.settings.preview = value;
            await this.plugin.saveData(this.plugin.settings);
          })
      );
  }
};
