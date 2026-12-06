// Row of shortcut buttons for the most-used pages
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// Each action: button label, icon, and the route it opens.
// Routes must match the sidebar routes.
const ACTIONS = [
  { label: 'Bed Utilization', icon: 'bed-outline', route: '/bed-utilization' },
  { label: 'Statements', icon: 'document-text-outline', route: '/inpatient-statements' },
  { label: 'Reconcile', icon: 'swap-horizontal-outline', route: '/reconciliation-monthly' },
  { label: 'Reports', icon: 'bar-chart-outline', route: '/reports' },
];

/**
 * QuickActions
 * Props:
 *  - onPress: function called with the route string when a button is tapped
 */
export default function QuickActions({ onPress }) {
  return (
    <View style={styles.row}>
      {ACTIONS.map((action) => (
        <TouchableOpacity
          key={action.label}
          style={styles.action}
          onPress={() => onPress(action.route)}
        >
          {/* Round icon badge */}
          <View style={styles.iconCircle}>
            <Ionicons name={action.icon} size={20} color="#163d33" />
          </View>
          <Text style={styles.label} numberOfLines={2}>
            {action.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Four buttons side by side, sharing the width equally
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  action: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#e6f4f1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 11,
    color: '#374151',
    textAlign: 'center',
  },
});