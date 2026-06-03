import { readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { jsPDF } = require('jspdf');

const md = readFileSync('DOCUMENTATION.md', 'utf8');

// ─── Page dimensions (A4) ────────────────────────────────────────
const PW     = 210;
const PH     = 297;
const ML     = 20;   // margin left
const MR     = 20;   // margin right
const MT     = 18;   // margin top
const MB     = 18;   // margin bottom
const CW     = PW - ML - MR;   // content width
const FOOTER = PH - 12;
const BODY_END = PH - MB - 10;

// ─── Colours ─────────────────────────────────────────────────────
const C = {
  primary  : [22,  78, 139],
  accent   : [37,  99, 235],
  dark     : [31,  41,  55],
  mid      : [75,  85,  99],
  light    : [156,163,175],
  white    : [255,255,255],
  rowEven  : [255,255,255],
  rowOdd   : [248,250,252],
  codeBg   : [241,245,249],
  codeText : [30, 58,138],
  noteBg   : [239,246,255],
  noteText : [30, 64,175],
  border   : [209,213,219],
  hdrBg    : [22, 78,139],
  hdrText  : [255,255,255],
};

const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
let y      = MT;
let pageNo = 1;

// ─── Helpers ─────────────────────────────────────────────────────
const rgb  = (...c) => doc.setTextColor(...c);
const fill = (...c) => doc.setFillColor(...c);
const drw  = (...c) => doc.setDrawColor(...c);

function font(style, size, color = C.dark) {
  doc.setFont('helvetica', style);
  doc.setFontSize(size);
  rgb(...color);
}

function pageHeader() {
  fill(...C.primary);
  doc.rect(0, 0, PW, 10, 'F');
  font('bold', 8, C.white);
  doc.text('Booking Management System — Technical Documentation', ML, 7);
  font('normal', 8, [180,210,255]);
  doc.text('ODL Engineering  |  v1.0.0', PW - MR, 7, { align: 'right' });
}

function pageFooter() {
  drw(...C.border);
  doc.line(ML, FOOTER - 2, PW - MR, FOOTER - 2);
  font('normal', 7.5, C.light);
  doc.text('Booking Management System', ML, FOOTER + 3);
  doc.text(`Page ${pageNo}`, PW - MR, FOOTER + 3, { align: 'right' });
}

function newPage() {
  pageFooter();
  doc.addPage();
  pageNo++;
  y = MT + 4;
  pageHeader();
}

function check(needed) {
  if (y + needed > BODY_END) newPage();
}

function gap(n = 2) { y += n; }

// ─── Renderers ───────────────────────────────────────────────────

function h1(text) {
  check(14);
  gap(4);
  fill(...C.primary);
  doc.rect(ML, y, CW, 10, 'F');
  // left accent strip
  fill(...C.accent);
  doc.rect(ML, y, 3, 10, 'F');
  font('bold', 13, C.white);
  doc.text(text, ML + 6, y + 7);
  y += 14;
}

function h2(text) {
  check(12);
  gap(5);
  font('bold', 11.5, C.primary);
  doc.text(text, ML, y + 4);
  drw(...C.accent);
  doc.setLineWidth(0.4);
  doc.line(ML, y + 6, ML + CW, y + 6);
  doc.setLineWidth(0.2);
  y += 10;
}

function h3(text) {
  check(10);
  gap(3);
  font('bold', 10, C.accent);
  doc.text(text, ML, y + 4);
  y += 8;
}

function h4(text) {
  check(8);
  gap(2);
  font('bold', 9.5, C.dark);
  doc.text(text, ML, y + 4);
  y += 7;
}

function para(text) {
  if (!text.trim()) return;
  const clean = text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^>\s*/,'');
  font('normal', 9.5, C.dark);
  const lines = doc.splitTextToSize(clean, CW);
  lines.forEach(ln => {
    check(5.5);
    doc.text(ln, ML, y + 4);
    y += 5.2;
  });
  gap(1.5);
}

function bullet(raw) {
  const level   = (raw.match(/^(\s*)/)[1].length / 2) | 0;
  const content = raw.replace(/^\s*[-*]\s*/, '').trim()
                     .replace(/`([^`]+)`/g, '$1')
                     .replace(/\*\*([^*]+)\*\*/g, '$1');
  const indent  = ML + 4 + level * 4;
  const tw      = CW - 4 - level * 4;
  const lines   = doc.splitTextToSize(content, tw);
  check(5.5 * lines.length + 1);
  // dot
  fill(...C.accent);
  doc.circle(indent - 2, y + 3.2, 0.9, 'F');
  font('normal', 9, C.dark);
  lines.forEach((ln, i) => {
    doc.text(ln, indent, y + 4 + i * 5);
  });
  y += 5 * lines.length + 1;
}

function codeBlock(clines) {
  if (!clines.length) return;
  const lh  = 4.8;
  const bh  = clines.length * lh + 6;
  check(bh + 4);
  fill(...C.codeBg);
  drw(...C.border);
  doc.setLineWidth(0.2);
  doc.roundedRect(ML, y, CW, bh, 1, 1, 'FD');
  fill(...C.accent);
  doc.rect(ML, y, 2.5, bh, 'F');
  font('normal', 7.5, C.codeText);
  clines.forEach((ln, i) => {
    const x = ML + 6;
    const ty = y + 4.5 + i * lh;
    const tw = CW - 8;
    const wrapped = doc.splitTextToSize(ln, tw);
    wrapped.forEach((wl, wi) => {
      doc.text(wl, x, ty + wi * lh);
    });
  });
  y += bh + 4;
}

function noteBlock(text) {
  const content = text.replace(/^>\s*(\[!NOTE\])?\s*/i, '').trim();
  if (!content) return;
  font('normal', 8.5, C.noteText);
  const lines = doc.splitTextToSize(`ℹ  ${content}`, CW - 8);
  const bh = lines.length * 5 + 5;
  check(bh + 3);
  fill(...C.noteBg);
  drw(...C.accent);
  doc.setLineWidth(0.3);
  doc.roundedRect(ML, y, CW, bh, 1, 1, 'FD');
  doc.setLineWidth(0.2);
  lines.forEach((ln, i) => doc.text(ln, ML + 4, y + 4.5 + i * 5));
  y += bh + 3;
}

function divider() {
  gap(3);
  drw(...C.border);
  doc.setLineWidth(0.2);
  doc.line(ML, y, ML + CW, y);
  gap(4);
}

// ─── Table Renderer ───────────────────────────────────────────────
const METHOD_COLORS = {
  GET    : [5, 150,105],
  POST   : [37, 99,235],
  PUT    : [124,58,237],
  PATCH  : [217,119, 6],
  DELETE : [220, 38, 38],
};

function renderTable(rows) {
  if (rows.length < 3) return;   // need header + sep + at least 1 data row
  const headers  = rows[0].map(s => s.trim());
  const dataRows = rows.slice(2).map(r => r.map(s => (s || '').trim()));
  const cols     = headers.length;
  if (cols === 0) return;

  // Auto column widths: equal split
  const colW = Array(cols).fill(CW / cols);

  const CELL_H  = 7;
  const HDR_H   = 8;
  const padding = 2;

  // Estimate if whole table fits; if not, split across pages is fine row-by-row
  check(HDR_H + CELL_H);

  // Header
  fill(...C.hdrBg);
  doc.rect(ML, y, CW, HDR_H, 'F');
  font('bold', 8, C.white);
  let xc = ML;
  headers.forEach((h, i) => {
    doc.text(h, xc + padding, y + 5.5);
    xc += colW[i];
  });
  y += HDR_H;

  // Data rows
  dataRows.forEach((row, ri) => {
    check(CELL_H);
    fill(...(ri % 2 === 0 ? C.rowEven : C.rowOdd));
    doc.rect(ML, y, CW, CELL_H, 'F');
    drw(...C.border);
    doc.setLineWidth(0.15);
    doc.rect(ML, y, CW, CELL_H);

    xc = ML;
    row.forEach((cell, ci) => {
      if (METHOD_COLORS[cell]) {
        const mc = METHOD_COLORS[cell];
        fill(...mc);
        const bw = cell.length * 1.9 + 3;
        doc.roundedRect(xc + padding, y + 1.5, bw, 4, 0.8, 0.8, 'F');
        font('bold', 7, C.white);
        doc.text(cell, xc + padding + 1.5, y + 4.8);
      } else {
        font('normal', 7.8, C.dark);
        const wrapped = doc.splitTextToSize(cell, colW[ci] - padding * 2);
        doc.text(wrapped[0] || '', xc + padding, y + 4.8);
      }
      xc += colW[ci];
    });
    y += CELL_H;
  });
  gap(4);
}

// ─── API Endpoint Banner ──────────────────────────────────────────
function apiEndpoint(method, path, desc) {
  check(12);
  gap(3);
  const mc = METHOD_COLORS[method] || C.mid;
  fill(...mc);
  const mw = method.length * 2.2 + 5;
  doc.rect(ML, y, mw, 9, 'F');
  font('bold', 8.5, C.white);
  doc.text(method, ML + 2.5, y + 6);

  fill(...C.noteBg);
  doc.rect(ML + mw, y, CW - mw, 9, 'F');
  drw(...mc);
  doc.setLineWidth(0.3);
  doc.rect(ML, y, CW, 9);
  doc.setLineWidth(0.2);

  font('bold', 9, C.primary);
  doc.text(path, ML + mw + 3, y + 6);

  if (desc) {
    const pw = doc.getTextWidth(path) + 6;
    font('italic', 8, C.mid);
    doc.text(`— ${desc}`, ML + mw + 3 + pw, y + 6);
  }
  y += 12;
}

// ─── Parse DOCUMENTATION.md ──────────────────────────────────────
// First, regenerate the md content cleanly from the sections
// (we skip "## Table of Contents" lines and the front matter blockquote)

const lines      = md.split('\n');
let inCode       = false;
let codeLines    = [];
let inTable      = false;
let tableRows    = [];
let skipTOC      = false;

// Init first page
pageHeader();
y = MT + 6;

for (let i = 0; i < lines.length; i++) {
  const raw = lines[i];

  // ── fenced code ──
  if (raw.startsWith('```')) {
    if (!inCode) {
      if (inTable) { renderTable(tableRows); tableRows = []; inTable = false; }
      inCode = true; codeLines = [];
    } else {
      renderCode(codeLines);
      inCode = false; codeLines = [];
    }
    continue;
  }
  if (inCode) { codeLines.push(raw); continue; }

  // ── table ──
  if (raw.startsWith('|')) {
    inTable = true;
    tableRows.push(raw.split('|').slice(1, -1));
    continue;
  }
  if (inTable) {
    renderTable(tableRows);
    tableRows = []; inTable = false;
  }

  // ── skip TOC section (lines like "1. [...](...)" inside Table of Contents) ──
  if (/^## Table of Contents/.test(raw)) { skipTOC = true; continue; }
  if (skipTOC && /^## /.test(raw) && !/Table of Contents/.test(raw)) { skipTOC = false; }
  if (skipTOC) continue;

  // ── skip front-matter blockquote (> **Version:...) ──
  if (/^>\s*\*\*Version/.test(raw)) continue;

  // ── divider ──
  if (/^---+$/.test(raw.trim())) { divider(); continue; }

  // ── headings ──
  if (raw.startsWith('# '))    { h1(raw.slice(2).trim()); continue; }
  if (raw.startsWith('## '))   { h2(raw.slice(3).trim()); continue; }
  if (raw.startsWith('### '))  { h3(raw.slice(4).trim()); continue; }
  if (raw.startsWith('#### ')) { h4(raw.slice(5).trim()); continue; }

  // ── note/alert ──
  if (/^>\s*\[!NOTE\]/i.test(raw)) { noteBlock(lines[++i] || ''); continue; }
  if (/^>\s*\[!(TIP|IMPORTANT|WARNING|CAUTION)\]/i.test(raw)) { noteBlock(lines[++i] || ''); continue; }
  if (raw.startsWith('> ') && !raw.startsWith('> [')) { noteBlock(raw); continue; }

  // ── bullets ──
  if (/^\s*[-*]\s/.test(raw)) { bullet(raw); continue; }

  // ── numbered list ──
  if (/^\s*\d+\.\s/.test(raw)) { bullet(raw.replace(/^\s*\d+\.\s/, '- ')); continue; }

  // ── blank ──
  if (!raw.trim()) { gap(2); continue; }

  // ── paragraph ──
  para(raw);
}

if (inTable) renderTable(tableRows);
if (inCode)  codeBlock(codeLines);

pageFooter();

// ─── Save ────────────────────────────────────────────────────────
const buf = Buffer.from(doc.output('arraybuffer'));
writeFileSync('DOCUMENTATION.pdf', buf);
console.log(`✅  DOCUMENTATION.pdf generated — ${pageNo} pages`);

function renderCode(clines) { codeBlock(clines); }
