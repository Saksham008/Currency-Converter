const HISTORY_KEY = 'cc_history';
const MAX_RECORDS = 100;
const DISPLAY_LIMIT = 50;

function isValidRecord(record) {
  return Boolean(
    record &&
    typeof record === 'object' &&
    typeof record.id === 'string' &&
    Number.isFinite(record.amount) &&
    record.amount > 0 &&
    typeof record.from === 'string' &&
    /^[A-Z]{3}$/.test(record.from) &&
    typeof record.to === 'string' &&
    /^[A-Z]{3}$/.test(record.to) &&
    Number.isFinite(record.result) &&
    Number.isFinite(record.rate) &&
    record.rate > 0 &&
    typeof record.timestamp === 'string' &&
    !Number.isNaN(Date.parse(record.timestamp))
  );
}

export const HistoryManager = {

  /**
   * Serializes records array to localStorage.
   */
  persist(records) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(records));
      return true;
    } catch (e) {
      console.warn('HistoryManager: localStorage quota exceeded, data not persisted.', e);
      return false;
    }
  },

  /**
   * Deserializes records from localStorage.
   * Returns empty array if key is missing or data is corrupt.
   */
  load() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(isValidRecord).slice(0, MAX_RECORDS);
    } catch (e) {
      console.warn('HistoryManager: failed to parse stored history.', e);
      return [];
    }
  },

  /**
   * Prepends a record to history.
   * Trims to MAX_RECORDS (100) keeping newest, persists, returns updated list.
   * @param {Object} record - { id, amount, from, to, result, rate, timestamp }
   * @returns {Array}
   */
  add(record) {
    let records = this.load();
    records = [record, ...records];
    // Trim to MAX_RECORDS — oldest are at the end (highest index)
    if (records.length > MAX_RECORDS) {
      records = records.slice(0, MAX_RECORDS);
    }
    this.persist(records);
    return records;
  },

  /**
   * Returns the newest DISPLAY_LIMIT (50) records for display.
   * Records are already in newest-first order from add().
   * @returns {Array}
   */
  getAll() {
    const records = this.load();
    return records.slice(0, DISPLAY_LIMIT);
  },

  /**
   * Removes all records.
   * @returns {Array} empty array
   */
  clear() {
    this.persist([]);
    return [];
  }
};
