import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { CURRENCIES } from '../currencies.js';
import { MAX_AMOUNT } from './converter.js';

const columns = ['Timestamp', 'From', 'To', 'Amount', 'Rate', 'Result'];
const currencyCodes = new Set(CURRENCIES.map(currency => currency.code));
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const sheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const types = 'application/vnd.openxmlformats-officedocument.';
const maxBytes = 4 * 1024 * 1024;
const escapeXml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const rowsOf = records => records.map(r => [r.timestamp, r.from, r.to, r.amount, r.rate, r.result]);
const relation = (type, target) => '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + office + '/' + type + '" Target="' + target + '"/></Relationships>';
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

export function encodeHistory(records, format) {
  const rows = [columns, ...rowsOf(records)];
  if (format === 'csv') {
    return strToU8('\uFEFF' + rows.map(row => row.map(v => '"' + String(v).replaceAll('"', '""') + '"').join(',')).join('\r\n'));
  }
  const files = {};
  const overrides = [];
  function part(path, type, content) {
    files[path] = strToU8(xml + content);
    overrides.push('<Override PartName="/' + path + '" ContentType="' + types + type + '"/>');
  }
  if (format === 'xlsx') {
    files['_rels/.rels'] = strToU8(relation('officeDocument', 'xl/workbook.xml'));
    files['xl/_rels/workbook.xml.rels'] = strToU8(relation('worksheet', 'worksheets/sheet1.xml'));
    part('xl/workbook.xml', 'spreadsheetml.sheet.main+xml', '<workbook xmlns="' + sheet + '" xmlns:r="' + office + '"><sheets><sheet name="Conversions" sheetId="1" r:id="rId1"/></sheets></workbook>');
    const data = rows.map((row, i) => '<row r="' + (i + 1) + '">' + row.map((v, j) => {
      const ref = String.fromCharCode(65 + j) + (i + 1);
      return typeof v === 'number' ? '<c r="' + ref + '"><v>' + v + '</v></c>' :
        '<c r="' + ref + '" t="inlineStr"><is><t>' + escapeXml(v) + '</t></is></c>';
    }).join('') + '</row>').join('');
    part('xl/worksheets/sheet1.xml', 'spreadsheetml.worksheet+xml', '<worksheet xmlns="' + sheet + '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="29" customWidth="1"/><col min="2" max="6" width="18" customWidth="1"/></cols><sheetData>' + data + '</sheetData><autoFilter ref="A1:F' + rows.length + '"/></worksheet>');
  } else if (format === 'docx') {
    files['_rels/.rels'] = strToU8(relation('officeDocument', 'word/document.xml'));
    const data = rows.map((row, i) => '<w:tr>' + (i === 0 ? '<w:trPr><w:tblHeader/></w:trPr>' : '') + row.map(v =>
      '<w:tc><w:p><w:r><w:rPr>' + (i === 0 ? '<w:b/>' : '') + '<w:sz w:val="19"/></w:rPr><w:t>' + escapeXml(v) + '</w:t></w:r></w:p></w:tc>').join('') + '</w:tr>').join('');
    part('word/document.xml', 'wordprocessingml.document.main+xml', '<w:document xmlns:w="' + word + '"><w:body><w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="40"/></w:rPr><w:t>Currency conversion history</w:t></w:r></w:p><w:p><w:r><w:t>Saved exchange rates and converted amounts from Exchange Desk. Timestamps use UTC.</w:t></w:r></w:p><w:tbl><w:tblGrid>' + [3400,900,900,2200,2200,2600].map(w => '<w:gridCol w:w="' + w + '"/>').join('') + '</w:tblGrid>' + data + '</w:tbl><w:sectPr><w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/><w:pgMar w:top="1080" w:bottom="1080" w:left="1080" w:right="1080"/></w:sectPr></w:body></w:document>');
  } else throw new Error('Choose Word, Excel or CSV.');
  files['[Content_Types].xml'] = strToU8(xml + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + overrides.join('') + '</Types>');
  return zipSync(files);
}

function parseCsv(text) {
  const rows = [];
  let row = [], value = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { value += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && c === ',') { row.push(value); value = ''; }
    else if (!quoted && (c === '\r' || c === '\n')) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      rows.push([...row, value]); row = []; value = '';
    } else value += c;
  }
  if (quoted) throw new Error('A CSV field has an unclosed quote.');
  if (row.length || value) rows.push([...row, value]);
  return rows;
}

const elements = (el, name) => [...el.getElementsByTagNameNS('*', name)];
function officeRows(bytes, format) {
  let total = 0;
  const names = format === 'docx' ? ['word/document.xml'] : ['xl/worksheets/sheet1.xml', 'xl/sharedStrings.xml'];
  const files = unzipSync(bytes, { filter(entry) {
    if (!names.includes(entry.name)) return false;
    total += entry.originalSize;
    if (total > maxBytes) throw new Error('This document is too large.');
    return true;
  } });
  function read(path) {
    if (!files[path]) throw new Error('Expected a conversion table in this file.');
    const doc = new DOMParser().parseFromString(strFromU8(files[path]), 'application/xml');
    if (elements(doc, 'parsererror').length) throw new Error('Invalid Office document.');
    return doc;
  }
  const doc = read(names[0]);
  if (format === 'docx') return elements(doc, 'tr').map(row => elements(row, 'tc').map(c => elements(c, 't').map(t => t.textContent).join('')));
  const strings = files[names[1]] ? elements(read(names[1]), 'si').map(s => elements(s, 't').map(t => t.textContent).join('')) : [];
  return elements(doc, 'row').map(row => {
    const values = [];
    for (const c of elements(row, 'c')) {
      const ref = /^([A-F])\d+$/.exec(c.getAttribute('r'));
      if (!ref) continue;
      const value = elements(c, 'v')[0]?.textContent;
      values[ref[1].charCodeAt(0) - 65] = c.getAttribute('t') === 's' ? strings[Number(value)] :
        value ?? elements(c, 't').map(t => t.textContent).join('');
    }
    return values;
  });
}

export function decodeHistory(bytes, format) {
  if (bytes.length > maxBytes) throw new Error('Choose a file smaller than 4 MB.');
  if (!['docx', 'xlsx', 'csv'].includes(format)) throw new Error('Choose a .docx, .xlsx or .csv file.');
  const rows = format === 'csv' ? parseCsv(strFromU8(bytes).replace(/^\uFEFF/, '')) : officeRows(bytes, format);
  const header = rows.shift();
  const indices = columns.map(name => header?.findIndex(v => v?.trim().toLowerCase() === name.toLowerCase()) ?? -1);
  if (indices.includes(-1)) throw new Error('Use the six column headings from an Exchange Desk export.');
  return rows.filter(row => row.some(v => v?.trim())).map((row, i) => {
    const [date, from, to, amount, rate, result] = indices.map(idx => row[idx]?.trim() ?? '');
    if (!date || !Number.isFinite(Date.parse(date)) || !currencyCodes.has(from) || !currencyCodes.has(to) ||
      ![amount, rate, result].every(v => v && Number.isFinite(Number(v))) ||
      +amount <= 0 || +amount > MAX_AMOUNT || +rate <= 0 || +result < 0) throw new Error('Check conversion row ' + (i + 2) + '.');
    return { id: crypto.randomUUID(), timestamp: new Date(date).toISOString(), from, to, amount: +amount, rate: +rate, result: +result };
  });
}

export function mergeHistory(existing, incoming) {
  const key = row => JSON.stringify(rowsOf([row])[0]);
  const known = new Set(existing.map(key));
  const merged = [...existing];
  for (const row of incoming) {
    const signature = key(row);
    if (known.has(signature)) continue;
    known.add(signature);
    merged.push(row);
  }
  if (merged.length > 100) throw new Error('This import would exceed the 100-record history limit.');
  return merged.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}
