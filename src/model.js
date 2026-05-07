export class StudyJournalModel {
  constructor(storageKey = 'study-journal-react-v1') {
    this.storageKey = storageKey;
    this.fileHandle = null;
  }

  getEntries() {
    return JSON.parse(localStorage.getItem(this.storageKey) || '[]');
  }

  async setEntries(entries) {
    localStorage.setItem(this.storageKey, JSON.stringify(entries));
    await this.syncToFile(entries);
  }

  getSortedEntries() {
    return this.getEntries().sort((a, b) => b.date.localeCompare(a.date));
  }

  getStats(entries) {
    const totalMinutes = entries.reduce((sum, e) => sum + Number(e.duration || 0), 0);
    const days = new Set(entries.map((e) => e.date)).size;
    return { totalEntries: entries.length, totalMinutes, days, avgPerDay: days ? Math.round(totalMinutes / days) : 0 };
  }

  async pickFile() {
    if (!window.showSaveFilePicker) throw new Error('当前浏览器不支持文件自动同步（推荐 Chrome/Edge）');
    this.fileHandle = await window.showSaveFilePicker({
      suggestedName: 'study-journal.json',
      types: [{ description: 'JSON File', accept: { 'application/json': ['.json'] } }]
    });
    const perm = await this.fileHandle.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') {
      this.fileHandle = null;
      throw new Error('未授予写权限');
    }
    await this.syncToFile(this.getEntries());
  }

  async syncToFile(entries) {
    if (!this.fileHandle) return;
    const writable = await this.fileHandle.createWritable();
    await writable.write(JSON.stringify(entries, null, 2));
    await writable.close();
  }

  exportJson() {
    return JSON.stringify(this.getEntries(), null, 2);
  }

  async importJson(text) {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error('JSON 格式错误');
    await this.setEntries(parsed);
  }
}
