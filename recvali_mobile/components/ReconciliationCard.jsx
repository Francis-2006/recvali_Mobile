// Shows whether a ward's monthly bed utilization matches its inpatient statement
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Friendly labels for the difference fields returned by the API
const FIELD_LABELS = {
  admissions: 'Admissions',
  transfers_in: 'Transfers in',
  discharges: 'Discharges',
  deaths: 'Deaths',
  transfers_out: 'Transfers out',
};

/**
 * ReconciliationCard
 * Props:
 *  - data:        the reconciliation response from the API
 *  - missingDays: number of days without bed utilization records
 */
export default function ReconciliationCard({ data, missingDays = 0 }) {
  const reconciled = data.is_reconciled;

  // Show every validation message except the missing-days line,
  // which is already shown as a count above
  const otherIssues = (data.validation_errors || []).filter(
    (e) => !e.includes('missing for')
  );

  return (
    <View style={styles.card}>
      {/* Status header: green tick if reconciled, amber warning if not */}
      <View style={styles.header}>
        <Ionicons
          name={reconciled ? 'checkmark-circle' : 'alert-circle'}
          size={26}
          color={reconciled ? '#15803d' : '#b45309'}
        />
        <View style={styles.headerText}>
          <Text style={styles.status}>
            {reconciled ? 'Reconciled' : 'Not reconciled'}
          </Text>
          {data.message ? <Text style={styles.message}>{data.message}</Text> : null}
        </View>
      </View>

      {/* Daily reminder: days with no bed utilization records */}
      {missingDays > 0 && (
        <View style={styles.missingBox}>
          <Ionicons name="calendar-outline" size={16} color="#b45309" />
          <Text style={styles.missingText}>
            {missingDays} day{missingDays === 1 ? '' : 's'} missing bed utilization records
          </Text>
        </View>
      )}

      {/* Monthly differences. Non-zero values are shown in red */}
      <Text style={styles.sectionLabel}>Differences</Text>
      {Object.entries(FIELD_LABELS).map(([key, label]) => {
        const diff = data.differences?.[key] ?? 0;
        return (
          <View key={key} style={styles.row}>
            <Text style={styles.rowLabel}>{label}</Text>
            <Text style={[styles.rowValue, diff !== 0 && styles.rowDiff]}>{diff}</Text>
          </View>
        );
      })}

      {/* Other validation problems from the API */}
      {otherIssues.length > 0 && (
        <>
          <Text style={styles.sectionLabel}>Issues</Text>
          {otherIssues.map((issue, index) => (
            <Text key={index} style={styles.issue}>
              • {issue}
            </Text>
          ))}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  headerText: { flex: 1 },
  status: { fontSize: 16, fontWeight: '700', color: '#111827' },
  message: { fontSize: 13, color: '#6b7280', marginTop: 2 },

  // Missing days banner
  missingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#fef3c7',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  missingText: { fontSize: 13, color: '#92400e', flex: 1 },

  // Differences list
  sectionLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#9ca3af',
    marginTop: 8,
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  rowLabel: { fontSize: 14, color: '#374151' },
  rowValue: { fontSize: 14, color: '#111827', fontWeight: '600' },
  rowDiff: { color: '#b91c1c' },

  // Issue text
  issue: { fontSize: 13, color: '#b91c1c', marginTop: 4 },
});