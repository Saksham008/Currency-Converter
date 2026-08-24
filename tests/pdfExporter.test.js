import fc from 'fast-check';
import { HistoricalRateProvider } from '../src/modules/historicalRateProvider.js';
import { PdfExporter } from '../src/modules/pdfExporter.js';

function createDocumentMock() {
  return {
    internal: { pageSize: { getWidth: () => 210 } },
    setFontSize: vi.fn(),
    setFont: vi.fn(),
    setTextColor: vi.fn(),
    setDrawColor: vi.fn(),
    text: vi.fn(),
    line: vi.fn(),
    autoTable: vi.fn(),
    save: vi.fn()
  };
}

describe('PdfExporter', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="toast"><button id="toast-close">Close</button><span id="toast-message"></span></div>
    `;
    delete window.jspdf;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  // Feature: currency-converter-app, Property 12: PDF filename matches date pattern
  it('generates a filename from the local calendar date', () => {
    fc.assert(fc.property(fc.date({
      min: new Date('2000-01-01T00:00:00.000Z'),
      max: new Date('2099-12-31T23:59:59.999Z'),
      noInvalidDate: true
    }), date => {
      const filename = PdfExporter.generateFilename(date);
      const expected = [
        String(date.getFullYear()).padStart(4, '0'),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
      ].join('-');
      expect(filename).toBe(`currency-conversion-report-${expected}.pdf`);
      expect(filename).toMatch(/^currency-conversion-report-\d{4}-\d{2}-\d{2}\.pdf$/);
    }), { numRuns: 100 });
  });

  it('writes the report summary and complete history table', async () => {
    const doc = createDocumentMock();
    window.jspdf = { jsPDF: vi.fn(function jsPDFMock() { return doc; }) };
    vi.spyOn(HistoricalRateProvider, 'getTrend').mockResolvedValue({
      points: [
        { date: '2026-08-10', rate: 0.88 },
        { date: '2026-08-24', rate: 0.9 }
      ],
      startRate: 0.88,
      endRate: 0.9,
      changePercent: 2.2727,
      direction: 'up'
    });
    const conversion = {
      amount: 10,
      from: 'USD',
      to: 'EUR',
      result: 9,
      rate: 0.9,
      timestamp: '2026-08-24T00:00:00.000Z'
    };

    await PdfExporter.export(conversion, [conversion]);

    expect(doc.text).toHaveBeenCalledWith('Currency Converter Report', 105, 15, { align: 'center' });
    expect(doc.text).toHaveBeenCalledWith('Current Conversion', 15, expect.any(Number));
    expect(doc.autoTable).toHaveBeenCalledWith(expect.objectContaining({
      head: [['#', 'Date/Time', 'From', 'Amount', 'To', 'Converted Amount', 'Rate']],
      body: [[
        '1',
        expect.any(String),
        'USD',
        '10',
        'EUR',
        '9',
        '0.9'
      ]]
    }));
    expect(doc.text).toHaveBeenCalledWith('Report Overview', 15, expect.any(Number));
    expect(doc.autoTable).toHaveBeenCalledWith(expect.objectContaining({
      head: [['Pair', 'Trend Period', 'Start Rate', 'End Rate', 'Change']],
      body: [[
        'USD → EUR',
        '2026-08-10 to 2026-08-24',
        '0.88',
        '0.9',
        'Up 2.27%'
      ]]
    }));
    expect(doc.save).toHaveBeenCalledWith(expect.stringMatching(/\.pdf$/));
  });

  it('supports a report with no current conversion or history', async () => {
    const doc = createDocumentMock();
    window.jspdf = { jsPDF: vi.fn(function jsPDFMock() { return doc; }) };
    await PdfExporter.export(null, []);
    expect(doc.text).toHaveBeenCalledWith(
      'No conversion history recorded.',
      15,
      expect.any(Number)
    );
    expect(doc.autoTable).not.toHaveBeenCalled();
    expect(doc.save).toHaveBeenCalledOnce();
  });

  it('shows a dismissible error when the PDF library is unavailable', async () => {
    await PdfExporter.export(null, []);
    expect(document.getElementById('toast-message').textContent).toMatch(/failed to load/i);
    expect(document.getElementById('toast-close')).not.toBeNull();
    expect(document.getElementById('toast').classList).toContain('visible');
    vi.runAllTimers();
    expect(document.getElementById('toast').classList).not.toContain('visible');
  });

  it('reports generation failures without downloading a partial file', async () => {
    window.jspdf = { jsPDF: vi.fn(function brokenJsPDFMock() { throw new Error('broken'); }) };
    await PdfExporter.export(null, []);
    expect(document.getElementById('toast-message').textContent).toMatch(/broken/);
  });
});
