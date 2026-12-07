// service/inpatient.js
// API calls for inpatient statements

import { apiRequest } from "./api";

// Collection path, with the trailing slash the backend route uses
const STATEMENTS_PATH = "/api/v1/inpatient-statements/";

// Single statement path, e.g. /v1/inpatient-statements/5
const statementPath = (id) => `/api/v1/inpatient-statements/${id}`;

/**
 * Build a query string from an object, leaving out empty values.
 * Example: { page: 1, ward_id: '' } becomes "?page=1"
 */
function buildQuery(params) {
  const parts = Object.entries(params)
    .filter(
      ([, value]) => value !== "" && value !== null && value !== undefined,
    )
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(value)}`,
    );
  return parts.length ? `?${parts.join("&")}` : "";
}

/**
 * Find the list inside a response: a plain array, or the first array
 * found inside an object such as { items: [...] }.
 */
function pickList(res) {
  if (Array.isArray(res)) return res;
  if (res && typeof res === "object") {
    const found = Object.values(res).find(Array.isArray);
    if (found) return found;
  }
  return [];
}

/**
 * Fetch one page of statements, with optional filters.
 * filters can contain: statement_id, search, patient_id, ward_id,
 * admission_date, created_date. Empty filters are not sent.
 * Returns { items, total }, where total is null if the server does not send it.
 */
export async function getStatementsPage({
  page,
  pageSize,
  filters = {},
  token,
}) {
  const query = buildQuery({ page, page_size: pageSize, ...filters });
  const res = await apiRequest(`${STATEMENTS_PATH}${query}`, { token });

  return {
    items: pickList(res),
    total: typeof res?.total === "number" ? res.total : null,
  };
}

/**
 * Fetch every statement, with no filters, across all pages.
 * Used for the summary cards (total, currently admitted, closed).
 */
/**
 * Load every statement across all pages, for the summary cards.
 * Stops when a page is short, empty, or contains only statements already loaded.
 */
export async function getAllStatements(token) {
  const PAGE_SIZE = 50;
  const MAX_PAGES = 200;

  let all = [];
  const seen = new Set();

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { items } = await getStatementsPage({
      page,
      pageSize: PAGE_SIZE,
      filters: {},
      token,
    });

    if (items.length === 0) break;

    let newCount = 0;
    for (const statement of items) {
      const id =
        statement.inpatient_statement_id ??
        statement.statement_id ??
        statement.id;
      const key =
        id !== null && id !== undefined
          ? `id:${String(id)}`
          : `record:${JSON.stringify(statement)}`;

      if (!seen.has(key)) {
        seen.add(key);
        all.push(statement);
        newCount += 1;
      }
    }

    if (newCount === 0) break;
    if (items.length < PAGE_SIZE) break;
  }

  return all;
}

/**
 * Create a new inpatient statement.
 * POST /v1/inpatient-statements/
 */
export function createStatement({ payload, token }) {
  return apiRequest(STATEMENTS_PATH, { method: "POST", body: payload, token });
}

/**
 * Get one statement's full details.
 * GET /v1/inpatient-statements/{statement_id}
 */
export function getStatement({ id, token }) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new Error("Statement ID must be a valid integer.");
  }
  return apiRequest(statementPath(numericId), { token });
}

/**
 * Update some fields of a statement.
 * PATCH /v1/inpatient-statements/{statement_id}
 */
export function updateStatement({ id, payload, token }) {
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw new Error("Statement ID must be a valid integer.");
  }
  return apiRequest(statementPath(numericId), {
    method: "PATCH",
    body: payload,
    token,
  });
}
