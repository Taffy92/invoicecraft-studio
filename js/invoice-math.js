/**
 * Decimal-safe Invoice / Quote / Receipt calculation engine, currency formatter,
 * and bilingual EN / 中文 label dictionary for InvoiceCraft Studio.
 */

export const CURRENCIES = [
  { code: "USD", symbol: "$", label: "USD ($) — US Dollar" },
  { code: "CNY", symbol: "¥", label: "CNY (¥) — Chinese Yuan / 人民币" },
  { code: "EUR", symbol: "€", label: "EUR (€) — Euro" },
  { code: "GBP", symbol: "£", label: "GBP (£) — British Pound" },
  { code: "JPY", symbol: "¥", label: "JPY (¥) — Japanese Yen" },
  { code: "SGD", symbol: "S$", label: "SGD (S$) — Singapore Dollar" },
  { code: "CAD", symbol: "C$", label: "CAD (C$) — Canadian Dollar" },
  { code: "AUD", symbol: "A$", label: "AUD (A$) — Australian Dollar" },
];

export const THEMES = [
  { id: "swiss-minimal", name: "Swiss Minimal", pro: false, accent: "#0f172a", soft: "#f1f5f9", ink: "#0f172a", muted: "#475569", headerBg: "#ffffff", headerInk: "#0f172a" },
  { id: "classic-blue", name: "Executive Blue", pro: false, accent: "#1d4ed8", soft: "#eff6ff", ink: "#0f172a", muted: "#475569", headerBg: "#1e3a8a", headerInk: "#ffffff" },
  { id: "matcha-studio", name: "Botanical Studio", pro: false, accent: "#0f5132", soft: "#ecfdf5", ink: "#10281b", muted: "#4b5d52", headerBg: "#0f5132", headerInk: "#ffffff" },
  { id: "obsidian-gold", name: "Obsidian Gold (Pro)", pro: true, accent: "#b45309", soft: "#fef3c7", ink: "#1c1917", muted: "#57534e", headerBg: "#1c1917", headerInk: "#fafaf9" },
  { id: "editorial-serif", name: "Legal Serif (Pro)", pro: true, accent: "#7c2d12", soft: "#fff7ed", ink: "#292524", muted: "#57534e", headerBg: "#faf7f2", headerInk: "#292524" },
  { id: "nordic-teal", name: "Nordic Agency (Pro)", pro: true, accent: "#0f766e", soft: "#f0fdfa", ink: "#134e4a", muted: "#475569", headerBg: "#0f766e", headerInk: "#ffffff" },
];

export const LABELS = {
  en: {
    docTypes: { invoice: "INVOICE", quote: "QUOTATION", receipt: "PAYMENT RECEIPT" },
    from: "FROM",
    billTo: "BILL TO",
    number: "Invoice #",
    issueDate: "Issue Date",
    dueDate: "Due Date",
    item: "Description",
    qty: "Qty",
    rate: "Unit Rate",
    amount: "Amount",
    subtotal: "Subtotal",
    discount: "Discount",
    tax: "Tax / VAT",
    deposit: "Paid / Deposit",
    balanceDue: "Balance Due",
    paymentInfo: "Payment Instructions",
    notes: "Notes & Terms",
    scanToPay: "Scan to Pay",
  },
  zh: {
    docTypes: { invoice: "结算单 / INVOICE", quote: "项目报价单 / QUOTE", receipt: "收款收据 / RECEIPT" },
    from: "开具方 / FROM",
    billTo: "客户方 / BILL TO",
    number: "单据编号",
    issueDate: "开具日期",
    dueDate: "到期日",
    item: "服务 / 项目明细",
    qty: "数量",
    rate: "单价",
    amount: "小计",
    subtotal: "合计 (Subtotal)",
    discount: "折扣优惠",
    tax: "税费 (Tax/VAT)",
    deposit: "已付定金",
    balanceDue: "应付余额 (Balance Due)",
    paymentInfo: "收款方式 / Payment Details",
    notes: "备注与条款",
    scanToPay: "扫码付款",
  },
};

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function formatMoney(amount, currencyCode = "USD") {
  const cur = CURRENCIES.find((c) => c.code === currencyCode) || CURRENCIES[0];
  const val = Number(amount) || 0;
  const decimals = currencyCode === "JPY" ? 0 : 2;
  const formatted = Math.abs(val).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${val < 0 ? "-" : ""}${cur.symbol}${formatted}`;
}

export function calculateInvoiceTotals({ items = [], discountType = "percent", discountValue = 0, taxRate = 0, depositPaid = 0 } = {}) {
  const normalizedItems = (items || []).map((item) => {
    const qty = Math.max(0, Number(item.qty) || 0);
    const rate = Math.max(0, Number(item.rate) || 0);
    const lineTotal = round2(qty * rate);
    return {
      description: String(item.description || "").trim(),
      qty,
      rate,
      lineTotal,
    };
  });

  const subtotal = round2(normalizedItems.reduce((sum, it) => sum + it.lineTotal, 0));
  const rawDiscount = Math.max(0, Number(discountValue) || 0);
  const discountAmount =
    discountType === "percent"
      ? round2(subtotal * (Math.min(100, rawDiscount) / 100))
      : round2(Math.min(subtotal, rawDiscount));

  const taxableBase = round2(Math.max(0, subtotal - discountAmount));
  const safeTaxRate = Math.max(0, Math.min(100, Number(taxRate) || 0));
  const taxAmount = round2(taxableBase * (safeTaxRate / 100));
  const grandTotal = round2(taxableBase + taxAmount);
  const safeDeposit = round2(Math.max(0, Number(depositPaid) || 0));
  const balanceDue = round2(Math.max(0, grandTotal - safeDeposit));

  return {
    items: normalizedItems,
    subtotal,
    discountAmount,
    taxableBase,
    taxRate: safeTaxRate,
    taxAmount,
    grandTotal,
    depositPaid: safeDeposit,
    balanceDue,
  };
}
