/**
 * Read a field from a ward object, trying each name in turn.
 * Lets the page work whether the API uses "id" or "ward_id", and so on.
 */
export function getWardField(ward, ...names) {
  for (const name of names) {
    if (ward[name] !== undefined && ward[name] !== null) return ward[name];
  }
  return undefined;
}

/**
 * A ward counts as active unless the API says it is not.
 * Works with is_active, active, or status fields.
 */
export function isWardActive(ward) {
  const flag = getWardField(ward, 'is_active', 'active');
  if (flag !== undefined) return flag === true || flag === 1 || flag === 'true';
  const status = getWardField(ward, 'status');
  if (status !== undefined) return String(status).toLowerCase() === 'active';
  return true; // no status field: treat the ward as active
}
