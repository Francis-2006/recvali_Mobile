// components/StatementFormModal.jsx
// Popup form for creating a new inpatient statement.
// "Transferred from" is required only when the admission type is "Transfer In".

import { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import SelectField from './SelectField';
import DateField from './DateField';
import FormField from './FormField';

// Blank form values
const EMPTY_FORM = {
  patient_id: '',
  ward_id: '',                 // '' until a ward is chosen
  admission_date: '',
  admission_type: 'New Admission',
  condition: '',
  billing_type: 'Individual Payment',
  transferred_from: '',
  transferred_from_ward_id: 0, // 0 means no source ward
  remarks: '',
};

// Dropdown choices
const ADMISSION_TYPES = [
  { value: 'New Admission', label: 'New Admission' },
  { value: 'Transfer In', label: 'Transfer In' },
];

const BILLING_TYPES = [
  { value: 'Individual Payment', label: 'Individual Payment' },
  { value: 'Insured', label: 'Insured' },
];

/**
 * Check the required fields.
 * Returns an error message, or '' if the form is valid.
 */
function validate(form) {
  if (!/^\d+$/.test(String(form.patient_id).trim())) {
    return 'Patient ID must be a number.';
  }
  if (form.ward_id === '') return 'Please select a ward.';
  if (!form.admission_date) return 'Admission date is required.';
  if (form.admission_type === 'Transfer In' && !form.transferred_from.trim()) {
    return 'Transferred from is required for Transfer In.';
  }
  return '';
}

/**
 * StatementFormModal
 * Props:
 *  - visible:     true to show the popup
 *  - onClose:     called when the user cancels
 *  - onSave:      called with the finished payload
 *  - saving:      true while the request is running
 *  - serverError: error text from the API, if any
 *  - wards:       array of { id, name } for the dropdowns
 */
export default function StatementFormModal({
  visible,
  onClose,
  onSave,
  saving,
  serverError,
  wards,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [localError, setLocalError] = useState('');

  // Start with a blank form each time the popup opens
  useEffect(() => {
    if (visible) {
      setForm(EMPTY_FORM);
      setLocalError('');
    }
  }, [visible]);

  // Returns a change handler for one field
  const update = (key) => (value) => setForm((prev) => ({ ...prev, [key]: value }));

  // True when the patient is being transferred in
  const isTransfer = form.admission_type === 'Transfer In';

  // Dropdown options built from the wards list
  const wardOptions = [
    { value: '', label: 'Select ward' },
    ...wards.map((w) => ({ value: w.id, label: w.name })),
  ];
  const sourceWardOptions = [
    { value: 0, label: 'None' },
    ...wards.map((w) => ({ value: w.id, label: w.name })),
  ];

  // Check the form, build the payload and send it to the page
  const handleSave = () => {
    const problem = validate(form);
    if (problem) {
      setLocalError(problem);
      return;
    }
    setLocalError('');

    onSave({
      patient_id: Number(form.patient_id),
      ward_id: Number(form.ward_id),
      admission_date: form.admission_date,
      admission_type: form.admission_type,
      condition: form.condition.trim(),
      billing_type: form.billing_type,
      // Transfer fields are only filled in for Transfer In
      transferred_from: isTransfer ? form.transferred_from.trim() : '',
      transferred_from_ward_id: isTransfer ? Number(form.transferred_from_ward_id) : 0,
      outcome: 'Still Admitted', // every new statement starts as admitted
      remarks: form.remarks.trim(),
    });
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          {/* Header with title and close button */}
          <View style={styles.header}>
            <Text style={styles.title}>New inpatient statement</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color="#6b7280" />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled">
            {/* Patient id is typed as a number */}
            <FormField
              label="Patient ID *"
              value={String(form.patient_id)}
              onChangeText={update('patient_id')}
              keyboardType="number-pad"
              placeholder="e.g. 1"
            />

            {/* Ward dropdown */}
            <SelectField
              label="Ward *"
              options={wardOptions}
              value={form.ward_id}
              onChange={update('ward_id')}
            />

            {/* Calendar for the admission date */}
            <DateField
              label="Admission date *"
              value={form.admission_date}
              onChange={update('admission_date')}
            />

            <SelectField
              label="Admission type *"
              options={ADMISSION_TYPES}
              value={form.admission_type}
              onChange={update('admission_type')}
            />

            {/* Transfer fields only appear for Transfer In */}
            {isTransfer && (
              <>
                <FormField
                  label="Transferred from *"
                  value={form.transferred_from}
                  onChangeText={update('transferred_from')}
                  placeholder="Where the patient came from"
                />
                <SelectField
                  label="Transferred from ward"
                  options={sourceWardOptions}
                  value={form.transferred_from_ward_id}
                  onChange={update('transferred_from_ward_id')}
                />
              </>
            )}

            <FormField
              label="Condition"
              value={form.condition}
              onChangeText={update('condition')}
            />

            <SelectField
              label="Billing type *"
              options={BILLING_TYPES}
              value={form.billing_type}
              onChange={update('billing_type')}
            />

            <FormField
              label="Remarks"
              value={form.remarks}
              onChangeText={update('remarks')}
              multiline
            />

            {/* Validation or server error */}
            {localError || serverError ? (
              <Text style={styles.error}>{localError || serverError}</Text>
            ) : null}

            {/* Save button */}
            <TouchableOpacity
              style={[styles.saveButton, saving && styles.disabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.saveText}>Save statement</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '92%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#111827' },
  error: { color: '#b91c1c', marginTop: 12, fontSize: 13 },
  saveButton: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 8,
  },
  saveText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },
  disabled: { opacity: 0.7 },
});