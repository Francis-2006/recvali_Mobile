// components/ComparisonTable.jsx
// Shows the bed utilization and statements comparison, grouped into sections.
// Rows whose two values differ are highlighted in red.

import { View, Text, StyleSheet } from 'react-native';

// The sections rows are grouped into. Field keys are lowercase with underscores
const GROUPS = [
  {
    title: 'Movements',
    fields: ['admissions', 'transfers_in', 'discharges', 'deaths', 'transfers_out'],
  },
  {
    title: 'Census',
    fields: ['opening_census', 'closing_census'],
  },
];

/**
 * Turn "Transfers in" or "transfers_in" into the same key: "transfers_in".
 */
const keyOf = (field) => String(field).toLowerCase().trim().replace(/\s+/g, '_');

/**
 * Turn a field name into a readable label: "transfers_in" -> "Transfers in".
 */
const labelOf = (field) => {
  const text = String(field).replace(/_/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/**
 * True when the two values are the same number.
 * Two empty values count as a match.
 */
function valuesMatch(a, b) {
  const aEmpty = a === null || a === undefined;
  const bEmpty = b === null || b === undefined;
  if (aEmpty || bEmpty) return aEmpty && bEmpty;
  return Number(a) === Number(b);
}

/**
 * Place each row in its group. Rows that match no group go into "Other".
 * Groups with no rows are removed.
 */
function groupRows(rows) {
  const placed = new Set();

  const groups = GROUPS.map((group) => {
    const items = rows.filter((row) => group.fields.includes(keyOf(row.field)));
    items.forEach((row) => placed.add(row));
    return { title: group.title, items };
  });

  const other = rows.filter((row) => !placed.has(row));
  if (other.length > 0) groups.push({ title: 'Other', items: other });

  return groups.filter((group) => group.items.length > 0);
}

/**
 * ComparisonTable
 * Props:
 *  - rows: array of { field, bedUtilization, statements }
 */
export default function ComparisonTable({ rows }) {
  const groups = groupRows(rows);

  return (
    <View style={styles.card}>
      {/* Column headings */}
      <View style={styles.headerRow}>
        <Text style={[styles.headerText, styles.colField]}>Field</Text>
        <Text style={[styles.headerText, styles.colValue]}>Bed utilization</Text>
        <Text style={[styles.headerText, styles.colValue]}>Statements</Text>
      </View>

      {/* One block per group */}
      {groups.map((group) => (
        <View key={group.title}>
          <Text style={styles.groupTitle}>{group.title.toUpperCase()}</Text>

          {group.items.map((row) => {
            const matched = valuesMatch(row.bedUtilization, row.statements);
            return (
              <View
                key={row.field}
                style={[styles.row, !matched && styles.rowMismatch]}
              >
                <Text style={[styles.cell, styles.colField]}>{labelOf(row.field)}</Text>
                <Text style={[styles.cell, styles.colValue]}>
                  {row.bedUtilization ?? '—'}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    styles.colValue,
                    !matched && styles.mismatchText,
                  ]}
                >
                  {row.statements ?? '—'}
                </Text>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // White card holding the whole table
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 14,
  },

  // Column headings
  headerRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerText: { fontSize: 11, fontWeight: '600', color: '#6b7280' },

  // Group title row
  groupTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9ca3af',
    letterSpacing: 0.5,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 4,
  },

  // Data rows
  row: {
    flexDirection: 'row',
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  rowMismatch: { backgroundColor: '#fef2f2' }, // rows whose values differ
  cell: { fontSize: 13, color: '#111827' },
  mismatchText: { color: '#b91c1c', fontWeight: '700' },

  // Column widths: the field name gets twice the room of each value column
  colField: { flex: 2 },
  colValue: { flex: 1, textAlign: 'right' },
});