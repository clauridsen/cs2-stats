const LOCALE = 'da-DK';
export const DASH = '–';

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const $ = (selector, root = document) => root.querySelector(selector);
export const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
export const isNumber = Number.isFinite;

export function formatNumber(value, decimals = 0) {
  if (!isNumber(value)) return DASH;
  return value.toLocaleString(LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Formats a value that is already on a 0–100 scale. */
export function formatPercent(value, decimals = 1) {
  return isNumber(value) ? `${formatNumber(value, decimals)} %` : DASH;
}

export function formatSigned(value, decimals = 2) {
  if (!isNumber(value)) return DASH;
  return (value > 0 ? '+' : '') + formatNumber(value, decimals);
}

export function formatUnit(value, decimals, unit) {
  return isNumber(value) ? `${formatNumber(value, decimals)} ${unit}` : DASH;
}

export const formatDate = (date) =>
  date.toLocaleDateString(LOCALE, { day: '2-digit', month: 'short', year: 'numeric' });
export const formatShortDate = (date) =>
  date.toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit' });
export const formatTime = (date) =>
  date.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

/** Leetify mixes 0–1 fractions and 0–100 percentages; normalise to 0–100. */
export function toPercent(value) {
  if (value == null || !isNumber(Number(value))) return NaN;
  return Math.abs(value) <= 1 ? value * 100 : Number(value);
}

export function mean(values) {
  const numbers = values.filter(isNumber);
  return numbers.length ? numbers.reduce((sum, v) => sum + v, 0) / numbers.length : NaN;
}

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const ratio = (a, b) => (isNumber(a) && b ? a / b : NaN);
