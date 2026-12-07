// components/WardCard.jsx
// One ward shown as a card: name, ID, default beds and facility

import { View, Text, StyleSheet } from 'react-native';

/**
 * WardCard
 * Props:
 *  - name:         ward name, e.g. "Emergency Ward"
 *  - id:           ward id, shown as "ID #5"
 *  - defaultBeds:  number of default beds in the ward
 *  - facilityId:   facility the ward belongs to, shown as "Facility #1"
 */
export default function WardCard({ name, id, defaultBeds, facilityId }) {
  return (
    <View style={styles.card}>
      {/* Top row: ward name on the left, ward id on the right */}
      <View style={styles.topRow}>
        <Text style={styles.name} numberOfLines={1}>
          {name ?? 'Unnamed ward'}
        </Text>
        <Text style={styles.id}>ID #{id ?? '—'}</Text>
      </View>

      {/* Big number for the default bed count */}
      <Text style={styles.beds}>{defaultBeds ?? 0}</Text>
      <Text style={styles.bedsLabel}>default beds</Text>

      {/* Facility the ward belongs to */}
      <Text style={styles.facility}>
        Facility #{facilityId ?? '—'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  // White rounded card, full width
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },

  // Name and ID side by side
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  name: { fontSize: 15, fontWeight: '600', color: '#111827', flex: 1, marginRight: 8 },
  id: { fontSize: 11, color: '#9ca3af' },

  // Bed count
  beds: { fontSize: 28, fontWeight: '700', color: '#111827' },
  bedsLabel: { fontSize: 12, color: '#6b7280', marginBottom: 10 },

  // Facility line at the bottom
  facility: { fontSize: 12, color: '#6b7280' },
});