/**
 * High-resolution A4 Canvas 2D Invoice Renderer + Zero-Dependency A4 PDF-1.4 Writer.
 * Renders crisp bilingual (EN / 中文) freelance invoices, quotes, and receipts 100% locally.
 */
import { LABELS, formatMoney, calculateInvoiceTotals } from "./invoice-math.js";

const A4_W = 1240;
const A4_H = 1754;

function wrapLines(ctx, text, maxWidth) {
  const paragraphs = String(text || "").split("\n");
  const out = [];
  for (const para of paragraphs) {
    if (!para.trim()) {
      out.push("");
      continue;
    }
    const tokens = para.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]|[^\s\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]+|\s+/g) || [];
    let current = "";
    for (const tok of tokens) {
      const cand = current + tok;
      if (ctx.measureText(cand).width <= maxWidth || !current) {
        current = cand;
      } else {
        out.push(current.trimEnd());
        current = tok.trimStart();
      }
    }
    if (current.trim()) out.push(current.trimEnd());
  }
  return out;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function renderInvoiceToCanvas(canvas, invoice, { theme, logoImg = null, qrImg = null, showWatermark = true } = {}) {
  canvas.width = A4_W;
  canvas.height = A4_H;
  const ctx = canvas.getContext("2d");
  const lang = LABELS[invoice.lang] || LABELS.en;
  const totals = calculateInvoiceTotals(invoice);
  const cur = invoice.currency || "USD";
  const font = theme.id === "editorial-serif"
    ? 'Georgia, "Noto Serif SC", serif'
    : '"Inter", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';

  // White A4 paper
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, A4_W, A4_H);

  // Header band
  const headerH = 220;
  ctx.fillStyle = theme.headerBg;
  ctx.fillRect(0, 0, A4_W, headerH);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, headerH - 6, A4_W, 6);

  const padX = 76;

  // Brand / Logo on top-left
  let brandTextX = padX;
  if (logoImg) {
    const maxLogoH = 84;
    const maxLogoW = 180;
    const ratio = logoImg.width / logoImg.height;
    let lw = maxLogoH * ratio;
    let lh = maxLogoH;
    if (lw > maxLogoW) {
      lw = maxLogoW;
      lh = lw / ratio;
    }
    ctx.drawImage(logoImg, padX, 66, lw, lh);
    brandTextX = padX + lw + 22;
  }

  ctx.fillStyle = theme.headerInk;
  ctx.font = `800 36px ${font}`;
  ctx.fillText(invoice.fromName || "Your Studio / Name", brandTextX, 112);
  ctx.font = `400 20px ${font}`;
  ctx.globalAlpha = 0.85;
  ctx.fillText(invoice.fromEmail || "", brandTextX, 148);
  ctx.globalAlpha = 1;

  // Document type + number on top-right
  const docTitle = lang.docTypes[invoice.docType] || lang.docTypes.invoice;
  ctx.font = `800 44px ${font}`;
  const titleW = ctx.measureText(docTitle).width;
  ctx.fillStyle = theme.headerInk;
  ctx.fillText(docTitle, A4_W - padX - titleW, 112);

  const numStr = `${lang.number}: ${invoice.invoiceNumber || "INV-2026-001"}`;
  ctx.font = `600 21px ${font}`;
  ctx.globalAlpha = 0.9;
  const numW = ctx.measureText(numStr).width;
  ctx.fillText(numStr, A4_W - padX - numW, 152);
  ctx.globalAlpha = 1;

  // Meta row: FROM / BILL TO / DATES
  let y = headerH + 56;
  const colW = 350;

  // Column 1: FROM details
  ctx.fillStyle = theme.accent;
  ctx.font = `700 16px ${font}`;
  ctx.fillText(lang.from, padX, y);
  ctx.fillStyle = theme.ink;
  ctx.font = `700 22px ${font}`;
  ctx.fillText(invoice.fromName || "", padX, y + 32);
  ctx.fillStyle = theme.muted;
  ctx.font = `400 18px ${font}`;
  const fromLines = wrapLines(ctx, invoice.fromAddress || "", colW);
  fromLines.slice(0, 4).forEach((ln, idx) => ctx.fillText(ln, padX, y + 62 + idx * 26));

  // Column 2: BILL TO
  const col2X = padX + 390;
  ctx.fillStyle = theme.accent;
  ctx.font = `700 16px ${font}`;
  ctx.fillText(lang.billTo, col2X, y);
  ctx.fillStyle = theme.ink;
  ctx.font = `700 22px ${font}`;
  ctx.fillText(invoice.toName || "Client Name", col2X, y + 32);
  ctx.fillStyle = theme.muted;
  ctx.font = `400 18px ${font}`;
  const toLines = wrapLines(ctx, `${invoice.toEmail ? invoice.toEmail + "\n" : ""}${invoice.toAddress || ""}`, colW);
  toLines.slice(0, 4).forEach((ln, idx) => ctx.fillText(ln, col2X, y + 62 + idx * 26));

  // Column 3: Dates + Balance Due badge
  const col3X = A4_W - padX - 280;
  drawRoundedRect(ctx, col3X, y - 18, 280, 158, 14);
  ctx.fillStyle = theme.soft;
  ctx.fill();
  ctx.fillStyle = theme.muted;
  ctx.font = `600 16px ${font}`;
  ctx.fillText(`${lang.issueDate}: ${invoice.issueDate || ""}`, col3X + 20, y + 18);
  ctx.fillText(`${lang.dueDate}: ${invoice.dueDate || ""}`, col3X + 20, y + 48);
  ctx.fillStyle = theme.accent;
  ctx.font = `700 15px ${font}`;
  ctx.fillText(lang.balanceDue.toUpperCase(), col3X + 20, y + 88);
  ctx.fillStyle = theme.ink;
  ctx.font = `800 30px ${font}`;
  ctx.fillText(formatMoney(totals.balanceDue, cur), col3X + 20, y + 124);

  // Line items table
  y += 206;
  const tableW = A4_W - padX * 2;
  drawRoundedRect(ctx, padX, y, tableW, 48, 8);
  ctx.fillStyle = theme.accent;
  ctx.fill();

  const colDescX = padX + 20;
  const colQtyX = padX + 680;
  const colRateX = padX + 800;
  const colAmtRight = padX + tableW - 20;

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 18px ${font}`;
  ctx.fillText(lang.item, colDescX, y + 31);
  ctx.fillText(lang.qty, colQtyX, y + 31);
  ctx.fillText(lang.rate, colRateX, y + 31);
  const amtHeadW = ctx.measureText(lang.amount).width;
  ctx.fillText(lang.amount, colAmtRight - amtHeadW, y + 31);

  y += 58;
  totals.items.slice(0, 12).forEach((item, idx) => {
    const descLines = wrapLines(ctx, item.description || "Service item", 620).slice(0, 2);
    const rowH = Math.max(54, descLines.length * 28 + 24);
    if (idx % 2 === 1) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(padX, y, tableW, rowH);
    }
    ctx.fillStyle = theme.ink;
    ctx.font = `500 20px ${font}`;
    descLines.forEach((ln, li) => ctx.fillText(ln, colDescX, y + 32 + li * 26));

    ctx.fillStyle = theme.muted;
    ctx.font = `500 20px ${font}`;
    ctx.fillText(String(item.qty), colQtyX, y + 32);
    ctx.fillText(formatMoney(item.rate, cur), colRateX, y + 32);

    ctx.fillStyle = theme.ink;
    ctx.font = `700 20px ${font}`;
    const lineStr = formatMoney(item.lineTotal, cur);
    ctx.fillText(lineStr, colAmtRight - ctx.measureText(lineStr).width, y + 32);

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, y + rowH);
    ctx.lineTo(padX + tableW, y + rowH);
    ctx.stroke();

    y += rowH;
  });

  // Totals block on the right
  y += 28;
  const totX = A4_W - padX - 400;
  const totRight = A4_W - padX;
  const drawTotRow = (label, value, bold = false, highlight = false) => {
    if (highlight) {
      drawRoundedRect(ctx, totX - 16, y - 28, 416, 50, 10);
      ctx.fillStyle = theme.soft;
      ctx.fill();
    }
    ctx.fillStyle = bold ? theme.ink : theme.muted;
    ctx.font = `${bold ? 800 : 500} ${bold ? 24 : 20}px ${font}`;
    ctx.fillText(label, totX, y + 4);
    ctx.fillStyle = highlight ? theme.accent : theme.ink;
    const vw = ctx.measureText(value).width;
    ctx.fillText(value, totRight - vw, y + 4);
    y += bold ? 52 : 36;
  };

  drawTotRow(lang.subtotal, formatMoney(totals.subtotal, cur));
  if (totals.discountAmount > 0) {
    drawTotRow(lang.discount, `-${formatMoney(totals.discountAmount, cur)}`);
  }
  if (totals.taxAmount > 0) {
    drawTotRow(`${lang.tax} (${totals.taxRate}%)`, formatMoney(totals.taxAmount, cur));
  }
  if (totals.depositPaid > 0) {
    drawTotRow(lang.deposit, `-${formatMoney(totals.depositPaid, cur)}`);
  }
  y += 10;
  drawTotRow(lang.balanceDue, formatMoney(totals.balanceDue, cur), true, true);

  // Payment Instructions + Notes + Optional QR Code at bottom
  const bottomY = Math.max(y + 34, 1340);
  const textMaxW = qrImg ? 820 : tableW;

  if (invoice.paymentDetails) {
    ctx.fillStyle = theme.accent;
    ctx.font = `700 17px ${font}`;
    ctx.fillText(lang.paymentInfo, padX, bottomY);
    ctx.fillStyle = theme.ink;
    ctx.font = `400 18px ${font}`;
    wrapLines(ctx, invoice.paymentDetails, textMaxW)
      .slice(0, 4)
      .forEach((ln, idx) => ctx.fillText(ln, padX, bottomY + 30 + idx * 26));
  }

  if (invoice.notes) {
    const notesY = bottomY + 150;
    ctx.fillStyle = theme.accent;
    ctx.font = `700 17px ${font}`;
    ctx.fillText(lang.notes, padX, notesY);
    ctx.fillStyle = theme.muted;
    ctx.font = `400 17px ${font}`;
    wrapLines(ctx, invoice.notes, textMaxW)
      .slice(0, 4)
      .forEach((ln, idx) => ctx.fillText(ln, padX, notesY + 28 + idx * 24));
  }

  if (qrImg) {
    const qrSize = 180;
    const qx = A4_W - padX - qrSize;
    const qy = bottomY - 12;
    drawRoundedRect(ctx, qx - 10, qy - 10, qrSize + 20, qrSize + 48, 12);
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.drawImage(qrImg, qx, qy, qrSize, qrSize);
    ctx.fillStyle = theme.muted;
    ctx.font = `600 15px ${font}`;
    const labelW = ctx.measureText(lang.scanToPay).width;
    ctx.fillText(lang.scanToPay, qx + (qrSize - labelW) / 2, qy + qrSize + 24);
  }

  // Footer watermark (hidden for Pro)
  if (showWatermark) {
    ctx.fillStyle = "#94a3b8";
    ctx.font = `500 16px ${font}`;
    const wm = "Generated locally with InvoiceCraft Studio · 100% browser-private";
    ctx.fillText(wm, (A4_W - ctx.measureText(wm).width) / 2, A4_H - 34);
  }
}

/**
 * Pure zero-dependency A4 PDF-1.4 writer (595 x 842 pt) embedding the rendered JPEG page.
 */
export function buildA4PdfFromJpeg(jpegDataUrl, imgWidth = A4_W, imgHeight = A4_H) {
  const enc = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const pushStr = (s) => {
    const b = enc.encode(s);
    chunks.push(b);
    offset += b.length;
  };
  const b64 = jpegDataUrl.split(",")[1];
  const bin = atob(b64);
  const jpg = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) jpg[i] = bin.charCodeAt(i);

  pushStr("%PDF-1.4\n%\xFF\xFF\xFF\xFF\n");
  const xref = [0];
  const obj = (id) => {
    xref[id] = offset;
    pushStr(`${id} 0 obj\n`);
  };

  obj(1);
  pushStr("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  obj(2);
  pushStr("<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
  obj(3);
  pushStr("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n");
  obj(4);
  pushStr(
    `<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`
  );
  chunks.push(jpg);
  offset += jpg.length;
  pushStr("\nendstream\nendobj\n");
  const stream = "q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n";
  obj(5);
  pushStr(`<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`);

  const xrefStart = offset;
  pushStr("xref\n0 6\n0000000000 65535 f \n");
  for (let id = 1; id <= 5; id += 1) {
    pushStr(`${String(xref[id]).padStart(10, "0")} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);
  return new Blob(chunks, { type: "application/pdf" });
}
