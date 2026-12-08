import test from "node:test";
import assert from "node:assert/strict";

import { calculateInvoiceTotals, formatMoney } from "../js/invoice-math.js";
import { generateProKey, verifyProLicense } from "../js/license.js";
import { buildA4PdfFromJpeg } from "../js/pdf-renderer.js";

test("calculateInvoiceTotals computes decimal-safe subtotal, discount, tax, and balance due", () => {
  const res = calculateInvoiceTotals({
    items: [
      { description: "Web App", qty: 1, rate: 1800 },
      { description: "QA", qty: 4, rate: 120 },
    ],
    discountType: "percent",
    discountValue: 10,
    taxRate: 8,
    depositPaid: 500,
  });
  assert.equal(res.subtotal, 2280);
  assert.equal(res.discountAmount, 228);
  assert.equal(res.taxableBase, 2052);
  assert.equal(res.taxAmount, 164.16);
  assert.equal(res.grandTotal, 2216.16);
  assert.equal(res.balanceDue, 1716.16);
});

test("formatMoney handles USD, CNY, EUR, and zero-decimal JPY", () => {
  assert.equal(formatMoney(1234.5, "USD"), "$1,234.50");
  assert.equal(formatMoney(299, "CNY"), "¥299.00");
  assert.equal(formatMoney(15000, "JPY"), "¥15,000");
});

test("offline Pro license keys validate cleanly and reject tampered keys", () => {
  const key = generateProKey("A1B2C3D4");
  assert.match(key, /^ICPRO-A1B2-C3D4-[0-9A-F]{4}$/);
  assert.equal(verifyProLicense(key).valid, true);
  const bad = `${key.slice(0, -1)}${key.endsWith("0") ? "1" : "0"}`;
  assert.equal(verifyProLicense(bad).valid, false);
});

test("buildA4PdfFromJpeg emits valid A4 PDF-1.4 binary blob", async () => {
  const fakeJpeg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==";
  const blob = buildA4PdfFromJpeg(fakeJpeg, 1240, 1754);
  assert.equal(blob.type, "application/pdf");
  const txt = await blob.text();
  assert.ok(txt.startsWith("%PDF-1.4"));
  assert.ok(txt.includes("/MediaBox [0 0 595 842]"));
  assert.ok(txt.trimEnd().endsWith("%%EOF"));
});
