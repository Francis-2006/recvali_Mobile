/**
 * Get the id of a patient, whichever name the API uses for it.
 */
export function getPatientId(patient) {
  const id = patient?.patient_id ?? patient?.id;
  const numericId = Number(id);
  return Number.isInteger(numericId) && numericId > 0 ? numericId : null;
}

/**
 * Turn a patient's creation time into a number so it can be sorted.
 * Uses created_at if the API sends it. Otherwise uses the id,
 * where a higher id means the patient was added later.
 */
function creationValue(patient) {
  if (patient.created_at) return new Date(patient.created_at).getTime();
  return Number(getPatientId(patient)) || 0;
}

/**
 * Apply the search, gender filter and sort to the patients on this page.
 * Returns a new array. The original list is not changed.
 */
export function applyPatientFilters(patients, { query, gender, sortBy }) {
  let result = patients;

  // 1. Search by name, hospital number or phone
  if (query) {
    result = result.filter((p) =>
      [p.patient_name, p.hospital_number, p.phone].some((value) =>
        String(value ?? '').toLowerCase().includes(query)
      )
    );
  }

  // 2. Gender filter. "all" keeps everyone
  if (gender !== 'all') {
    result = result.filter((p) => p.gender === gender);
  }

  // 3. Sort. Copy the array first so the state is not changed in place
  result = [...result];

  if (sortBy === 'name') {
    // Name A-Z
    result.sort((a, b) =>
      String(a.patient_name ?? '').localeCompare(String(b.patient_name ?? ''))
    );
  } else if (sortBy === 'oldest') {
    // Oldest first: smallest creation value at the top
    result.sort((a, b) => creationValue(a) - creationValue(b));
  } else {
    // Recently added (default): largest creation value at the top
    result.sort((a, b) => creationValue(b) - creationValue(a));
  }

  return result;
}
