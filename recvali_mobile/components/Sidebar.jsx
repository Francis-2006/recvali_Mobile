import { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  Animated,
  ScrollView,
  StyleSheet,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, usePathname } from 'expo-router';
import { useAuth } from '../context/AuthContext';

// Width of the sliding panel in pixels
const SIDEBAR_WIDTH = 250;

// Menu structure. Each section has a title and a list of items.
// icon:  an Ionicons name (browse them at icons.expo.fyi)
// route: the screen to open when the item is tapped
const MENU_SECTIONS = [
  {
    title: 'BED UTILIZATION',
    items: [
      { label: 'Home', icon: 'home-outline', route: '../dashboard' },
      { label: 'Bed Utilization', icon: 'bed-outline', route: '/bed-utilization' },
      { label: 'Wards', icon: 'grid-outline', route: '../wards' },
    ],
  },
  {
    title: 'INPATIENT STATEMENTS',
    items: [
      { label: 'Patients', icon: 'people-outline', route: '../patients' },
      { label: 'Inpatient Statements', icon: 'document-text-outline', route: '../inpatient-statements' },
    ],
  },
  {
    title: 'ANALYSIS',
    items: [
      { label: 'Reconciliation', icon: 'swap-horizontal-outline', route: '../reconciliation' },
      { label: 'Reconciliation / Monthly', icon: 'swap-horizontal-outline', route: '../reconciliation-monthly' },
      { label: 'Reports', icon: 'trending-up-outline', route: '../reports' },
    ],
  },
  {
    title: 'DATA QUALITY',
    items: [
      { label: 'Quality Validate', icon: 'trending-up-outline', route: '/quality-validate' },
    ],
  },
];

/**
 * Sidebar
 * Props:
 *  - visible: true to show the sidebar
 *  - onClose: function called when the sidebar has finished closing
 */
export default function Sidebar({ visible, onClose }) {
  const insets = useSafeAreaInsets(); // keeps content clear of the status bar and home indicator
  const router = useRouter();
  const pathname = usePathname();     // current route, used to highlight the active item
  const { signOut } = useAuth();

  // Horizontal position of the panel. Starts off-screen on the left
  const slideAnim = useRef(new Animated.Value(-SIDEBAR_WIDTH)).current;

  // Slide the panel in every time the sidebar becomes visible
  useEffect(() => {
    if (visible) {
      slideAnim.setValue(-SIDEBAR_WIDTH);
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, slideAnim]);

  // Slide the panel out, then tell the parent to hide the modal
  const handleClose = () => {
    Animated.timing(slideAnim, {
      toValue: -SIDEBAR_WIDTH,
      duration: 200,
      useNativeDriver: true,
    }).start(() => onClose());
  };

  // Close the sidebar and open the chosen page
  const navigateTo = (route) => {
    handleClose();
    router.replace(route);
  };

  // Sign the user out, close the sidebar and go to the login screen
  const handleLogout = () => {
    signOut();
    handleClose();
    router.replace('/auth/login');
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"          // we handle the animation ourselves
      onRequestClose={handleClose}  // Android back button
    >
      <View style={styles.overlay}>
        {/* Invisible layer behind the panel. Tapping it closes the sidebar */}
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />

        {/* The sliding panel */}
        <Animated.View
          style={[
            styles.panel,
            {
              transform: [{ translateX: slideAnim }],
              paddingTop: insets.top + 16,
              paddingBottom: insets.bottom + 16,
            },
          ]}
        >
          {/* App name at the top */}
          <View style={styles.header}>
            <Text style={styles.brand}>RecVali</Text>
          </View>

          {/* Scrollable menu sections */}
          <ScrollView style={styles.menu} showsVerticalScrollIndicator={false}>
            {MENU_SECTIONS.map((section) => (
              <View key={section.title} style={styles.section}>
                <Text style={styles.sectionTitle}>{section.title}</Text>

                {section.items.map((item) => {
                  // Highlight the item that matches the page the user is on
                  const active = pathname === item.route;

                  return (
                    <TouchableOpacity
                      key={item.label}
                      style={[styles.item, active && styles.itemActive]}
                      onPress={() => navigateTo(item.route)}
                    >
                      <Ionicons
                        name={item.icon}
                        size={20}
                        color={active ? '#111827' : '#4b5563'}
                      />
                      <Text style={[styles.itemText, active && styles.itemTextActive]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </ScrollView>

          {/* Logout button, always at the bottom */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={20} color="#b91c1c" />
              <Text style={styles.logoutText}>Sign out</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // Full-screen dark layer. The panel sits on its left side
  overlay: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },

  // White panel on the left
  panel: {
    width: SIDEBAR_WIDTH,
    height: '100%',
    backgroundColor: '#ffffff',
    borderRightWidth: 1,
    borderRightColor: '#e5e7eb',
  },

  // App name
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  brand: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
  },

  // Menu area
  menu: {
    flex: 1,
    paddingHorizontal: 12,
  },

  // Section group (e.g. "BED UTILIZATION")
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#9ca3af',
    paddingHorizontal: 8,
    marginBottom: 6,
    letterSpacing: 0.5,
  },

  // Single menu item
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  itemActive: {
    backgroundColor: '#eef2f7',   // highlight for the current page
  },
  itemText: {
    fontSize: 14,
    color: '#4b5563',
  },
  itemTextActive: {
    color: '#111827',
    fontWeight: '600',
  },

  // Footer with the logout button
  footer: {
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#b91c1c',
  },
});