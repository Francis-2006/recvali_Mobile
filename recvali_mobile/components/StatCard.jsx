import { View, Text, StyleSheet } from 'react-native';

/**
 * StatCard
 * A small white card showing one number with a label.
 * Props:
 *  - label: the title shown above the number (e.g. "Admissions")
 *  - value: the number to display
 *  - suffix: optional text after the number (e.g. "%")
 *  - note: optional small text under the number
 */
export default function StatCard({ label, value, suffix = '', note }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>
        {value ?? '—'}
        {suffix}
      </Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    width: '48%',          // two cards per row
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  label: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 6,
  },
  value: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
  },
  note: {
    fontSize: 11,
    color: '#9ca3af',
    marginTop: 4,
  },
});