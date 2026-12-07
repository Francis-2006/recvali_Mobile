// service/wards.js
// API call for the wards page

import { apiRequest } from './api';

// Same endpoint used by the dashboard ward filter
const WARDS_PATH = '/api/v1/bed-utilization/wards';

/**
 * Fetch all wards from the database.
 * Returns the raw ward objects so the page can read every field.
 */
export async function getWardsList(token) {
  const res = await apiRequest(WARDS_PATH, { token });

  // A plain array is the list itself
  if (Array.isArray(res)) return res;

  // Otherwise use the first array found inside the response object
  if (res && typeof res === 'object') {
    const found = Object.values(res).find(Array.isArray);
    if (found) return found;
  }
  return [];
}