// components/PatientCard.jsx
// One patient shown as a row in the list.
// Shows the name, details, a validation status badge, and an edit button.

import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * Colours for known validation_status values.
 * Keys are lowercase. Any value not listed here uses the default style.
 * Add or rename entries here to match your backend's values.
 */
const STATUS_STYLES = {
  valid:    { label: 'Valid',    bg: '#dcfce7', text: '#166534' },
  verified: { label: 'Verified', bg: '#dcfce7', text: '#166534' },
  invalid:  { label: 'Invalid',  bg: '#fee2e2', text: '#991b1b' },
  pending:  { label: 'Pending',  bg: '#fef3c7', text: '#92400e' },
};

// Used when the status is missing or not in STATUS_STYLES
const DEFAULT_STATUS = { bg: '#f3f4f6', text: '#9b7305' };

/**
 * Take the first letters of the name for the avatar, e.g. "Ama Mensah" -> "AM"
 */
function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0];
  const second = parts.length > 1 ? parts[1][0] : '';
  return (first + second).toUpperCase();
}

/**
 * Work out the badge text and colours for a validation_status value.
 * Handles strings, booleans (true = valid, false = invalid), and missing values.
 */
function getStatusBadge(status) {
  // Booleans from the API: true means valid, false means invalid
  if (typeof status === 'boolean') {
    return status
      ? { label: 'Valid', ...STATUS_STYLES.valid }
      : { label: 'Invalid', ...STATUS_STYLES.invalid };
  }

  // Missing value: show a neutral "Not checked" badge
  if (status === null || status === undefined || status === '') {
    return { label: 'Not checked', ...DEFAULT_STATUS };
  }

  // Text values: look up the known style, otherwise show the raw text
  const key = String(status).toLowerCase();
  const known = STATUS_STYLES[key];
  if (known) return known;

  return {
    label: String(status).replace(/_/g, ' '), // e.g. "needs_review" -> "needs review"
    ...DEFAULT_STATUS,
  };
}

/**
 * PatientCard
 * Props:
 *  - patient: one patient object from the API
 *  - onEdit:  function called with the patient when the edit button is tapped
 */
export default function PatientCard({ patient, onEdit }) {
  // Badge text and colours for this patient's validation status
  const badge = getStatusBadge(patient.validation_status);

  return (
    <View style={styles.card}>
      {/* Initials avatar */}
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{getInitials(patient.patient_name)}</Text>
      </View>

      {/* Name, details, and validation badge */}
      <View style={styles.info}>
        <Text style={styles.name}>{patient.patient_name ?? 'Unnamed patient'}</Text>
        <Text style={styles.meta}>
          {patient.hospital_number ?? '—'} · {patient.gender ?? '—'} · {patient.age ?? '—'} yrs
        </Text>
        {patient.phone ? <Text style={styles.meta}>{patient.phone}</Text> : null}

        {/* Validation status badge */}
        <View style={[styles.badge, { backgroundColor: badge.bg }]}>
          <Text style={[styles.badgeText, { color: badge.text }]}>{badge.label}</Text>
        </View>
      </View>

      {/* Edit button. Opens the form filled with this patient's details */}
      <TouchableOpacity
        style={styles.editButton}
        onPress={() => onEdit?.(patient)}
        hitSlop={10}
      >
        <Ionicons name="create-outline" size={20} color="#0f172a" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  // White card row
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },

  // Round initials avatar
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e0e7ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { color: '#3730a3', fontWeight: '700', fontSize: 14 },

  // Text block takes the remaining width
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600', color: '#111827' },
  meta: { fontSize: 12, color: '#6b7280', marginTop: 2 },

  // Validation badge: small rounded label under the details
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginTop: 6,
  },
  badgeText: { fontSize: 11, fontWeight: '600' },

  // Round edit button on the right
  editButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
});