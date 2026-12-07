// app/reports/index.jsx
// Ward reports page. A toggle switches between the monthly and yearly views.
// Both views show stat cards, a table, and a CSV download button.

import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { getWardsList } from '../../service/wards';
import {
  getWardReport,
  downloadWardReportCsv,
  summarizeRows,
} from '../../service/wardReports';
import NavBar from '../../components/NavBar';
import StatCard from '../../components/StatCard';
import SelectField from '../../components/SelectField';
import FormField from '../../components/FormField';
import ReportTable from '../../components/ReportTable';

// Month names shown to the user. The value sent to the server is 1-12
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// Empty value means "all months" and is not sent to the server
const MONTH_OPTIONS = [
  { value: '', label: 'All months' },
  ...MONTH_NAMES.map((name, index) => ({ value: index + 1, label: name })),
];

/**
 * Years offered in the dropdown: two back, the current year, and one ahead.
 */
function buildYearOptions(currentYear) {
  return [currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map((y) => ({
    value: y,
    label: String(y),
  }));
}

export default function ReportsScreen() {
  const router = useRouter();
  const { token, isAuthenticated } = useAuth();
  const today = new Date();
  const yearOptions = buildYearOptions(today.getFullYear());

  // View and filter values
  const [view, setView] = useState('monthly'); // 'monthly' or 'yearly'
  const [wards, setWards] = useState([]);
  const [facilityDraft, setFacilityDraft] = useState('1'); // what the user is typing
  const [facilityId, setFacilityId] = useState('1');       // applied when the field loses focus
  const [wardId, setWardId] = useState('');                // '' means all wards
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState('');                  // '' means all months

  // Report data and status
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  // Load the wards once. Send signed-out users to login
  useEffect(() => {
    if (!isAuthenticated) {
      router.replace('/auth/login');
      return;
    }
    getWardsList(token)
      .then((list) =>
        setWards(
          list.map((w) => {
            const id = w.id ?? w.ward_id;
            return { id, name: w.name ?? w.ward_name ?? `Ward ${id}` };
          })
        )
      )
      .catch(() => setWards([]));
  }, [isAuthenticated, token, router]);

  // Fetch the report for the current view and filters
  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRows(await getWardReport({ view, facilityId, wardId, year, month, token }));
    } catch (err) {
      setError(err.message);
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [view, facilityId, wardId, year, month, token]);

  // Reload whenever the view or a filter changes
  useEffect(() => {
    if (isAuthenticated) loadReport();
  }, [isAuthenticated, loadReport]);

  // Download the CSV for the current view and filters
  const handleDownload = async () => {
    setDownloading(true);
    setError('');
    try {
      await downloadWardReportCsv({ view, facilityId, wardId, year, month, token });
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  };

  // Ward name lookup, keyed by id as a string
  const wardNames = Object.fromEntries(wards.map((w) => [String(w.id), w.name]));
  const wardOptions = [
    { value: '', label: 'All wards' },
    ...wards.map((w) => ({ value: w.id, label: w.name })),
  ];

  // Add a readable period and ward name to each row for the table
  const tableRows = rows.map((r) => {
    const rowYear = r.year ?? year;
    const period =
      view === 'monthly' && r.month
        ? `${MONTH_NAMES[r.month - 1]} ${rowYear}`
        : String(rowYear);
    const ward = r.ward_name ?? wardNames[String(r.ward_id)] ?? `Ward #${r.ward_id ?? '—'}`;
    return { ...r, period, ward };
  });

  // Totals for the stat cards and the bottom row of the table
  const summary = summarizeRows(rows);
  const totalsRow = {
    period: 'Total',
    ward: wardId === '' ? 'All wards' : wardNames[String(wardId)] ?? '—',
    ...summary,
  };

  const periodLabel =
    view === 'monthly'
      ? `${month ? MONTH_NAMES[month - 1] : 'All months'} ${year}`
      : `${year}`;

  return (
    <View style={styles.screen}>
      <NavBar title="Reports" />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Ward reports</Text>
        <Text style={styles.subtitle}>
          Admissions, outcomes and occupancy for each ward, by month or by year.
        </Text>

        {/* Monthly / Yearly toggle */}
        <View style={styles.toggle}>
          {['monthly', 'yearly'].map((v) => {
            const active = view === v;
            return (
              <TouchableOpacity
                key={v}
                style={[styles.toggleButton, active && styles.toggleActive]}
                onPress={() => setView(v)}
              >
                <Text style={[styles.toggleText, active && styles.toggleTextActive]}>
                  {v === 'monthly' ? 'Monthly' : 'Yearly'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Stat cards for the totals */}
        <View style={styles.grid}>
          <StatCard label="Admissions" value={summary.admissions} />
          <StatCard label="Discharges" value={summary.discharges} />
          <StatCard label="Deaths" value={summary.deaths} />
          <StatCard label="Patient days" value={summary.total_patient_days} />
          <StatCard
            label="Avg occupancy"
            value={summary.average_occupancy_rate}
            suffix="%"
          />
          <StatCard label="Avg daily census" value={summary.average_daily_census} />
        </View>

        {/* Filters */}
        <View style={styles.card}>
          {/* Facility applies when the field loses focus, so typing doesn't reload the page */}
          <FormField
            label="Facility ID"
            value={facilityDraft}
            onChangeText={setFacilityDraft}
            onBlur={() => setFacilityId(facilityDraft.trim())}
            onSubmitEditing={() => setFacilityId(facilityDraft.trim())}
            keyboardType="number-pad"
          />

          <SelectField label="Ward" options={wardOptions} value={wardId} onChange={setWardId} />

          {/* Month is shown only for the monthly view */}
          {view === 'monthly' ? (
            <View style={styles.row2}>
              <View style={styles.half}>
                <SelectField label="Year" options={yearOptions} value={year} onChange={setYear} />
              </View>
              <View style={styles.half}>
                <SelectField label="Month" options={MONTH_OPTIONS} value={month} onChange={setMonth} />
              </View>
            </View>
          ) : (
            <SelectField label="Year" options={yearOptions} value={year} onChange={setYear} />
          )}

          {/* CSV download for the current view */}
          <TouchableOpacity
            style={[styles.download, (downloading || loading) && styles.disabled]}
            onPress={handleDownload}
            disabled={downloading || loading}
          >
            {downloading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.downloadText}>
                Download {view === 'monthly' ? 'monthly' : 'yearly'} CSV
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Period label above the table */}
        <Text style={styles.sectionTitle}>{periodLabel}</Text>

        {/* Loading, error, empty, or the table */}
        {loading ? (
          <ActivityIndicator size="large" color="#163d33" style={{ marginTop: 20 }} />
        ) : error ? (
          <View style={styles.card}>
            <Text style={styles.error}>{error}</Text>
            <TouchableOpacity style={styles.retry} onPress={loadReport}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : tableRows.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.muted}>No report data for this selection.</Text>
          </View>
        ) : (
          <ReportTable rows={tableRows} totals={totalsRow} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f2f4f1' },
  content: { padding: 16, paddingBottom: 32 },

  // Heading
  heading: { fontSize: 22, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 13, color: '#6b7280', marginTop: 2, marginBottom: 16 },

  // Monthly / Yearly toggle
  toggle: {
    flexDirection: 'row',
    backgroundColor: '#e5e7eb',
    borderRadius: 10,
    padding: 3,
    marginBottom: 16,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  toggleActive: { backgroundColor: '#0f172a' },
  toggleText: { fontSize: 14, fontWeight: '600', color: '#374151' },
  toggleTextActive: { color: '#ffffff' },

  // Stat cards in two columns
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 12,
  },

  // Filter and download card
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  row2: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },

  // Download button
  download: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 18,
  },
  downloadText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },
  disabled: { opacity: 0.5 },

  // Section label above the table
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 4,
  },

  // Messages
  error: { color: '#b91c1c', marginBottom: 12, fontSize: 13 },
  muted: { color: '#6b7280', fontSize: 14 },
  retry: {
    alignSelf: 'flex-start',
    backgroundColor: '#163d33',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: { color: '#ffffff', fontWeight: '600' },
});