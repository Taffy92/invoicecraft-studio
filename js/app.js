import { CURRENCIES, THEMES, calculateInvoiceTotals, formatMoney } from "./invoice-math.js";
import { renderInvoiceToCanvas, buildA4PdfFromJpeg } from "./pdf-renderer.js";
import { verifyProLicense } from "./license.js";

const PRO_KEY = "invoicecraft_pro_key_v1";
const HISTORY_KEY = "invoicecraft_history_v1";

function todayStr(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

const state = {
  lang: "en",
  docType: "invoice",
  currency: "USD",
  themeId: "classic-blue",
  invoiceNumber: "INV-2026-001",
  issueDate: todayStr(0),
  dueDate: todayStr(14),
  fromName: "Northstar Indie Studio",
  fromEmail: "billing@northstar.studio",
  fromAddress: "120 Market St, Suite 400\nSan Francisco, CA 94105",
  toName: "Acme Labs Inc.",
  toEmail: "ap@acmelabs.example",
  toAddress: "450 Innovation Way\nAustin, TX 78701",
  items: [
    { description: "Full-Stack Web Application Architecture & UI Implementation", qty: 1, rate: 1800 },
    { description: "Automated Test Suite & Production Deployment Setup", qty: 1, rate: 450 },
    { description: "Technical Documentation & Handoff Workshop (Hours)", qty: 4, rate: 120 },
  ],
  discountType: "percent",
  discountValue: 5,
  taxRate: 0,
  depositPaid: 500,
  paymentDetails: "Bank Wire / ACH: Routing 021000021 · Account 88401293\nWise / PayPal: billing@northstar.studio",
  notes: "Thank you for your business! Please remit payment within 14 days of issue date.",
  logoImg: null,
  qrImg: null,
  isPro: false,
  hideWatermark: false,
  history: [],
};

function loadSaved() {
  try {
    const k = localStorage.getItem(PRO_KEY);
    if (k && verifyProLicense(k).valid) {
      state.isPro = true;
      state.hideWatermark = true;
    }
    const h = localStorage.getItem(HISTORY_KEY);
    if (h) state.history = JSON.parse(h);
  } catch {
    // ignore
  }
}

function getTheme() {
  return THEMES.find((t) => t.id === state.themeId) || THEMES[0];
}

function renderPreview() {
  const canvas = document.querySelector("#invoice-canvas");
  if (!canvas) return;
  renderInvoiceToCanvas(canvas, state, {
    theme: getTheme(),
    logoImg: state.logoImg,
    qrImg: state.qrImg,
    showWatermark: !(state.isPro && state.hideWatermark),
  });
  const totals = calculateInvoiceTotals(state);
  const sumEl = document.querySelector("#live-balance");
  if (sumEl) {
    sumEl.textContent = `${formatMoney(totals.balanceDue, state.currency)} (${state.currency})`;
  }
}

function renderLineItemsEditor() {
  const tbody = document.querySelector("#items-tbody");
  if (!tbody) return;
  tbody.innerHTML = state.items
    .map(
      (item, idx) => `
      <tr data-idx="${idx}">
        <td><input type="text" class="item-desc" value="${item.description.replace(/"/g, "&quot;")}" /></td>
        <td><input type="number" class="item-qty" min="0" step="0.5" value="${item.qty}" /></td>
        <td><input type="number" class="item-rate" min="0" step="0.01" value="${item.rate}" /></td>
        <td><button type="button" class="btn-del-item" data-idx="${idx}" title="Remove">✕</button></td>
      </tr>`
    )
    .join("");
}

function renderThemes() {
  const grid = document.querySelector("#theme-grid");
  if (!grid) return;
  grid.innerHTML = THEMES.map((t) => {
    const locked = t.pro && !state.isPro;
    return `
      <button type="button" class="theme-btn ${t.id === state.themeId ? "active" : ""}" data-theme="${t.id}">
        <span class="swatch" style="background:${t.accent}"></span>
        <span>${t.name}</span>
        ${locked ? `<span class="pro-tag">PRO</span>` : ""}
      </button>`;
  }).join("");
}

function renderHistory() {
  const box = document.querySelector("#history-list");
  if (!box) return;
  if (!state.history.length) {
    box.innerHTML = `<p class="muted">No saved invoices yet. Click "Save to Local Book" to store reusable snapshots.</p>`;
    return;
  }
  box.innerHTML = state.history
    .slice(0, 8)
    .map(
      (h, i) => `
      <div class="history-row">
        <div>
          <strong>${h.invoiceNumber}</strong> · ${h.toName}
          <span class="muted">(${formatMoney(calculateInvoiceTotals(h).balanceDue, h.currency)})</span>
        </div>
        <button type="button" class="btn-ghost btn-load-hist" data-idx="${i}">Load</button>
      </div>`
    )
    .join("");
}

function updateProUi() {
  const badge = document.querySelector("#pro-badge");
  const wmCheck = document.querySelector("#hide-wm-toggle");
  const qrInput = document.querySelector("#qr-upload");
  if (badge) {
    badge.textContent = state.isPro ? "PRO UNLOCKED ✓" : "FREE TIER";
    badge.className = `pill ${state.isPro ? "pro-ok" : ""}`;
  }
  if (wmCheck) {
    wmCheck.disabled = !state.isPro;
    wmCheck.checked = state.isPro && state.hideWatermark;
  }
  if (qrInput) {
    qrInput.disabled = !state.isPro;
  }
  renderThemes();
  renderPreview();
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function syncFieldsFromState() {
  const map = {
    "#lang-select": state.lang,
    "#doctype-select": state.docType,
    "#currency-select": state.currency,
    "#inv-number": state.invoiceNumber,
    "#issue-date": state.issueDate,
    "#due-date": state.dueDate,
    "#from-name": state.fromName,
    "#from-email": state.fromEmail,
    "#from-address": state.fromAddress,
    "#to-name": state.toName,
    "#to-email": state.toEmail,
    "#to-address": state.toAddress,
    "#discount-type": state.discountType,
    "#discount-value": state.discountValue,
    "#tax-rate": state.taxRate,
    "#deposit-paid": state.depositPaid,
    "#payment-details": state.paymentDetails,
    "#notes-input": state.notes,
  };
  for (const [sel, val] of Object.entries(map)) {
    const el = document.querySelector(sel);
    if (el) el.value = val;
  }
}

function wireEvents() {
  const bind = (sel, key, transform = (v) => v) => {
    document.querySelector(sel)?.addEventListener("input", (e) => {
      state[key] = transform(e.target.value);
      renderPreview();
    });
  };
  bind("#lang-select", "lang");
  bind("#doctype-select", "docType");
  bind("#currency-select", "currency");
  bind("#inv-number", "invoiceNumber");
  bind("#issue-date", "issueDate");
  bind("#due-date", "dueDate");
  bind("#from-name", "fromName");
  bind("#from-email", "fromEmail");
  bind("#from-address", "fromAddress");
  bind("#to-name", "toName");
  bind("#to-email", "toEmail");
  bind("#to-address", "toAddress");
  bind("#discount-type", "discountType");
  bind("#discount-value", "discountValue", Number);
  bind("#tax-rate", "taxRate", Number);
  bind("#deposit-paid", "depositPaid", Number);
  bind("#payment-details", "paymentDetails");
  bind("#notes-input", "notes");

  // Line items delegation
  document.querySelector("#items-tbody")?.addEventListener("input", (e) => {
    const tr = e.target.closest("tr");
    if (!tr) return;
    const idx = Number(tr.dataset.idx);
    state.items[idx] = {
      description: tr.querySelector(".item-desc").value,
      qty: Number(tr.querySelector(".item-qty").value) || 0,
      rate: Number(tr.querySelector(".item-rate").value) || 0,
    };
    renderPreview();
  });

  document.querySelector("#items-tbody")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-del-item");
    if (!btn) return;
    state.items.splice(Number(btn.dataset.idx), 1);
    renderLineItemsEditor();
    renderPreview();
  });

  document.querySelector("#add-item-btn")?.addEventListener("click", () => {
    state.items.push({ description: "New line item", qty: 1, rate: 100 });
    renderLineItemsEditor();
    renderPreview();
  });

  // Theme selector
  document.querySelector("#theme-grid")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".theme-btn");
    if (!btn) return;
    const t = THEMES.find((x) => x.id === btn.dataset.theme);
    if (!t) return;
    if (t.pro && !state.isPro) {
      document.querySelector("#pro-modal")?.showModal();
      return;
    }
    state.themeId = t.id;
    renderThemes();
    renderPreview();
  });

  // Logo & Payment QR upload
  document.querySelector("#logo-upload")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      state.logoImg = img;
      renderPreview();
    };
    img.src = URL.createObjectURL(f);
  });

  document.querySelector("#qr-upload")?.addEventListener("change", (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      state.qrImg = img;
      renderPreview();
    };
    img.src = URL.createObjectURL(f);
  });

  document.querySelector("#hide-wm-toggle")?.addEventListener("change", (e) => {
    state.hideWatermark = e.target.checked;
    renderPreview();
  });

  // Export PDF & PNG
  document.querySelector("#download-pdf-btn")?.addEventListener("click", () => {
    const canvas = document.querySelector("#invoice-canvas");
    const jpeg = canvas.toDataURL("image/jpeg", 0.94);
    const pdfBlob = buildA4PdfFromJpeg(jpeg, canvas.width, canvas.height);
    downloadBlob(pdfBlob, `${state.invoiceNumber || "invoice"}.pdf`);
  });

  document.querySelector("#download-png-btn")?.addEventListener("click", () => {
    const canvas = document.querySelector("#invoice-canvas");
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, `${state.invoiceNumber || "invoice"}.png`);
    }, "image/png");
  });

  // Save to local invoice book
  document.querySelector("#save-book-btn")?.addEventListener("click", () => {
    const snapshot = {
      lang: state.lang,
      docType: state.docType,
      currency: state.currency,
      themeId: state.themeId,
      invoiceNumber: state.invoiceNumber,
      issueDate: state.issueDate,
      dueDate: state.dueDate,
      fromName: state.fromName,
      fromEmail: state.fromEmail,
      fromAddress: state.fromAddress,
      toName: state.toName,
      toEmail: state.toEmail,
      toAddress: state.toAddress,
      items: structuredClone(state.items),
      discountType: state.discountType,
      discountValue: state.discountValue,
      taxRate: state.taxRate,
      depositPaid: state.depositPaid,
      paymentDetails: state.paymentDetails,
      notes: state.notes,
    };
    state.history.unshift(snapshot);
    state.history = state.history.slice(0, 30);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history));
    } catch {
      // ignore
    }
    renderHistory();
  });

  document.querySelector("#history-list")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-load-hist");
    if (!btn) return;
    const item = state.history[Number(btn.dataset.idx)];
    if (!item) return;
    Object.assign(state, structuredClone(item));
    syncFieldsFromState();
    renderLineItemsEditor();
    renderThemes();
    renderPreview();
  });

  // Pro modal
  document.querySelector("#open-pro-btn")?.addEventListener("click", () => {
    document.querySelector("#pro-modal")?.showModal();
  });
  document.querySelector("#close-pro-btn")?.addEventListener("click", () => {
    document.querySelector("#pro-modal")?.close();
  });
  document.querySelector("#pro-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const key = document.querySelector("#pro-key-input")?.value || "";
    const msg = document.querySelector("#pro-msg");
    const res = verifyProLicense(key);
    if (!res.valid) {
      if (msg) {
        msg.textContent = res.reason;
        msg.className = "key-msg err";
      }
      return;
    }
    state.isPro = true;
    state.hideWatermark = true;
    try {
      localStorage.setItem(PRO_KEY, res.key);
    } catch {
      // ignore
    }
    if (msg) {
      msg.textContent = `Pro Unlocked (${res.key})! All 6 themes, QR payment embed & clean PDF export enabled.`;
      msg.className = "key-msg ok";
    }
    updateProUi();
  });
}

function init() {
  loadSaved();
  const curSel = document.querySelector("#currency-select");
  if (curSel) {
    curSel.innerHTML = CURRENCIES.map((c) => `<option value="${c.code}">${c.label}</option>`).join("");
  }
  syncFieldsFromState();
  renderLineItemsEditor();
  renderHistory();
  wireEvents();
  updateProUi();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
