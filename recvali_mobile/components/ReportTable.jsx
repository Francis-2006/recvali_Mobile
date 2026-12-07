// components/ReportTable.jsx
// A scrollable table of report rows, with an optional totals row at the bottom.

import { View, Text, ScrollView, StyleSheet } from 'react-native';

// Columns in display order. "width" controls how much room each one gets
const COLUMNS = [
  { key: 'period', label: 'Period', width: 110 },
  { key: 'ward', label: 'Ward', width: 130 },
  { key: 'admissions', label: 'Adm.', width: 64 },
  { key: 'discharges', label: 'Dis.', width: 64 },
  { key: 'deaths', label: 'Deaths', width: 68 },
  { key: 'transfers_in', label: 'Trf in', width: 66 },
  { key: 'transfers_out', label: 'Trf out', width: 70 },
  { key: 'total_patient_days', label: 'Patient days', width: 100 },
  { key: 'average_daily_census', label: 'Avg census', width: 96 },
  { key: 'average_occupancy_rate', label: 'Occupancy', width: 96 },
];

/**
 * Show a value in a cell. Missing values show a dash, and rates get a % sign.
 */
function formatCell(value, key) {
  if (value === null || value === undefined || value === '') return '—';
  if (key === 'average_occupancy_rate') return `${value}%`;
  return String(value);
}

/**
 * ReportTable
 * Props:
 *  - rows:   array of row objects, each with a period and ward plus the metric keys
 *  - totals: optional row object shown in bold at the bottom
 */
export default function ReportTable({ rows, totals }) {
  return (
    <View style={styles.card}>
      {/* Scrolls sideways so every column fits on a phone */}
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          {/* Header row */}
          <View style={[styles.row, styles.header]}>
            {COLUMNS.map((col) => (
              <Text key={col.key} style={[styles.headText, { width: col.width }]}>
                {col.label}
              </Text>
            ))}
          </View>

          {/* One row per ward and period. Alternate rows get a light background */}
          {rows.map((row, index) => (
            <View
              key={`${row.period}-${row.ward}-${index}`}
              style={[styles.row, index % 2 === 1 && styles.rowAlt]}
            >
              {COLUMNS.map((col) => (
                <Text
                  key={col.key}
                  style={[styles.cell, { width: col.width }]}
                  numberOfLines={1}
                >
                  {formatCell(row[col.key], col.key)}
                </Text>
              ))}
            </View>
          ))}

          {/* Totals row, shown only when provided */}
          {totals && (
            <View style={[styles.row, styles.totalRow]}>
              {COLUMNS.map((col) => (
                <Text
                  key={col.key}
                  style={[styles.totalText, { width: col.width }]}
                  numberOfLines={1}
                >
                  {formatCell(totals[col.key], col.key)}
                </Text>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // White card around the table
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 14,
  },

  // Rows share the same layout
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  rowAlt: { backgroundColor: '#f9fafb' },

  // Header row
  header: { backgroundColor: '#f8fafc', borderBottomColor: '#e5e7eb' },
  headText: { fontSize: 11, fontWeight: '600', color: '#6b7280', paddingRight: 8 },

  // Data cells
  cell: { fontSize: 13, color: '#111827', paddingRight: 8 },

  // Totals row
  totalRow: { backgroundColor: '#0f172a', borderBottomWidth: 0 },
  totalText: { fontSize: 13, fontWeight: '700', color: '#ffffff', paddingRight: 8 },
});