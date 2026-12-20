const { PluginSettingTab, Setting } = require("obsidian");
const { DEFAULT_NEW_PER_DAY } = require("./constants");

const defaultData = () => ({ cards: {}, newToday: { date: "", count: 0 }, newPerDay: DEFAULT_NEW_PER_DAY });

class RecallSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName("New cards per day")
      .setDesc("Cards you have never reviewed that are added to each day's session.")
      .addText((text) => text.setValue(String(this.plugin.data.newPerDay)).onChange((value) => this.saveNewPerDay(value)));
  }

  async saveNewPerDay(value) {
    const amount = Number.parseInt(value, 10);
    if (Number.isNaN(amount) || amount < 0) return;
    this.plugin.data.newPerDay = amount;
    await this.plugin.saveData(this.plugin.data);
  }
}

module.exports = { RecallSettings, defaultData };
