// components/SelectField.jsx
// A labelled dropdown. Tapping the button opens a popup list of options.
// Reusable for any filter (sort, gender, status, etc.).

import { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Pressable,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * SelectField
 * Props:
 *  - label:    text shown above the button (also used as the popup title)
 *  - options:  array of { value, label }
 *  - value:    the currently selected value
 *  - onChange: function called with the new value when an option is tapped
 */
export default function SelectField({ label, options, value, onChange }) {
  // Controls whether the popup list is open
  const [open, setOpen] = useState(false);

  // The option that matches the current value, used for the button text.
  // Falls back to the first option if nothing matches
  const selected = options.find((o) => o.value === value) ?? options[0];

  return (
    <View>
      {/* Label above the dropdown */}
      <Text style={styles.label}>{label}</Text>

      {/* Button that shows the current choice */}
      <TouchableOpacity style={styles.button} onPress={() => setOpen(true)}>
        <Text style={styles.buttonText} numberOfLines={1}>
          {selected?.label}
        </Text>
        <Ionicons name="chevron-down" size={16} color="#6b7280" />
      </TouchableOpacity>

      {/* Popup list. Tapping outside it closes the list */}
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)} // Android back button
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          {/* Inner Pressable stops taps on the card from closing the popup */}
          <Pressable style={styles.sheet} onPress={() => {}}>
            <Text style={styles.sheetTitle}>{label}</Text>

            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <TouchableOpacity
                  key={String(option.value)}
                  style={styles.option}
                  onPress={() => {
                    onChange(option.value); // tell the parent which option was chosen
                    setOpen(false);         // close the popup
                  }}
                >
                  <Text style={[styles.optionText, isSelected && styles.optionActive]}>
                    {option.label}
                  </Text>
                  {isSelected && <Ionicons name="checkmark" size={18} color="#0f172a" />}
                </TouchableOpacity>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  // Label above the button
  label: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 6,
  },

  // Dropdown button
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  buttonText: { fontSize: 14, color: '#111827', flex: 1, marginRight: 6 },

  // Dark layer behind the popup
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },

  // White popup card
  sheet: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingVertical: 8,
  },
  sheetTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
    paddingHorizontal: 18,
    paddingVertical: 10,
  },

  // One option row
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  optionText: { fontSize: 15, color: '#374151' },
  optionActive: { color: '#0f172a', fontWeight: '600' },
});