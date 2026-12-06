import { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  Pressable,
  FlatList,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * WardPicker
 * A dropdown button that opens a list of wards.
 * Props:
 *  - wards:      array of { id, name }
 *  - selectedId: the chosen ward id, or null for "All wards"
 *  - onSelect:   function called with the new id (or null)
 */
export default function WardPicker({ wards, selectedId, onSelect }) {
  // Controls whether the list is open
  const [open, setOpen] = useState(false);

  // "All wards" is always the first option, with id null
  const options = [{ id: null, name: 'All wards' }, ...wards];

  // The option currently shown on the button
  const selected = options.find((o) => o.id === selectedId) ?? options[0];

  return (
    <>
      {/* Button that shows the current selection */}
      <TouchableOpacity style={styles.button} onPress={() => setOpen(true)}>
        <Text style={styles.buttonText}>{selected.name}</Text>
        <Ionicons name="chevron-down" size={18} color="#6b7280" />
      </TouchableOpacity>

      {/* Popup list. Tapping outside it closes the list */}
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          {/* Stops taps on the list from closing the popup */}
          <Pressable style={styles.sheet} onPress={() => {}}>
            <FlatList
              data={options}
              keyExtractor={(o) => String(o.id ?? 'all')}
              renderItem={({ item }) => {
                const isSelected = item.id === selectedId;
                return (
                  <TouchableOpacity
                    style={styles.option}
                    onPress={() => {
                      onSelect(item.id); // tell the parent which ward was chosen
                      setOpen(false);
                    }}
                  >
                    <Text style={[styles.optionText, isSelected && styles.optionActive]}>
                      {item.name}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark" size={18} color="#163d33" />
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  // Dropdown button
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  buttonText: { fontSize: 14, color: '#111827' },

  // Dark layer behind the list
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },

  // White list card
  sheet: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingVertical: 8,
    maxHeight: '70%',
  },
  option: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  optionText: { fontSize: 15, color: '#374151' },
  optionActive: { color: '#163d33', fontWeight: '600' },
});