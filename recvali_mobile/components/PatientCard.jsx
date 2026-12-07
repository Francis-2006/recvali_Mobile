// components/PatientCard.jsx
// One patient shown as a row in the list, with an edit button on the right

import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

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
 * PatientCard
 * Props:
 *  - patient: one patient object from the API
 *  - onEdit:  function called with the patient when the edit button is tapped
 */
export default function PatientCard({ patient, onEdit }) {
  return (
    <View style={styles.card}>
      {/* Initials avatar */}
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{getInitials(patient.patient_name)}</Text>
      </View>

      {/* Name, hospital number and details */}
      <View style={styles.info}>
        <Text style={styles.name}>{patient.patient_name ?? 'Unnamed patient'}</Text>
        <Text style={styles.meta}>
          {patient.hospital_number ?? '—'} · {patient.gender ?? '—'} · {patient.age ?? '—'} yrs
        </Text>
        {patient.phone ? <Text style={styles.meta}>{patient.phone}</Text> : null}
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
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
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
  info: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600', color: '#111827' },
  meta: { fontSize: 12, color: '#6b7280', marginTop: 2 },

  // Round edit button on the right of the card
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