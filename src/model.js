export class StudyJournalModel {
  constructor(storageKey = 'study-journal-react-v1') {
    this.storageKey = storageKey;
    this.fileHandleKey = `${storageKey}-file-handle`;
    this.fileHandle = null;
  }

  openHandleDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('study-journal-settings', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('settings');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getStoredFileHandle() {
    if (!window.indexedDB) return null;
    const db = await this.openHandleDb();
    return new Promise((resolve, reject) => {
      const request = db.transaction('settings', 'readonly').objectStore('settings').get(this.fileHandleKey);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  async storeFileHandle(handle) {
    if (!window.indexedDB) return;
    const db = await this.openHandleDb();
    await new Promise((resolve, reject) => {
      const request = db.transaction('settings', 'readwrite').objectStore('settings').put(handle, this.fileHandleKey);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  getStorageLabel() {
    if (!this.fileHandle) return '当前：浏览器本地存储（清空浏览器数据后会丢失）';
    return `当前存档文件：${this.fileHandle.name}（浏览器不允许网页显示完整本地路径）`;
  }

  async ensureFilePermission({ ask = false } = {}) {
    if (!this.fileHandle) return false;
    const options = { mode: 'readwrite' };
    const current = await this.fileHandle.queryPermission(options);
    if (current === 'granted') return true;
    if (!ask) return false;
    return (await this.fileHandle.requestPermission(options)) === 'granted';
  }

  async restoreFileHandle() {
    const handle = await this.getStoredFileHandle();
    if (!handle) return { restored: false, message: this.getStorageLabel() };
    this.fileHandle = handle;
    const hasPermission = await this.ensureFilePermission();
    if (!hasPermission) {
      return { restored: true, needsPermission: true, message: `${this.getStorageLabel()}，需要点击选择/创建重新授权` };
    }
    await this.loadFromFileHandle();
    return { restored: true, message: `${this.getStorageLabel()}（已自动沿用上次文件）` };
  }

  getEntries() {
    return JSON.parse(localStorage.getItem(this.storageKey) || '[]');
  }

  async setEntries(entries) {
    localStorage.setItem(this.storageKey, JSON.stringify(entries));
    await this.syncToFile(entries);
  }

  parseEntries(text) {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error('JSON 格式错误');
    return parsed;
  }

  getSortedEntries() {
    return this.getEntries().sort((a, b) => b.date.localeCompare(a.date));
  }

  getStats(entries) {
    const studyEntries = entries.filter((e) => e.type !== 'plan');
    const totalMinutes = studyEntries.reduce((sum, e) => sum + Number(e.duration || 0), 0);
    const days = new Set(studyEntries.map((e) => e.date)).size;
    return { totalEntries: studyEntries.length, totalMinutes, days, avgPerDay: days ? Math.round(totalMinutes / days) : 0 };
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
    await this.storeFileHandle(this.fileHandle);
    await this.syncToFile(this.getEntries());
    return this.getStorageLabel();
  }

  async importFromPicker() {
    if (!window.showOpenFilePicker) throw new Error('当前浏览器不支持路径记忆导入（推荐 Chrome/Edge）');
    const [handle] = await window.showOpenFilePicker({
      types: [{ description: 'JSON File', accept: { 'application/json': ['.json'] } }],
      multiple: false
    });
    const file = await handle.getFile();
    const parsed = this.parseEntries(await file.text());
    this.fileHandle = handle;
    const perm = await this.fileHandle.requestPermission({ mode: 'readwrite' });
    if (perm !== 'granted') {
      this.fileHandle = null;
      throw new Error('未授予写权限');
    }
    await this.storeFileHandle(this.fileHandle);
    await this.setEntries(parsed);
    return this.getStorageLabel();
  }

  async loadFromFileHandle() {
    if (!this.fileHandle) return;
    const file = await this.fileHandle.getFile();
    localStorage.setItem(this.storageKey, JSON.stringify(this.parseEntries(await file.text())));
  }

  async syncToFile(entries) {
    if (!this.fileHandle) return;
    const hasPermission = await this.ensureFilePermission({ ask: true });
    if (!hasPermission) throw new Error('未授予写权限');
    const writable = await this.fileHandle.createWritable();
    await writable.write(JSON.stringify(entries, null, 2));
    await writable.close();
  }

  exportJson() {
    return JSON.stringify(this.getEntries(), null, 2);
  }

  async importJson(text) {
    await this.setEntries(this.parseEntries(text));
  }
}
