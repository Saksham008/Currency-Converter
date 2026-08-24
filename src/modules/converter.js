export const MAX_AMOUNT = 999_999_999_999;

export const Converter = {
  /**
   * Validates the raw amount string input from the user.
   * @param {string} amount
   * @returns {{ valid: true, value: number } | { valid: false, message: string }}
   */
  validate(amount) {
    // Empty or whitespace-only
    if (amount === null || amount === undefined || String(amount).trim() === '') {
      return { valid: false, message: 'Please enter a valid number.' };
    }
    const trimmed = String(amount).trim();
    const num = Number(trimmed);
    // Non-numeric (NaN) or has non-numeric characters
    if (isNaN(num) || trimmed === '') {
      return { valid: false, message: 'Please enter a valid number.' };
    }
    // Zero or negative
    if (num <= 0) {
      return { valid: false, message: 'Amount must be a positive number.' };
    }
    // Exceeds maximum
    if (num > MAX_AMOUNT) {
      return { valid: false, message: `Amount cannot exceed ${MAX_AMOUNT.toLocaleString()}.` };
    }
    return { valid: true, value: num };
  },

  /**
   * Pure arithmetic: converts amount using USD-pivot rates.
   * result = amount × (toRate / fromRate), rounded to 4 decimal places.
   * @param {number} amount
   * @param {number} fromRate  - rate of source currency relative to USD
   * @param {number} toRate    - rate of target currency relative to USD
   * @returns {number}
   */
  compute(amount, fromRate, toRate) {
    return parseFloat((amount * (toRate / fromRate)).toFixed(4));
  },

  /**
   * Full conversion: validates input, looks up rates, computes result.
   * @param {string} amount
   * @param {string} from - ISO 4217 source currency code
   * @param {string} to   - ISO 4217 target currency code
   * @param {Record<string, number>} rates - rate map keyed by ISO code (USD base)
   * @returns {{ success: true, result: number, rate: number } | { success: false, message: string }}
   */
  convert(amount, from, to, rates) {
    const validation = this.validate(amount);
    if (!validation.valid) {
      return { success: false, message: validation.message };
    }
    if (!rates || !rates[from] || !rates[to]) {
      return { success: false, message: 'Exchange rate not available for selected currencies.' };
    }
    const fromRate = rates[from];
    const toRate = rates[to];
    const result = this.compute(validation.value, fromRate, toRate);
    const rate = parseFloat((toRate / fromRate).toFixed(6));
    return { success: true, result, rate };
  }
};
