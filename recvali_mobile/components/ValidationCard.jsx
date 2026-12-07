// components/ValidationCard.jsx
// Shows the days with missing records and any other validation problems.

import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * ValidationCard
 * Props:
 *  - missingDates: array of "YYYY-MM-DD" strings
 *  - issues:       array of other validation messages
 */
export default function ValidationCard({ missingDates = [], issues = [] }) {
  // Nothing to show when there are no problems
  if (missingDates.length === 0 && issues.length === 0) return null;

  return (
    <View>
      {/* Missing days: a warning box with one chip per date */}
      {missingDates.length > 0 && (
        <View style={styles.warnBox}>
          <View style={styles.titleRow}>
            <Ionicons name="calendar-outline" size={16} color="#92400e" />
            <Text style={styles.warnTitle}>
              {missingDates.length} day{missingDates.length === 1 ? '' : 's'} missing bed utilization records
            </Text>
          </View>

          {/* Show MM-DD on each chip, since the year and month are already shown */}
          <View style={styles.chips}>
            {missingDates.map((date) => (
              <View key={date} style={styles.chip}>
                <Text style={styles.chipText}>{date.slice(5)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Other problems: one box per message */}
      {issues.map((issue, index) => (
        <View key={index} style={styles.issueBox}>
          <Ionicons name="alert-circle-outline" size={16} color="#b91c1c" />
          <Text style={styles.issueText}>{issue}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Amber box for missing days
  warnBox: {
    backgroundColor: '#fef3c7',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  warnTitle: { fontSize: 13, fontWeight: '600', color: '#92400e', flex: 1 },

  // Date chips wrap onto new lines
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    backgroundColor: '#ffffff',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipText: { fontSize: 12, color: '#92400e' },

  // Red box for other issues
  issueBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#fef2f2',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  issueText: { fontSize: 13, color: '#b91c1c', flex: 1 },
});