/**
 * PdfExporter module
 * Generates and downloads PDF reports using jsPDF + jspdf-autotable (CDN).
 */
import { HistoricalRateProvider } from './historicalRateProvider.js';

export const PdfExporter = {

  /**
   * Generates the PDF filename using the local date of the provided Date object.
   * Format: currency-conversion-report-YYYY-MM-DD.pdf
   * @param {Date} date
   * @returns {string}
   */
  generateFilename(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
      throw new TypeError('A valid report date is required.');
    }
    const year  = String(date.getFullYear()).padStart(4, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day   = String(date.getDate()).padStart(2, '0');
    return `currency-conversion-report-${year}-${month}-${day}.pdf`;
  },

  /**
   * Generates and downloads a PDF report.
   * Uses jsPDF loaded via CDN (window.jspdf).
   *
   * @param {Object|null} currentConversion - { amount, from, to, result, rate, timestamp }
   * @param {Array}       history           - array of HistoryRecord objects
   * @returns {Promise<void>}
   */
  async export(currentConversion, history) {
    // Guard: CDN library not loaded
    if (typeof window === 'undefined' || !window.jspdf || !window.jspdf.jsPDF) {
      this._showError('PDF library failed to load. Check your internet connection.');
      return;
    }

    try {
      const records = Array.isArray(history) ? history : [];
      const pairRecords = new Map();
      records.forEach(record => {
        const pair = `${record.from}-${record.to}`;
        if (!pairRecords.has(pair)) pairRecords.set(pair, record);
      });
      const historicalInsights = await Promise.all(
        [...pairRecords.entries()].map(async ([pair, record]) => {
          try {
            const trend = await HistoricalRateProvider.getTrend(
              record.from,
              record.to,
              new Date(record.timestamp)
            );
            return { pair, ...trend };
          } catch (error) {
            return { pair, error: error.message };
          }
        })
      );

      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      const now        = new Date();
      const generated  = now.toLocaleString(undefined, {
        year: 'numeric', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit'
      });

      const pageW = doc.internal.pageSize.getWidth();
      let y = 15;

      // ── Header ────────────────────────────────────────────────────────────
      doc.setFontSize(20);
      doc.setFont('helvetica', 'bold');
      doc.text('Currency Converter Report', pageW / 2, y, { align: 'center' });
      y += 8;

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(120, 120, 140);
      doc.text(`Generated: ${generated}`, pageW / 2, y, { align: 'center' });
      y += 10;

      doc.setTextColor(0, 0, 0);
      doc.setDrawColor(180, 180, 200);
      doc.line(15, y, pageW - 15, y);
      y += 8;

      // ── Report overview ───────────────────────────────────────────────────
      if (records.length > 0) {
        const timestamps = records
          .map(record => new Date(record.timestamp))
          .filter(date => !Number.isNaN(date.getTime()))
          .sort((a, b) => a - b);
        const firstDate = timestamps[0]?.toLocaleDateString() || 'Unknown';
        const lastDate = timestamps.at(-1)?.toLocaleDateString() || 'Unknown';
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.text('Report Overview', 15, y);
        y += 7;
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        [
          `Total conversions: ${records.length}`,
          `Unique currency pairs: ${pairRecords.size}`,
          `Activity period: ${firstDate} to ${lastDate}`
        ].forEach(line => {
          doc.text(line, 15, y);
          y += 6;
        });
        y += 4;
      }

      // ── Summary section ───────────────────────────────────────────────────
      if (currentConversion) {
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.text('Current Conversion', 15, y);
        y += 7;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        const lines = [
          `Amount:    ${currentConversion.amount} ${currentConversion.from}`,
          `Result:    ${currentConversion.result} ${currentConversion.to}`,
          `Rate:      1 ${currentConversion.from} = ${currentConversion.rate} ${currentConversion.to}`,
          `Date/Time: ${new Date(currentConversion.timestamp).toLocaleString()}`
        ];
        lines.forEach(line => {
          doc.text(line, 15, y);
          y += 6;
        });
        y += 4;

        doc.setDrawColor(220, 220, 230);
        doc.line(15, y, pageW - 15, y);
        y += 8;
      }

      // ── History table ─────────────────────────────────────────────────────
      doc.setFontSize(13);
      doc.setFont('helvetica', 'bold');
      doc.text('Conversion History', 15, y);
      y += 4;

      if (records.length === 0) {
        doc.setFontSize(10);
        doc.setFont('helvetica', 'italic');
        doc.setTextColor(150, 150, 160);
        doc.text('No conversion history recorded.', 15, y + 8);
      } else {
        const tableBody = records.map((rec, idx) => [
          String(idx + 1),
          new Date(rec.timestamp).toLocaleString(undefined, {
            year: 'numeric', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit'
          }),
          rec.from,
          String(rec.amount),
          rec.to,
          String(rec.result),
          String(rec.rate)
        ]);

        doc.autoTable({
          startY: y + 4,
          head: [['#', 'Date/Time', 'From', 'Amount', 'To', 'Converted Amount', 'Rate']],
          body: tableBody,
          styles: { fontSize: 8, cellPadding: 3 },
          headStyles: { fillColor: [124, 111, 247], textColor: 255, fontStyle: 'bold' },
          alternateRowStyles: { fillColor: [245, 245, 252] },
          margin: { left: 15, right: 15 }
        });

        let insightsY = (doc.lastAutoTable?.finalY || (y + 14 + tableBody.length * 6)) + 10;
        const pageHeight = doc.internal.pageSize.getHeight?.() || 297;
        if (insightsY > pageHeight - 35) {
          doc.addPage?.();
          insightsY = 15;
        }
        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text('Historical Rate Insights', 15, insightsY);

        const insightRows = historicalInsights.map(insight => {
          if (insight.error) {
            return [insight.pair.replace('-', ' → '), '14 days', 'Unavailable', 'Unavailable', 'Unavailable'];
          }
          const arrow = insight.direction === 'up' ? 'Up' : insight.direction === 'down' ? 'Down' : 'Flat';
          return [
            insight.pair.replace('-', ' → '),
            `${insight.points[0].date} to ${insight.points.at(-1).date}`,
            String(insight.startRate),
            String(insight.endRate),
            `${arrow} ${Math.abs(insight.changePercent).toFixed(2)}%`
          ];
        });

        doc.autoTable({
          startY: insightsY + 4,
          head: [['Pair', 'Trend Period', 'Start Rate', 'End Rate', 'Change']],
          body: insightRows,
          styles: { fontSize: 8, cellPadding: 3 },
          headStyles: { fillColor: [49, 46, 129], textColor: 255, fontStyle: 'bold' },
          alternateRowStyles: { fillColor: [245, 245, 252] },
          margin: { left: 15, right: 15 }
        });

        const attributionY = (doc.lastAutoTable?.finalY || insightsY + 20) + 6;
        doc.setFontSize(7);
        doc.setFont('helvetica', 'italic');
        doc.setTextColor(120, 120, 140);
        doc.text(
          'Historical trends cover approximately 14 days and are provided by Frankfurter where supported.',
          15,
          attributionY
        );
      }

      // ── Download ──────────────────────────────────────────────────────────
      doc.save(this.generateFilename(now));

    } catch (err) {
      this._showError(`PDF export failed: ${err.message}`);
    }
  },

  /**
   * Displays an error notification in the UI.
   * Targets the #toast element if present.
   * @param {string} message
   */
  _showError(message) {
    const toast = document.getElementById('toast');
    if (toast) {
      const messageElement = document.getElementById('toast-message');
      if (messageElement) {
        messageElement.textContent = message;
      } else {
        toast.append(document.createTextNode(message));
      }
      toast.className = 'toast error visible';
      setTimeout(() => toast.classList.remove('visible'), 5000);
    } else {
      console.error('[PdfExporter]', message);
    }
  }
};
