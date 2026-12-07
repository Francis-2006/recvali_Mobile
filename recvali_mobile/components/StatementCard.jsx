// components/StatementCard.jsx
// One inpatient statement shown as a card. Tapping it opens the details.

import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// console.log('Statement item:', JSON.stringify(statement));

// Badge colours for each outcome value
const OUTCOME_STYLES = {
  'Still Admitted': { bg: '#dbeafe', text: '#1e40af' },
  Discharged: { bg: '#dcfce7', text: '#166534' },
  Died: { bg: '#fee2e2', text: '#991b1b' },
  'Transferred Out': { bg: '#fef3c7', text: '#92400e' },
};

// Used for any outcome not listed above
const DEFAULT_OUTCOME = { bg: '#f3f4f6', text: '#374151' };

/**
 * StatementCard
 * Props:
 *  - statement: one statement object from the API
 *  - onPress:   called with the statement when the card is tapped
 */
export default function StatementCard({ statement, onPress }) {
  const id = statement.inpatient_statement_id ?? statement.statement_id ?? statement.id;
  const outcome = statement.outcome ?? 'Unknown';
  const colours = OUTCOME_STYLES[outcome] ?? DEFAULT_OUTCOME;

  // Show the patient name if the API sends it, otherwise the patient id
  const patientLine = statement.patient_name ?? `Patient #${statement.patient_id ?? '—'}`;

  // Admission date as YYYY-MM-DD
  const admitted = String(statement.admission_date ?? '—').slice(0, 10);
    console.log('Statement item:', JSON.stringify(statement));
  return (
    <TouchableOpacity style={styles.card} onPress={() => onPress(statement)} activeOpacity={0.8}>
      {/* Top row: statement id and outcome badge */}
      <View style={styles.topRow}>
        <Text style={styles.id}>Statement #{id ?? '—'}</Text>
        <View style={[styles.badge, { backgroundColor: colours.bg }]}>
          <Text style={[styles.badgeText, { color: colours.text }]}>{outcome}</Text>
        </View>
      </View>

      <Text style={styles.patient}>{patientLine}</Text>
      <Text style={styles.meta}>
        Ward #{statement.ward_id ?? '—'} · Admitted {admitted}
      </Text>
      <Text style={styles.meta}>
        {statement.admission_type ?? '—'}
        {statement.condition ? ` · ${statement.condition}` : ''}
      </Text>

      {/* Hint that the card can be tapped */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>View details</Text>
        <Ionicons name="chevron-forward" size={16} color="#6b7280" />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  id: { fontSize: 12, color: '#9ca3af' },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  patient: { fontSize: 15, fontWeight: '600', color: '#111827' },
  meta: { fontSize: 12, color: '#6b7280', marginTop: 3 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 10,
  },
  footerText: { fontSize: 12, color: '#6b7280' },
});