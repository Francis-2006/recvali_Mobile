// components/AddPatientModal.jsx
// A popup form used for both adding and editing a patient.
// - Add mode: opens with empty fields (patient prop is null)
// - Edit mode: opens with the patient's details filled in (patient prop is set)
// It checks the required fields, works out the age from the date of birth,
// and passes the finished patient object to the parent through onSave.

import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Values for a blank form
const EMPTY_FORM = {
  hospital_number: '',
  patient_name: '',
  gender: 'Male',
  date_of_birth: '', // format: YYYY-MM-DD
  phone: '',
  address: '',
};

/**
 * Work out the age in whole years from a date of birth string (YYYY-MM-DD).
 * The age goes up on the patient's birthday, not on January 1st.
 */
function calculateAge(dateOfBirth) {
  const birth = new Date(dateOfBirth);
  if (Number.isNaN(birth.getTime())) return 0;

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();

  // Subtract one if this year's birthday has not happened yet
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age;
}

/**
 * Turn a stored date into the YYYY-MM-DD text the input needs.
 * Handles values like "2026-12-06" and "2026-12-06T00:00:00.000Z".
 */
function toDateInput(value) {
  return String(value ?? '').slice(0, 10);
}

/**
 * Check the required fields. Returns an error message, or '' if everything is valid.
 */
function validate(form) {
  if (!form.hospital_number.trim()) return 'Hospital number is required.';
  if (!form.patient_name.trim()) return 'Patient name is required.';

  // Date must look like 2026-12-06
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.date_of_birth)) {
    return 'Date of birth must be in the format YYYY-MM-DD.';
  }
  const dob = new Date(form.date_of_birth);
  if (Number.isNaN(dob.getTime())) return 'Date of birth is not a valid date.';
  if (dob > new Date()) return 'Date of birth cannot be in the future.';

  return '';
}

/**
 * AddPatientModal
 * Props:
 *  - visible:     true to show the popup
 *  - patient:     the patient to edit, or null to add a new one
 *  - onClose:     called when the user cancels
 *  - onSave:      called with the finished patient object
 *  - saving:      true while the request is running (disables the button)
 *  - serverError: error text returned by the API, if any
 */
export default function AddPatientModal({
  visible,
  patient,
  onClose,
  onSave,
  saving,
  serverError,
}) {
  const isEditing = Boolean(patient);

  const [form, setForm] = useState(EMPTY_FORM);
  const [localError, setLocalError] = useState(''); // errors found before sending

  // When the popup opens, fill the form: blank for a new patient,
  // or with the patient's current details when editing
  useEffect(() => {
    if (!visible) return;

    if (patient) {
      setForm({
        hospital_number: patient.hospital_number ?? '',
        patient_name: patient.patient_name ?? '',
        gender: patient.gender ?? 'Male',
        date_of_birth: toDateInput(patient.date_of_birth),
        phone: patient.phone ?? '',
        address: patient.address ?? '',
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setLocalError('');
  }, [visible, patient]);

  // Returns a change handler for one field, e.g. update('phone')('0244...')
  const update = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  // Check the form, build the payload and send it to the parent
  const handleSave = () => {
    const problem = validate(form);
    if (problem) {
      setLocalError(problem);
      return;
    }
    setLocalError('');

    // Build the object the API expects. Trim the text and recalculate the age
    onSave({
      hospital_number: form.hospital_number.trim(),
      patient_name: form.patient_name.trim(),
      gender: form.gender,
      date_of_birth: form.date_of_birth,
      age: calculateAge(form.date_of_birth),
      phone: form.phone.trim(),
      address: form.address.trim(),
    });
  };

  // Show the age under the date field as the user types
  const previewAge =
    /^\d{4}-\d{2}-\d{2}$/.test(form.date_of_birth) ? calculateAge(form.date_of_birth) : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose} // Android back button
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          {/* Header: title changes with the mode, plus a close button */}
          <View style={styles.header}>
            <Text style={styles.title}>{isEditing ? 'Edit patient' : 'New patient'}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color="#6b7280" />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled">
            {/* Required: hospital number */}
            <Field
              label="Hospital number *"
              value={form.hospital_number}
              onChangeText={update('hospital_number')}
              placeholder="e.g. HN-00123"
              autoCapitalize="characters"
            />

            {/* Required: full name */}
            <Field
              label="Patient name *"
              value={form.patient_name}
              onChangeText={update('patient_name')}
              placeholder="Full name"
            />

            {/* Gender choice */}
            <Text style={styles.label}>Gender *</Text>
            <View style={styles.genderRow}>
              {['Male', 'Female'].map((g) => {
                const active = form.gender === g;
                return (
                  <TouchableOpacity
                    key={g}
                    style={[styles.genderButton, active && styles.genderActive]}
                    onPress={() => update('gender')(g)}
                  >
                    <Text style={[styles.genderText, active && styles.genderTextActive]}>
                      {g}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Required: date of birth, with the calculated age shown below */}
            <Field
              label="Date of birth * (YYYY-MM-DD)"
              value={form.date_of_birth}
              onChangeText={update('date_of_birth')}
              placeholder="2026-12-06"
              keyboardType="numbers-and-punctuation"
            />
            {previewAge !== null && (
              <Text style={styles.hint}>Age: {previewAge} years</Text>
            )}

            {/* Optional fields */}
            <Field
              label="Phone"
              value={form.phone}
              onChangeText={update('phone')}
              placeholder="Phone number"
              keyboardType="phone-pad"
            />
            <Field
              label="Address"
              value={form.address}
              onChangeText={update('address')}
              placeholder="Address"
              multiline
            />

            {/* Error from validation or from the server */}
            {(localError || serverError) ? (
              <Text style={styles.error}>{localError || serverError}</Text>
            ) : null}

            {/* Save button. Text changes with the mode */}
            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.saveText}>
                  {isEditing ? 'Save changes' : 'Save patient'}
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * Field
 * One labelled text input. Defined outside the main component
 * so it is not recreated on every keystroke.
 */
function Field({ label, multiline, ...inputProps }) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.inputMultiline]}
        placeholderTextColor="#9aa3b2"
        multiline={multiline}
        {...inputProps}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Dark layer behind the bottom sheet
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },

  // White sheet that rises from the bottom
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#111827' },

  // Field labels and inputs
  label: { fontSize: 12, color: '#6b7280', marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: '#111827',
  },
  inputMultiline: { minHeight: 70, textAlignVertical: 'top' },
  hint: { fontSize: 12, color: '#0f766e', marginTop: 6 },

  // Gender toggle
  genderRow: { flexDirection: 'row', gap: 10 },
  genderButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  genderActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  genderText: { fontSize: 14, color: '#374151' },
  genderTextActive: { color: '#ffffff', fontWeight: '600' },

  // Error text
  error: { color: '#b91c1c', marginTop: 12, fontSize: 13 },

  // Save button
  saveButton: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 8,
  },
  saveDisabled: { opacity: 0.7 },
  saveText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },
});