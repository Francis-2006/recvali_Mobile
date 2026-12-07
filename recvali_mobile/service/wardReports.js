// service/wardReports.js
// Ward reports: fetch monthly or yearly rows, summarize them, and download the CSV.

import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { apiRequest, API_URL } from './api';

// Endpoints. The paths include /api because API_URL is the host only
const PATHS = {
  monthly: '/api/v1/reports/monthly',
  monthlyCsv: '/api/v1/reports/monthly/csv',
  yearly: '/api/v1/reports/yearly',
  yearlyCsv: '/api/v1/reports/yearly/csv',
};

/** Round a number to two decimals. */
const round = (n) => Math.round(n * 100) / 100;

/**
 * Build a query string, skipping empty values such as "All wards".
 * Example: { ward_id: '', year: 2026 } becomes "?year=2026"
 */
function buildQuery(params) {
  const parts = Object.entries(params)
    .filter(([, value]) => value !== '' && value !== null && value !== undefined)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

/**
 * Find the report rows in a response. Accepts a plain array, an object
 * that wraps an array, or a single object of totals.
 */
function pickRows(res) {
  if (Array.isArray(res)) return res;
  if (res && typeof res === 'object') {
    const found = Object.values(res).find(Array.isArray);
    if (found) return found;
    if (Object.keys(res).length) return [res];
  }
  return [];
}

/**
 * Query parameters shared by the report and CSV calls.
 * Month is included only for the monthly view.
 */
function buildParams({ view, facilityId, wardId, year, month }) {
  const params = { facility_id: facilityId, ward_id: wardId, year };
  if (view === 'monthly') params.month = month; // '' means all months
  return buildQuery(params);
}

/**
 * Fetch report rows for the monthly or yearly view.
 */
export async function getWardReport({ view, facilityId, wardId, year, month, token }) {
  const path = view === 'monthly' ? PATHS.monthly : PATHS.yearly;
  const res = await apiRequest(`${path}${buildParams({ view, facilityId, wardId, year, month })}`, {
    token,
  });
  return pickRows(res);
}

/**
 * Download the CSV for the current filters, then open the share sheet
 * so the user can save it to Files or send it on.
 */
export async function downloadWardReportCsv({ view, facilityId, wardId, year, month, token }) {
  const path = view === 'monthly' ? PATHS.monthlyCsv : PATHS.yearlyCsv;
  const filename =
    view === 'monthly'
      ? `ward-report-${year}-${month || 'all-months'}.csv`
      : `ward-report-${year}.csv`;

  // Save the file in the app's cache folder. The token is needed to download it
  const target = `${FileSystem.cacheDirectory}${filename}`;
  const result = await FileSystem.downloadAsync(
    `${API_URL}${path}${buildParams({ view, facilityId, wardId, year, month })}`,
    target,
    { headers: { Authorization: `Bearer ${token}` } }
  );

  if (result.status >= 400) {
    throw new Error(`CSV download failed (${result.status})`);
  }
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }

  await Sharing.shareAsync(result.uri, {
    mimeType: 'text/csv',
    dialogTitle: filename,
    UTI: 'public.comma-separated-values-text',
  });
}

/**
 * Add up the counts across all rows and average the rates.
 * Returns the same keys the table and stat cards use.
 */
export function summarizeRows(rows) {
  const sum = (key) => rows.reduce((total, r) => total + (Number(r[key]) || 0), 0);
  const avg = (key) => (rows.length ? round(sum(key) / rows.length) : 0);

  return {
    admissions: sum('admissions'),
    discharges: sum('discharges'),
    deaths: sum('deaths'),
    transfers_in: sum('transfers_in'),
    transfers_out: sum('transfers_out'),
    total_patient_days: sum('total_patient_days'),
    average_daily_census: avg('average_daily_census'),
    average_occupancy_rate: avg('average_occupancy_rate'),
  };
}