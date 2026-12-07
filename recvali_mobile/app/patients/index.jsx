// app/patients/index.jsx
// Patients page: paged list (5 per page), search, sort, gender filter,
// add and edit patients

import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import {
  getPatientsPage,
  createPatient,
  updatePatient,
} from '../../service/patients';
import NavBar from '../../components/NavBar';
import PatientCard from '../../components/PatientCard';
import AddPatientModal from '../../components/AddPatientModal';
import SelectField from '../../components/SelectField';

// Number of patients shown on each page
const PAGE_SIZE = 5;

// Sort choices. "value" is used in the code, "label" is shown to the user
const SORT_OPTIONS = [
  { value: 'recent', label: 'Recently added' },
  { value: 'name', label: 'Name (A-Z)' },
  { value: 'oldest', label: 'Oldest first' },
];

// Gender choices. "all" means no gender filter
const GENDER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'Male', label: 'Male' },
  { value: 'Female', label: 'Female' },
];

/**
 * Get the id of a patient, whichever name the API uses for it.
 */
function getPatientId(patient) {
  return patient.id ?? patient.patient_id;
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
function applyFilters(patients, { query, gender, sortBy }) {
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

export default function PatientsScreen() {
  const router = useRouter();
  const { token, isAuthenticated } = useAuth();

  // Data from the API: the patients on the current page
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Paging state
  const [page, setPage] = useState(1);       // current page number
  const [total, setTotal] = useState(null);  // total patients, if the server sends it

  // Filter and sort choices
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [gender, setGender] = useState('all');

  // Add and edit popup state.
  // editingPatient is null when adding, or the patient being edited
  const [showForm, setShowForm] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Load one page of patients from the API
  const loadPatients = useCallback(
    async (pageToLoad) => {
      setLoading(true);
      setError('');
      try {
        const { items, total: count } = await getPatientsPage({
          page: pageToLoad,
          pageSize: PAGE_SIZE,
          token,
        });
        setPatients(items);
        setTotal(count);
        setPage(pageToLoad);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  // Send signed-out users to login, otherwise load page 1
  useEffect(() => {
    if (!isAuthenticated) {
      router.replace('/auth/login');
      return;
    }
    loadPatients(1);
  }, [isAuthenticated, loadPatients, router]);

  // Open the popup empty, to add a new patient
  const openAddForm = () => {
    setEditingPatient(null);
    setSaveError('');
    setShowForm(true);
  };

  // Open the popup filled with one patient's details, to edit them
  const openEditForm = (patient) => {
    setEditingPatient(patient);
    setSaveError('');
    setShowForm(true);
  };

  // Close the popup and forget which patient was being edited
  const closeForm = () => {
    setShowForm(false);
    setEditingPatient(null);
  };

  // Save the form. Updates the patient if one is being edited, otherwise adds a new one
  const handleSave = async (payload) => {
    setSaving(true);
    setSaveError('');
    try {
      if (editingPatient) {
        // Send the changes to PATCH /patients/{patient_id}
        await updatePatient({
          patientId: getPatientId(editingPatient),
          patient: payload,
          token,
        });
      } else {
        // Send the new patient to POST /patients
        await createPatient({ patient: payload, token });
      }
      closeForm();
      await loadPatients(page); // reload the same page to show the saved changes
    } catch (err) {
      setSaveError(err.message); // keep the popup open so the user can fix the form
    } finally {
      setSaving(false);
    }
  };

  // The patients on this page, after search, gender filter and sort
  const visiblePatients = applyFilters(patients, {
    query: search.trim().toLowerCase(),
    gender,
    sortBy,
  });

  // Page count. Uses the server total if it was sent
  const totalPages = total !== null ? Math.max(1, Math.ceil(total / PAGE_SIZE)) : null;

  // Without a total, assume there is a next page when this page is full
  const hasNext = totalPages !== null ? page < totalPages : patients.length === PAGE_SIZE;

  return (
    <View style={styles.screen}>
      <NavBar title="Patients" />

      <View style={styles.content}>
        {/* Count of patients. Shows the server total when it is available */}
        <Text style={styles.count}>
          {visiblePatients.length} of {total ?? patients.length} patients
        </Text>

        {/* Search box */}
        <TextInput
          style={styles.search}
          placeholder="Name, hospital no. or phone"
          placeholderTextColor="#9aa3b2"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
        />

        {/* Opens the add popup */}
        <TouchableOpacity style={styles.newButton} onPress={openAddForm}>
          <Text style={styles.newButtonText}>+ New patient</Text>
        </TouchableOpacity>

        {/* Sort and gender dropdowns, side by side */}
        <View style={styles.filterRow}>
          <View style={styles.filterItem}>
            <SelectField
              label="Sort by"
              options={SORT_OPTIONS}
              value={sortBy}
              onChange={setSortBy}
            />
          </View>
          <View style={styles.filterItem}>
            <SelectField
              label="Gender"
              options={GENDER_OPTIONS}
              value={gender}
              onChange={setGender}
            />
          </View>
        </View>

        {/* Loading, error, empty, or the list */}
        {loading ? (
          <ActivityIndicator size="large" color="#163d33" style={{ marginTop: 40 }} />
        ) : error ? (
          <View style={styles.box}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={() => loadPatients(page)}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : visiblePatients.length === 0 ? (
          <View style={styles.box}>
            <Text style={styles.emptyText}>
              {patients.length === 0 ? 'No patients yet' : 'No patients match your filters'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={visiblePatients}
            keyExtractor={(item, index) =>
              String(getPatientId(item) ?? item.hospital_number ?? index)
            }
            renderItem={({ item }) => (
              <PatientCard patient={item} onEdit={openEditForm} />
            )}
            contentContainerStyle={{ paddingBottom: 8 }}
          />
        )}

        {/* Previous and Next controls */}
        {!loading && !error && (
          <View style={styles.pager}>
            <TouchableOpacity
              style={[styles.pagerButton, page <= 1 && styles.pagerDisabled]}
              disabled={page <= 1}
              onPress={() => loadPatients(page - 1)}
            >
              <Text style={styles.pagerText}>Previous</Text>
            </TouchableOpacity>

            <Text style={styles.pagerInfo}>
              {totalPages ? `Page ${page} of ${totalPages}` : `Page ${page}`}
            </Text>

            <TouchableOpacity
              style={[styles.pagerButton, !hasNext && styles.pagerDisabled]}
              disabled={!hasNext}
              onPress={() => loadPatients(page + 1)}
            >
              <Text style={styles.pagerText}>Next</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Add and edit popup. Filled in when editingPatient is set */}
      <AddPatientModal
        visible={showForm}
        patient={editingPatient}
        onClose={closeForm}
        onSave={handleSave}
        saving={saving}
        serverError={saveError}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f2f4f1' },
  content: { flex: 1, padding: 16 },

  // Count line above the search
  count: { fontSize: 12, color: '#6b7280', marginBottom: 10 },

  // Search input
  search: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#111827',
    marginBottom: 12,
  },

  // Dark "+ New patient" button
  newButton: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 16,
  },
  newButtonText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },

  // Sort and gender row: two equal columns with a gap between them
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  filterItem: { flex: 1 },

  // Previous / Next row
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  pagerButton: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  pagerDisabled: { opacity: 0.4 },
  pagerText: { color: '#ffffff', fontWeight: '600', fontSize: 13 },
  pagerInfo: { fontSize: 13, color: '#374151' },

  // Message boxes
  box: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
  },
  emptyText: { color: '#6b7280', fontSize: 15 },
  errorText: { color: '#b91c1c', marginBottom: 12 },
  retryButton: {
    backgroundColor: '#163d33',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: { color: '#ffffff', fontWeight: '600' },
});