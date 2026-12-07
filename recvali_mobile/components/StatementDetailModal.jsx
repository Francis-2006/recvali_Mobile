// components/StatementDetailModal.jsx
// Popup that shows one inpatient statement.
// - View mode: read-only details, with an edit (pencil) button at the top
// - Edit mode: the form is filled with the current values and saved with PATCH
// - Discharge section at the bottom: outcome, discharge date, and death date
//   (only shown when the outcome is "Died")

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
import { useAuth } from '../context/AuthContext';
import { getStatement, updateStatement } from '../service/inpatient';
import SelectField from './SelectField';
import DateField from './DateField';
import FormField from './FormField';

// Dropdown choices
const ADMISSION_TYPES = [
  { value: 'New Admission', label: 'New Admission' },
  { value: 'Transfer In', label: 'Transfer In' },
];

const BILLING_TYPES = [
  { value: 'Individual Payment', label: 'Individual Payment' },
  { value: 'Insured', label: 'Insured' },
];

const OUTCOME_OPTIONS = [
  { value: 'Discharged', label: 'Discharged' },
  { value: 'Died', label: 'Died' },
  { value: 'Transferred Out', label: 'Transferred Out' },
];

// The discharge type is set automatically from the outcome
const DISCHARGE_TYPE_BY_OUTCOME = {
  Discharged: 'Live Discharge',
  Died: 'Death',
  'Transferred Out': 'Transfer Out',
};

// Rows shown in view mode: [field name, label]
const DETAIL_ROWS = [
  ['patient_id', 'Patient ID'],
  ['ward_id', 'Ward ID'],
  ['admission_date', 'Admission date'],
  ['admission_type', 'Admission type'],
  ['transferred_from', 'Transferred from'],
  ['condition', 'Condition'],
  ['billing_type', 'Billing type'],
  ['outcome', 'Outcome'],
  ['discharge_date', 'Discharge date'],
  ['discharge_type', 'Discharge type'],
  ['death_date', 'Death date'],
  ['remarks', 'Remarks'],
];

/**
 * Text shown for a value. Dates are cut to YYYY-MM-DD and empty values show a dash.
 */
function displayValue(key, value) {
  if (value === null || value === undefined || value === '') return '—';
  if (key.includes('date')) return String(value).slice(0, 10);
  return String(value);
}

/**
 * Form values for the edit section, taken from a statement.
 */
function toEditForm(s) {
  return {
    admission_date: String(s.admission_date ?? '').slice(0, 10),
    admission_type: s.admission_type ?? 'New Admission',
    transferred_from: s.transferred_from ?? '',
    condition: s.condition ?? '',
    billing_type: s.billing_type ?? 'Individual Payment',
    remarks: s.remarks ?? '',
  };
}

/**
 * Form values for the discharge section.
 * A statement that is still open starts with "Discharged" selected.
 */
function toDischargeForm(s) {
  return {
    discharge_date: String(s.discharge_date ?? '').slice(0, 10),
    outcome: s.outcome && s.outcome !== 'Still Admitted' ? s.outcome : 'Discharged',
    death_date: String(s.death_date ?? '').slice(0, 10),
    remarks: s.remarks ?? '',
  };
}

/**
 * Read-only list of the statement's details.
 */
function DetailRows({ statement }) {
  return (
    <View>
      {DETAIL_ROWS.map(([key, label]) => (
        <View key={key} style={styles.row}>
          <Text style={styles.rowLabel}>{label}</Text>
          <Text style={styles.rowValue}>{displayValue(key, statement[key])}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Edit form, filled with the current values.
 * "Transferred from" is required only for Transfer In.
 */
function EditForm({ form, onChange, onSave, onCancel, saving }) {
  return (
    <View>
      <DateField
        label="Admission date *"
        value={form.admission_date}
        onChange={onChange('admission_date')}
      />
      <SelectField
        label="Admission type *"
        options={ADMISSION_TYPES}
        value={form.admission_type}
        onChange={onChange('admission_type')}
      />
      {form.admission_type === 'Transfer In' && (
        <FormField
          label="Transferred from *"
          value={form.transferred_from}
          onChangeText={onChange('transferred_from')}
        />
      )}
      <FormField
        label="Condition"
        value={form.condition}
        onChangeText={onChange('condition')}
      />
      <SelectField
        label="Billing type *"
        options={BILLING_TYPES}
        value={form.billing_type}
        onChange={onChange('billing_type')}
      />
      <FormField
        label="Remarks"
        value={form.remarks}
        onChangeText={onChange('remarks')}
        multiline
      />

      {/* Cancel returns to view mode without saving */}
      <View style={styles.buttonRow}>
        <TouchableOpacity style={styles.secondaryButton} onPress={onCancel}>
          <Text style={styles.secondaryText}>Cancel</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.primaryButton, saving && styles.disabled]}
          onPress={onSave}
          disabled={saving}
        >
          <Text style={styles.primaryText}>Save changes</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/**
 * Discharge form at the bottom of the popup.
 * The death date input is shown only when the outcome is "Died".
 */
function DischargeForm({ form, onChange, onSave, saving }) {
  const isDied = form.outcome === 'Died';

  return (
    <View>
      <DateField
        label="Discharge date *"
        value={form.discharge_date}
        onChange={onChange('discharge_date')}
      />
      <SelectField
        label="Outcome *"
        options={OUTCOME_OPTIONS}
        value={form.outcome}
        onChange={onChange('outcome')}
      />

      {/* Appears only after "Died" is chosen */}
      {isDied && (
        <DateField
          label="Death date *"
          value={form.death_date}
          onChange={onChange('death_date')}
        />
      )}

      {/* Discharge type follows the outcome, so it is shown but not chosen */}
      <Text style={styles.label}>Discharge type</Text>
      <Text style={styles.readonly}>{DISCHARGE_TYPE_BY_OUTCOME[form.outcome]}</Text>

      <FormField
        label="Remarks"
        value={form.remarks}
        onChangeText={onChange('remarks')}
        multiline
      />

      <TouchableOpacity
        style={[styles.primaryButton, styles.fullWidth, saving && styles.disabled]}
        onPress={onSave}
        disabled={saving}
      >
        <Text style={styles.primaryText}>Save discharge</Text>
      </TouchableOpacity>
    </View>
  );
}

/**
 * StatementDetailModal
 * Props:
 *  - visible:     true to show the popup
 *  - statementId: the statement to show, or null
 *  - onClose:     called when the popup is closed
 *  - onChanged:   called after a successful save, so the page can reload
 */
export default function StatementDetailModal({ visible, statementId, onClose, onChanged }) {
  const { token } = useAuth();

  // Details loaded from the server
  const [statement, setStatement] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Whether the edit form is open
  const [editing, setEditing] = useState(false);

  // Form values for the edit and discharge sections
  const [editForm, setEditForm] = useState(toEditForm({}));
  const [dischargeForm, setDischargeForm] = useState(toDischargeForm({}));

  // Saving state and the error shown to the user
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Load the latest details each time the popup opens for a statement
  useEffect(() => {
    if (!visible || statementId === null) return;

    setEditing(false);
    setSaveError('');
    setLoadError('');
    setLoading(true);

    getStatement({ id: statementId, token })
      .then((data) => {
        setStatement(data);
        setEditForm(toEditForm(data));
        setDischargeForm(toDischargeForm(data));
      })
      .catch((err) => setLoadError(err.message))
      .finally(() => setLoading(false));
  }, [visible, statementId, token]);

  // Send only the given fields, then refresh this popup and the page
  const save = async (payload) => {
    setSaving(true);
    setSaveError('');
    try {
      await updateStatement({ id: statementId, payload, token });

      // Update the screen from what was saved, without another request
      const merged = { ...statement, ...payload };
      setStatement(merged);
      setEditForm(toEditForm(merged));
      setDischargeForm(toDischargeForm(merged));
      setEditing(false);
      onChanged?.();
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Validate and save the edit form. Sends only the editable fields
  const saveEdit = () => {
    const f = editForm;
    const isTransfer = f.admission_type === 'Transfer In';

    if (!f.admission_date) {
      setSaveError('Admission date is required.');
      return;
    }
    if (isTransfer && !f.transferred_from.trim()) {
      setSaveError('Transferred from is required for Transfer In.');
      return;
    }

    save({
      admission_date: f.admission_date,
      admission_type: f.admission_type,
      transferred_from: isTransfer ? f.transferred_from.trim() : '',
      condition: f.condition.trim(),
      billing_type: f.billing_type,
      remarks: f.remarks.trim(),
    });
  };

  // Validate and save the discharge form
  const saveDischarge = () => {
    const f = dischargeForm;

    if (!f.discharge_date) {
      setSaveError('Discharge date is required.');
      return;
    }
    if (f.outcome === 'Died' && !f.death_date) {
      setSaveError('Death date is required when the outcome is Died.');
      return;
    }

    const payload = {
      discharge_date: f.discharge_date,
      outcome: f.outcome,
      discharge_type: DISCHARGE_TYPE_BY_OUTCOME[f.outcome],
      remarks: f.remarks.trim(),
    };

    // The death date is only sent for deaths
    if (f.outcome === 'Died') payload.death_date = f.death_date;

    save(payload);
  };

  // Each form's change handler, curried by field name
  const changeEdit = (key) => (value) => setEditForm((prev) => ({ ...prev, [key]: value }));
  const changeDischarge = (key) => (value) => setDischargeForm((prev) => ({ ...prev, [key]: value }));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          {/* Header: title, edit button (view mode only), and close button */}
          <View style={styles.header}>
            <Text style={styles.title}>Statement #{statementId ?? ''}</Text>
            <View style={styles.headerActions}>
              {statement && !editing && (
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={() => setEditing(true)}
                  hitSlop={8}
                >
                  <Ionicons name="create-outline" size={20} color="#0f172a" />
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onClose} hitSlop={8}>
                <Ionicons name="close" size={22} color="#6b7280" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Error from validation or the server, shown for either form */}
          {saveError ? <Text style={styles.error}>{saveError}</Text> : null}

          <ScrollView keyboardShouldPersistTaps="handled">
            {loading ? (
              <ActivityIndicator size="large" color="#163d33" style={{ marginTop: 30 }} />
            ) : loadError ? (
              <Text style={styles.error}>{loadError}</Text>
            ) : statement ? (
              <>
                {/* Details, or the edit form when editing */}
                {editing ? (
                  <EditForm
                    form={editForm}
                    onChange={changeEdit}
                    onSave={saveEdit}
                    onCancel={() => {
                      setEditForm(toEditForm(statement));
                      setEditing(false);
                      setSaveError('');
                    }}
                    saving={saving}
                  />
                ) : (
                  <DetailRows statement={statement} />
                )}

                {/* Discharge form at the bottom of the popup */}
                <View style={styles.divider} />
                <Text style={styles.sectionTitle}>Discharge</Text>
                <DischargeForm
                  form={dischargeForm}
                  onChange={changeDischarge}
                  onSave={saveDischarge}
                  saving={saving}
                />
              </>
            ) : null}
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

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: { fontSize: 18, fontWeight: '700', color: '#111827' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Read-only rows
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  rowLabel: { fontSize: 13, color: '#6b7280', flex: 1 },
  rowValue: { fontSize: 14, color: '#111827', fontWeight: '500', flex: 1, textAlign: 'right' },

  // Section divider and heading
  divider: { height: 1, backgroundColor: '#e5e7eb', marginVertical: 18 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#111827', marginBottom: 4 },

  // Discharge type display
  label: { fontSize: 12, color: '#6b7280', marginTop: 12, marginBottom: 6 },
  readonly: { fontSize: 15, color: '#111827', paddingVertical: 8 },

  // Messages
  error: { color: '#b91c1c', fontSize: 13, marginBottom: 10 },

  // Buttons
  buttonRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  primaryButton: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },
  secondaryButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryText: { color: '#374151', fontWeight: '600', fontSize: 15 },
  fullWidth: { marginTop: 18, flex: 0 },
  disabled: { opacity: 0.7 },
});