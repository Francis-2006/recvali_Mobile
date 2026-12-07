import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import SelectField from './SelectField';

// Sort choices. "value" is used in the code, "label" is shown to the user
const SORT_OPTIONS = [
  { value: 'recent', label: 'Recently added' },
  { value: 'name', label: 'Name (A-Z)' },
  { value: 'oldest', label: 'Oldest first' },
];

// Gender choices. "all" means no gender filter
const GENDER_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'Male', label: 'Male' },
  { value: 'Female', label: 'Female' },
];

export default function PatientFilters({
  visibleCount,
  totalCount,
  search,
  onSearchChange,
  onAdd,
  sortBy,
  onSortChange,
  gender,
  onGenderChange,
}) {
  return (
    <>
      {/* Count of patients. Shows the server total when it is available */}
      <Text style={styles.count}>
        {visibleCount} of {totalCount} patients
      </Text>

      {/* Search box */}
      <TextInput
        style={styles.search}
        placeholder="Name, hospital no. or phone"
        placeholderTextColor="#9aa3b2"
        value={search}
        onChangeText={onSearchChange}
        autoCapitalize="none"
      />

      {/* Opens the add popup */}
      <TouchableOpacity style={styles.newButton} onPress={onAdd}>
        <Text style={styles.newButtonText}>+ New patient</Text>
      </TouchableOpacity>

      {/* Sort and gender dropdowns, side by side */}
      <View style={styles.filterRow}>
        <View style={styles.filterItem}>
          <SelectField
            label="Sort by"
            options={SORT_OPTIONS}
            value={sortBy}
            onChange={onSortChange}
          />
        </View>
        <View style={styles.filterItem}>
          <SelectField
            label="Gender"
            options={GENDER_OPTIONS}
            value={gender}
            onChange={onGenderChange}
          />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  // Count line above the search
  count: { fontSize: 12, color: '#6b7280', marginBottom: 10 },

  // Search input
  search: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#111827',
    marginBottom: 12,
  },

  // Dark "+ New patient" button
  newButton: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 16,
  },
  newButtonText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },

  // Sort and gender row: two equal columns with a gap between them
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  filterItem: { flex: 1 },
});
