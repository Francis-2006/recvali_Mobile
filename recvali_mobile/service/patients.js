// service/patients.js
// API calls for the patients page

import { apiRequest } from "./api";

// Both the list (GET) and the add (POST) use this same path
const PATIENTS_PATH = "/api/v1/inpatient-statements/patients";
/**
 * Fetch every page of patients and combine them into one list.
 * Keeps requesting the next page until the server says there are no more.
 */
// How many patients to request per page. Matches the backend default of 50
const PAGE_SIZE = 3;

// Safety limit so a bad response can never cause an endless loop
const MAX_PAGES = 100;

/**
 * Fetch one page of patients.
 * Returns the patients on that page and the total count if the server sends it.
 */
export async function getPatientsPage({ page, pageSize, token }) {
  const res = await apiRequest(
    `${PATIENTS_PATH}?page=${page}&page_size=${pageSize}`,
    { token },
  );

  // The list is either the whole response or an array inside it
  const items = Array.isArray(res)
    ? res
    : (Object.values(res ?? {}).find(Array.isArray) ?? []);

  // The total number of patients, if the server sends it as "total"
  const total = typeof res?.total === "number" ? res.total : null;

  return { items, total };
}

/**
 * Create a new patient.
 * patient: { hospital_number, patient_name, gender, date_of_birth, age, phone, address }
 */
export function createPatient({ patient, token }) {
  return apiRequest(PATIENTS_PATH, {
    method: "POST",
    body: patient,
    token,
  });
}

export function updatePatient({ patientId, patient, token }) {
  const numericPatientId = Number(patientId);
  if (!Number.isInteger(numericPatientId) || numericPatientId <= 0) {
    throw new Error("Patient ID must be a valid integer.");
  }

  // The API update schema does not allow hospital_number.
  // It is read-only after the patient record is created.
  const allowedFields = [
    "patient_name",
    "gender",
    "date_of_birth",
    "age",
    "phone",
    "address",
  ];

  const updateBody = Object.fromEntries(
    allowedFields
      .filter((field) => Object.prototype.hasOwnProperty.call(patient, field))
      .map((field) => [field, patient[field]]),
  );

  console.log("Update body:", JSON.stringify(updateBody));
  console.log(
    "Editing patient id:",
    patientId,
    "URL path:",
    `${PATIENTS_PATH}/${numericPatientId}`,
  );

  return apiRequest(`${PATIENTS_PATH}/${numericPatientId}`, {
    method: "PATCH",
    body: updateBody,
    token,
  });
}
