// service/reconciliation.js
// Reconciliation calls: daily (one day) and monthly (one month).
// Both return the same response shape, so one normalizer serves both pages.

import { apiRequest } from './api';

// Endpoints. The monthly path is an assumption: confirm it in Swagger
const DAILY_PATH = '/api/v1/reconciliation/bed-utilization-inpatient-statement';
const MONTHLY_PATH = '/api/v1/reconciliation/monthly/bed-utilization-inpatient-statement';

/**
 * Reconcile one ward for one day.
 * date is "YYYY-MM-DD".
 */
export function getDailyReconciliation({ wardId, date, token }) {
  const query =
    `?ward_id=${encodeURIComponent(wardId)}` +
    `&record_date=${encodeURIComponent(date)}`;
  return apiRequest(`${DAILY_PATH}${query}`, { token });
}

/**
 * Reconcile one ward for one month.
 * month is 1-12, year is a four-digit number.
 */
export function getMonthlyReconciliation({ wardId, year, month, token }) {
  const query =
    `?ward_id=${encodeURIComponent(wardId)}` +
    `&year=${encodeURIComponent(year)}` +
    `&month=${encodeURIComponent(month)}`;
  return apiRequest(`${MONTHLY_PATH}${query}`, { token });
}

/**
 * Split validation messages into missing dates and other issues.
 * A message such as "Bed Utilization records are missing for: 2026-12-02, ..."
 * is a list of dates. Every other message is an issue.
 */
export function splitValidationErrors(errors = []) {
  let missingDates = [];
  const issues = [];

  for (const line of errors) {
    if (/missing for/i.test(line)) {
      // Pull out every YYYY-MM-DD date in the line
      missingDates = missingDates.concat(line.match(/\d{4}-\d{2}-\d{2}/g) ?? []);
    } else {
      issues.push(line);
    }
  }
  return { missingDates, issues };
}

/**
 * Convert any reconciliation response into one shape for the pages.
 * Handles three comparison formats:
 *  1. comparison: [{ field, bed_utilization, statements }]
 *  2. comparison: { field: { bed_utilization, statements } }
 *  3. bed_utilization: { ... } and inpatient_statement: { ... }
 */
export function normalizeReconciliation(res) {
  let rows = [];

  if (Array.isArray(res?.comparison)) {
    rows = res.comparison.map((row) => ({
      field: String(row.field ?? ''),
      bedUtilization: row.bed_utilization ?? row.bedUtilization ?? null,
      statements: row.statements ?? row.inpatient_statement ?? null,
    }));
  } else if (res?.comparison && typeof res.comparison === 'object') {
    rows = Object.entries(res.comparison).map(([field, values]) => ({
      field,
      bedUtilization: values?.bed_utilization ?? null,
      statements: values?.statements ?? values?.inpatient_statement ?? null,
    }));
  } else if (res?.bed_utilization || res?.inpatient_statement) {
    const bed = res.bed_utilization ?? {};
    const stmt = res.inpatient_statement ?? {};
    const fields = [...new Set([...Object.keys(bed), ...Object.keys(stmt)])];

    rows = fields.map((field) => ({
      field,
      bedUtilization: bed[field] ?? null,
      statements: stmt[field] ?? null,
    }));
  }

  // Separate the missing dates from the other validation messages
  const { missingDates, issues } = splitValidationErrors(res?.validation_errors ?? []);

  return {
    isReconciled: Boolean(res?.is_reconciled),
    message: res?.message ?? '',
    expectedClosingCensus: res?.expected_closing_census ?? null,
    rows,
    missingDates,
    issues,
  };
}