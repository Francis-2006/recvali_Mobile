import { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import Sidebar from './Sidebar';

// Any field whose key matches this pattern is never shown in the profile,
// even if the backend sends it (e.g. password, token, secret, hash)
const HIDDEN_KEYS = /password|token|secret|hash/i;

// Build the initials for the avatar, e.g. "Ama Mensah" -> "AM"
// Falls back to the email if there is no name
function getInitials(user) {
  const source = user?.name || user?.email || '?';
  // Split on spaces, dots, dashes, underscores and "@" so emails work too
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length === 0) return '?';

  const first = parts[0][0];
  const second = parts.length > 1 ? parts[1][0] : '';
  return (first + second).toUpperCase();
}

// Turn a key like "firstName" into a readable label like "First Name"
function formatLabel(key) {
  return key
    .replace(/([A-Z])/g, ' $1')   // add a space before capital letters
    .replace(/_/g, ' ')           // replace underscores with spaces
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

// Make any value safe to display as text
function formatValue(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/**
 * NavBar
 * Props:
 *  - title:       text shown in the middle (the page name)
 *  - onMenuPress: function called when the 3-line menu icon is tapped
 */
export default function NavBar({ title, onMenuPress }) {
  const insets = useSafeAreaInsets(); // keeps the bar below the phone's status bar
  const router = useRouter();
  const { user, signOut } = useAuth();

  // Controls whether the profile popup is visible
  const [showProfile, setShowProfile] = useState(false);

  // Controls whether the sidebar is open
  const [showSidebar, setShowSidebar] = useState(false);

  // Remove sensitive fields before showing the profile
  const profileEntries = Object.entries(user ?? {}).filter(
    ([key]) => !HIDDEN_KEYS.test(key)
  );

  // Clear the session and go back to the login screen
  const handleSignOut = () => {
    setShowProfile(false);
    signOut();
    router.replace('/auth/login');
  };

  return (
    <>
      {/* ---------- Top bar ---------- */}
      <View style={[styles.container, { paddingTop: insets.top + 8 }]}>

        {/* Left: 3-line menu icon opens the sidebar */}
        <TouchableOpacity
        onPress={() => {
            setShowSidebar(true);   // open the sidebar
            onMenuPress?.();        // still call the optional prop if a page passed one
        }}
        hitSlop={10}
        style={styles.iconButton}
        >
        <Ionicons name="menu" size={26} color="#163d33" />
        </TouchableOpacity>

        {/* Middle: page name */}
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>

        {/* Right: user avatar with initials */}
        <TouchableOpacity
          onPress={() => setShowProfile(true)}
          hitSlop={6}
          style={styles.avatar}
        >
          <Text style={styles.avatarText}>{getInitials(user)}</Text>
        </TouchableOpacity>
      </View>

      {/* ---------- Profile popup ---------- */}
      <Modal
        visible={showProfile}
        transparent
        animationType="fade"
        onRequestClose={() => setShowProfile(false)}  // Android back button
      >
        {/* Dark background. Tapping it closes the popup */}
        <Pressable style={styles.backdrop} onPress={() => setShowProfile(false)}>
          {/* Inner Pressable stops taps on the card from closing the popup */}
          <Pressable style={styles.card} onPress={() => {}}>
            {/* Card header: big avatar, name and close button */}
            <View style={styles.cardHeader}>
              <View style={styles.bigAvatar}>
                <Text style={styles.bigAvatarText}>{getInitials(user)}</Text>
              </View>
              <Text style={styles.cardName}>{user?.name ?? 'User'}</Text>

              <TouchableOpacity
                onPress={() => setShowProfile(false)}
                style={styles.closeButton}
                hitSlop={10}
              >
                <Ionicons name="close" size={22} color="#6b7280" />
              </TouchableOpacity>
            </View>

            {/* Profile details, scrollable in case there are many fields */}
            <ScrollView style={styles.details}>
              {profileEntries.length === 0 ? (
                <Text style={styles.emptyText}>No profile details available.</Text>
              ) : (
                profileEntries.map(([key, value]) => (
                  <View key={key} style={styles.row}>
                    <Text style={styles.rowLabel}>{formatLabel(key)}</Text>
                    <Text style={styles.rowValue}>{formatValue(value)}</Text>
                  </View>
                ))
              )}
            </ScrollView>

            {/* Sign out button */}
            <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
              <Ionicons name="log-out-outline" size={18} color="#b91c1c" />
              <Text style={styles.signOutText}>Sign out</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

            {/* Sidebar menu */}
      <Sidebar
        visible={showSidebar}
        onClose={() => setShowSidebar(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // Top bar
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  iconButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: '#163d33',
    textAlign: 'center',
    marginHorizontal: 8,
  },

  // Small avatar in the top bar
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#d5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: '#0f766e',
    fontWeight: '700',
    fontSize: 13,
  },

  // Profile popup
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  cardHeader: {
    alignItems: 'center',
    marginBottom: 12,
  },
  closeButton: {
    position: 'absolute',
    right: 0,
    top: 0,
  },
  bigAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#d5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  bigAvatarText: {
    color: '#0f766e',
    fontWeight: '700',
    fontSize: 22,
  },
  cardName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#163d33',
  },

  // Detail rows
  details: {
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    paddingTop: 8,
  },
  row: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  rowLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 2,
  },
  rowValue: {
    fontSize: 15,
    color: '#111827',
  },
  emptyText: {
    color: '#6b7280',
    textAlign: 'center',
    paddingVertical: 16,
  },

  // Sign out button
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#fef2f2',
  },
  signOutText: {
    color: '#b91c1c',
    fontWeight: '600',
    fontSize: 15,
  },
});