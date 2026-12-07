/* CSV reading and writing (RFC 4180: quoted fields, doubled quotes, CRLF), the dialect spreadsheets export and import. */

/** rows of strings */
export function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false, i = 0;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i += 2; continue; } q = false; i++; continue; }
      f += ch; i++; continue;
    }
    if (ch === '"') { q = true; i++; continue; }
    if (ch === ',') { row.push(f); f = ''; i++; continue; }
    if (ch === '\r' || ch === '\n') { row.push(f); rows.push(row); row = []; f = ''; i += ch === '\r' && text[i + 1] === '\n' ? 2 : 1; continue; }
    f += ch; i++;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}

/** objects keyed by the header row (like Python's csv.DictReader: blank lines skipped, missing cells undefined) */
export function parseCSVObjects(text) {
  const rows = parseCSV(text).filter(r => !(r.length === 1 && r[0] === '') && r.length);
  if (!rows.length) return { header: [], rows: [] };
  const header = rows[0];
  return { header, rows: rows.slice(1).map(r => Object.fromEntries(header.map((h, i) => [h, r[i]]))) };
}

const cell = v => { v = v == null ? '' : String(v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
export const toCSV = rows => rows.map(r => r.map(cell).join(',')).join('\r\n') + '\r\n';
