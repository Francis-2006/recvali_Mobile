// app/wards/index.jsx
// Wards page: summary totals, a search box, and a card for each active ward

import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { getWardsList } from '../../service/wards';
import NavBar from '../../components/NavBar';
import WardCard from '../../components/WardCard';

/**
 * Read a field from a ward object, trying each name in turn.
 * Lets the page work whether the API uses "id" or "ward_id", and so on.
 */
function getField(ward, ...names) {
  for (const name of names) {
    if (ward[name] !== undefined && ward[name] !== null) return ward[name];
  }
  return undefined;
}

/**
 * A ward counts as active unless the API says it is not.
 * Works with is_active, active, or status fields.
 */
function isActive(ward) {
  const flag = getField(ward, 'is_active', 'active');
  if (flag !== undefined) return flag === true || flag === 1 || flag === 'true';
  const status = getField(ward, 'status');
  if (status !== undefined) return String(status).toLowerCase() === 'active';
  return true; // no status field: treat the ward as active
}

export default function WardsScreen() {
  const router = useRouter();
  const { token, isAuthenticated } = useAuth();

  // Data from the API
  const [wards, setWards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search text typed by the user
  const [search, setSearch] = useState('');

  // Load all wards from the API
  const loadWards = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setWards(await getWardsList(token));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  // Send signed-out users to login, otherwise load the wards
  useEffect(() => {
    if (!isAuthenticated) {
      router.replace('/auth/login');
      return;
    }
    loadWards();
  }, [isAuthenticated, loadWards, router]);

  // Only active wards are shown and counted
  const activeWards = useMemo(() => wards.filter(isActive), [wards]);

  // Total default beds across all active wards
  const totalBeds = useMemo(
    () =>
      activeWards.reduce(
        (sum, w) => sum + (Number(getField(w, 'default_beds', 'default_bed_count', 'beds')) || 0),
        0
      ),
    [activeWards]
  );

  // Active wards whose name matches the search text (case-insensitive)
  const query = search.trim().toLowerCase();
  const visibleWards = useMemo(
    () =>
      query
        ? activeWards.filter((w) =>
            String(getField(w, 'name', 'ward_name') ?? '').toLowerCase().includes(query)
          )
        : activeWards,
    [activeWards, query]
  );

  return (
    <View style={styles.screen}>
      <NavBar title="Wards" />

      <View style={styles.content}>
        {/* Page heading */}
        <Text style={styles.heading}>Wards</Text>
        <Text style={styles.subtitle}>
          All active wards in your facility and how many beds each has by default.
        </Text>

        {loading ? (
          <ActivityIndicator size="large" color="#163d33" style={{ marginTop: 40 }} />
        ) : error ? (
          <View style={styles.box}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={loadWards}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Summary cards: total wards and total beds */}
            <View style={styles.summaryRow}>
              <View style={[styles.summaryCard, styles.summaryDark]}>
                <Text style={styles.summaryLabel}>Total wards</Text>
                <Text style={styles.summaryValue}>{activeWards.length}</Text>
              </View>
              <View style={[styles.summaryCard, styles.summaryTeal]}>
                <Text style={styles.summaryLabel}>Total beds</Text>
                <Text style={styles.summaryValue}>{totalBeds}</Text>
              </View>
            </View>

            {/* Search box, filters by ward name */}
            <TextInput
              style={styles.search}
              placeholder="Search wards by name"
              placeholderTextColor="#9aa3b2"
              value={search}
              onChangeText={setSearch}
            />

            {/* The ward cards, or a message if nothing matches */}
            {visibleWards.length === 0 ? (
              <View style={styles.box}>
                <Text style={styles.emptyText}>
                  {activeWards.length === 0 ? 'No active wards yet' : 'No wards match your search'}
                </Text>
              </View>
            ) : (
              <FlatList
                data={visibleWards}
                keyExtractor={(item, index) =>
                  String(getField(item, 'id', 'ward_id') ?? index)
                }
                renderItem={({ item }) => (
                  <WardCard
                    id={getField(item, 'id', 'ward_id')}
                    name={getField(item, 'name', 'ward_name')}
                    defaultBeds={getField(item, 'default_beds', 'default_bed_count', 'beds')}
                    facilityId={getField(item, 'facility_id', 'facility')}
                  />
                )}
                contentContainerStyle={{ paddingBottom: 24 }}
              />
            )}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f2f4f1' },
  content: { flex: 1, padding: 16 },

  // Heading and subtitle
  heading: { fontSize: 22, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 13, color: '#6b7280', marginTop: 2, marginBottom: 16 },

  // Summary cards side by side
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  summaryCard: { flex: 1, borderRadius: 14, padding: 16 },
  summaryDark: { backgroundColor: '#0f172a' },
  summaryTeal: { backgroundColor: '#0e7490' },
  summaryLabel: { fontSize: 12, color: '#cbd5e1' },
  summaryValue: { fontSize: 28, fontWeight: '700', color: '#ffffff', marginTop: 4 },

  // Search input
  search: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: '#111827',
    marginBottom: 14,
  },

  // Message boxes
  box: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
  },
  emptyText: { color: '#6b7280', fontSize: 15 },
  errorText: { color: '#b91c1c', marginBottom: 12 },
  retryButton: {
    backgroundColor: '#163d33',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: { color: '#ffffff', fontWeight: '600' },
});