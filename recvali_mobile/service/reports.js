// Shared API helper from the previous step
import { apiRequest } from './api';

// API paths. Change these to match your backend
const WARDS_PATH = '/api/v1/bed-utilization/wards';
const MONTHLY_REPORT_PATH = '/api/v1/reports/monthly';
const GENERATE_REPORT_PATH = '/api/v1/reports/monthly';
 // Reconciliation endpoint. Change this to match your backend
  const RECONCILIATION_PATH = '/api/v1/reconciliation/monthly/bed-utilization-inpatient-statement';

  // Your facility id from the backend (your sample response uses 1)
  const DEFAULT_FACILITY_ID = 1;

/**
 * Round a number to a fixed number of decimals.
 * Returns null if there is no number, so the UI can show a dash.
 */
const round = (n, decimals = 2) =>
  n === null || n === undefined || Number.isNaN(n)
    ? null
    : Math.round(n * 10 ** decimals) / 10 ** decimals;

/**
 * Fetch all wards and normalise them to { id, name }.
 * This lets the rest of the app use one shape, whatever the API sends.
 */
export async function getWards(token) {
  const res = await apiRequest(WARDS_PATH, { token });
  const list = Array.isArray(res) ? res : res.data ?? [];

  return list.map((w) => {
    const id = w.id ?? w.ward_id;
    return { id, name: w.name ?? w.ward_name ?? `Ward ${id}` };
  });
}

/**
 * Fetch the monthly report rows stored in the database.
 * Returns one row per ward for the given year and month.
 */
export async function getMonthlyReports({ year, month, token }) {
  const res = await apiRequest(
    `${MONTHLY_REPORT_PATH}?year=${year}&month=${month}`,
    { token }
  );
  // Accept a plain array, { data: [...] }, or a single object
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  return res ? [res] : [];
}

/**
 * Ask the backend to calculate and save the report for a month.
 */
export function generateMonthlyReport({ year, month, token }) {
  return apiRequest(GENERATE_REPORT_PATH, {
    method: 'POST',
    body: { year, month },
    token,
  });
}

/**
 * Combine the rows for the selected wards into one set of totals.
 * Counts are added together. Rates and census are averaged.
 * Returns the same fields as a single ward row.
 */
export function summarizeReports(rows) {
  // Add up one numeric field across all rows
  const sum = (key) =>
    rows.reduce((total, r) => total + (Number(r[key]) || 0), 0);

  // Average one numeric field across all rows
  const avg = (key) => (rows.length ? sum(key) / rows.length : null);

  return {
    admissions: sum('admissions'),
    discharges: sum('discharges'),
    deaths: sum('deaths'),
    transfers_in: sum('transfers_in'),
    transfers_out: sum('transfers_out'),
    total_patient_days: sum('total_patient_days'),
    average_daily_census: round(avg('average_daily_census')),
    average_occupancy_rate: round(avg('average_occupancy_rate')),
  };

   

  /**
   * Fetch the reconciliation result for one ward and month.
   * Returns the response with is_reconciled, differences and validation_errors.
   */
  
}

export function getReconciliation({ year, month, wardId, token }) {
    const query =
      `?facility_id=${DEFAULT_FACILITY_ID}` +
      `&ward_id=${wardId}&year=${year}&month=${month}`;
    return apiRequest(`${RECONCILIATION_PATH}${query}`, { token });
  }

  /**
   * Count the days listed as missing in validation_errors.
   * Looks for the line "Bed Utilization records are missing for: 2026-12-02, ..."
   * and counts the dates in it.
   */
  export function countMissingDays(validationErrors = []) {
    const line = validationErrors.find((e) => e.includes('missing for'));
    if (!line) return 0;
    return (line.match(/\d{4}-\d{2}-\d{2}/g) || []).length;
  }