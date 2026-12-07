// components/DateField.jsx
// A labelled field that opens a calendar and stores the chosen date as YYYY-MM-DD.

import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';

/**
 * Turn "2026-12-07" into a Date object.
 * The parts are passed separately so the timezone cannot shift the day.
 */
export function parseIsoDate(value) {
  const [year, month, day] = String(value ?? '').slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
}

/**
 * Turn a Date object into "2026-12-07".
 */
export function formatIsoDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * DateField
 * Props:
 *  - label:    text shown above the field
 *  - value:    "YYYY-MM-DD" string, or '' when empty
 *  - onChange: called with the new "YYYY-MM-DD" string, or '' when cleared
 *  - optional: when true, a clear button appears once a date is chosen
 */
export default function DateField({ label, value, onChange, optional = false }) {
  // Controls whether the calendar is open
  const [showPicker, setShowPicker] = useState(false);

  // Called by the calendar when the user picks a date or cancels
  const handleChange = (event, selected) => {
    setShowPicker(false);
    if (event.type === 'set' && selected) {
      onChange(formatIsoDate(selected));
    }
  };

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>

      {/* The field itself. Tapping it opens the calendar */}
      <TouchableOpacity style={styles.field} onPress={() => setShowPicker(true)}>
        <Text style={[styles.value, !value && styles.placeholder]}>
          {value || 'Select date'}
        </Text>

        {optional && value ? (
          // Clear button for optional fields such as filters
          <TouchableOpacity onPress={() => onChange('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color="#9ca3af" />
          </TouchableOpacity>
        ) : (
          <Ionicons name="calendar-outline" size={18} color="#6b7280" />
        )}
      </TouchableOpacity>

      {/* The calendar. Only rendered while open */}
      {showPicker && (
        <DateTimePicker
          value={parseIsoDate(value) ?? new Date()}
          mode="date"
          display="default"
          onChange={handleChange}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: 4 },
  label: { fontSize: 12, color: '#6b7280', marginTop: 12, marginBottom: 6 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  value: { fontSize: 15, color: '#111827' },
  placeholder: { color: '#9aa3b2' },
});