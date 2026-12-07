// components/FormField.jsx
// A labelled text input used by the forms. Accepts any TextInput props.

import { View, Text, TextInput, StyleSheet } from 'react-native';

/**
 * FormField
 * Props:
 *  - label:     text shown above the input
 *  - multiline: true for a taller box (remarks, addresses)
 *  - ...rest:   any other TextInput props (value, onChangeText, placeholder...)
 */
export default function FormField({ label, multiline = false, ...inputProps }) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.multiline]}
        placeholderTextColor="#9aa3b2"
        multiline={multiline}
        {...inputProps}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 12, color: '#6b7280', marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: '#111827',
  },
  multiline: { minHeight: 70, textAlignVertical: 'top' },
});