import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import {
  getWards,
  getMonthlyReports,
  generateMonthlyReport,
  summarizeReports,
  getReconciliation,
  countMissingDays,
} from '../../service/reports';
import NavBar from '../../components/NavBar';
import StatCard from '../../components/StatCard';
import WardPicker from '../../components/WardPicker';
import ReconciliationCard from '../../components/ReconciliationCard';
import QuickActions from '../../components/QuickActions';

// Month names used in the subtitle
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function DashboardScreen() {
  const router = useRouter();
  const { token, user, isAuthenticated } = useAuth();

  // The page always shows the current month
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth() + 1; // getMonth() starts at 0

  // Ward and report data
  const [wards, setWards] = useState([]);
  const [wardsError, setWardsError] = useState('');
  const [rows, setRows] = useState([]);
  const [selectedWardId, setSelectedWardId] = useState(null); // null = all wards
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  // Reconciliation data for the selected ward
  const [recon, setRecon] = useState(null);
  const [reconLoading, setReconLoading] = useState(false);
  const [reconError, setReconError] = useState('');

  // Greeting uses the first word of the name, or the email if there is no name
  const firstName = (user?.name || user?.email || 'there').split(/[\s@]/)[0];

  // Load the ward list once, or send the user to login if signed out
  useEffect(() => {
    if (!isAuthenticated) {
      router.replace('/auth/login');
      return;
    }
    getWards(token)
      .then((list) => {
        setWards(list);
        setWardsError('');
      })
      .catch((err) => {
        console.log('Wards error:', err.message);
        setWardsError(err.message);
      });
  }, [isAuthenticated, token, router]);

  // Load this month's report rows from the database
  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await getMonthlyReports({ year, month, token }));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [year, month, token]);

  useEffect(() => {
    if (isAuthenticated) loadReports();
  }, [isAuthenticated, loadReports]);

  // Load reconciliation when a ward is selected. Clear it for "All wards"
  useEffect(() => {
    if (!isAuthenticated || selectedWardId === null) {
      setRecon(null);
      setReconError('');
      return;
    }
    setReconLoading(true);
    setReconError('');
    getReconciliation({ year, month, wardId: selectedWardId, token })
      .then(setRecon)
      .catch((err) => setReconError(err.message))
      .finally(() => setReconLoading(false));
  }, [isAuthenticated, selectedWardId, year, month, token]);

  // Ask the backend to generate this month's report, then reload it
  const handleGenerate = async () => {
    setGenerating(true);
    setError('');
    try {
      await generateMonthlyReport({ year, month, token });
      await loadReports();
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  // Use the wards endpoint if it returned data. Otherwise build the
  // dropdown from the ward ids in this month's rows
  const wardOptions =
    wards.length > 0
      ? wards
      : [...new Map(rows.map((r) => [r.ward_id, { id: r.ward_id, name: `Ward ${r.ward_id}` }])).values()];

  // Keep only the rows for the selected ward, then total them for the cards
  const visibleRows =
    selectedWardId === null
      ? rows
      : rows.filter((r) => r.ward_id === selectedWardId);
  const stats = summarizeReports(visibleRows);
  const hasData = visibleRows.length > 0;

  // Number of days without bed utilization records (from the reconciliation response)
  const missingDays = recon ? countMissingDays(recon.validation_errors) : 0;

  // Open a page from the quick action buttons
  const openPage = (route) => router.push(route);

  return (
    <View style={styles.screen}>
      <NavBar title="Dashboard" />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Greeting and period */}
        <Text style={styles.greeting}>Hello, {firstName}</Text>
        <Text style={styles.subtitle}>
          Showing the latest figures, {MONTH_NAMES[month - 1]} {year}
        </Text>

        {/* Ward filter */}
        <Text style={styles.filterLabel}>Ward</Text>
        <View style={styles.filter}>
          <WardPicker
            wards={wardOptions}
            selectedId={selectedWardId}
            onSelect={setSelectedWardId}
          />
        </View>
        {wardsError ? (
          <Text style={styles.errorText}>Could not load wards: {wardsError}</Text>
        ) : null}

        {/* Monthly report: loading, error, empty, or the cards */}
        {loading ? (
          <ActivityIndicator size="large" color="#163d33" style={{ marginTop: 40 }} />
        ) : error ? (
          <View style={styles.box}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.button} onPress={loadReports}>
              <Text style={styles.buttonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !hasData ? (
          <View style={styles.box}>
            <Text style={styles.emptyText}>
              No report has been generated for {MONTH_NAMES[month - 1]} {year} yet.
            </Text>
            <TouchableOpacity
              style={[styles.button, generating && styles.buttonDisabled]}
              onPress={handleGenerate}
              disabled={generating}
            >
              {generating ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.buttonText}>Generate report</Text>
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* Occupancy rate, shown large at the top */}
            <View style={styles.occupancyCard}>
              <Text style={styles.occupancyLabel}>Average occupancy rate</Text>
              <Text style={styles.occupancyValue}>
                {stats.average_occupancy_rate ?? '—'}%
              </Text>
              <Text style={styles.occupancyNote}>
                {selectedWardId === null
                  ? `Across ${visibleRows.length} ward${visibleRows.length === 1 ? '' : 's'}`
                  : wardOptions.find((w) => w.id === selectedWardId)?.name}
              </Text>
            </View>

            {/* Monthly figures in a two-column grid */}
            <View style={styles.grid}>
              <StatCard label="Admissions" value={stats.admissions} />
              <StatCard label="Discharges" value={stats.discharges} />
              <StatCard label="Deaths" value={stats.deaths} />
              <StatCard label="Transfers in" value={stats.transfers_in} />
              <StatCard label="Transfers out" value={stats.transfers_out} />
              <StatCard label="Patient days" value={stats.total_patient_days} />
              <StatCard label="Avg daily census" value={stats.average_daily_census} />
            </View>
          </>
        )}

        {/* Reconciliation for the selected ward */}
        <Text style={styles.sectionTitle}>Reconciliation</Text>
        {selectedWardId === null ? (
          <View style={styles.box}>
            <Text style={styles.emptyText}>
              Select a ward to check its reconciliation status.
            </Text>
          </View>
        ) : reconLoading ? (
          <ActivityIndicator size="large" color="#163d33" style={{ marginVertical: 20 }} />
        ) : reconError ? (
          <View style={styles.box}>
            <Text style={styles.errorText}>{reconError}</Text>
          </View>
        ) : recon ? (
          <ReconciliationCard data={recon} missingDays={missingDays} />
        ) : null}

        {/* Shortcuts to the pages used most */}
        <Text style={styles.sectionTitle}>Quick actions</Text>
        <QuickActions onPress={openPage} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f2f4f1' },
  content: { padding: 16, paddingBottom: 32 },

  // Greeting
  greeting: { fontSize: 22, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 13, color: '#6b7280', marginTop: 2, marginBottom: 18 },

  // Ward filter
  filterLabel: { fontSize: 12, color: '#6b7280', marginBottom: 6 },
  filter: { marginBottom: 16 },

  // Section headings
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    letterSpacing: 0.5,
    marginTop: 20,
    marginBottom: 10,
  },

  // Occupancy card
  occupancyCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
  },
  occupancyLabel: { fontSize: 13, color: '#6b7280' },
  occupancyValue: { fontSize: 36, fontWeight: '700', color: '#111827', marginTop: 4 },
  occupancyNote: { fontSize: 12, color: '#9ca3af', marginTop: 6 },

  // Stat grid
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  // Message boxes
  box: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
  },
  errorText: { color: '#b91c1c', marginBottom: 12 },
  emptyText: { color: '#374151', marginBottom: 12 },

  // Buttons
  button: {
    alignSelf: 'flex-start',
    backgroundColor: '#163d33',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    minWidth: 120,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.7 },
  buttonText: { color: '#ffffff', fontWeight: '600' },
});