// app/reconciliation-monthly/index.jsx
// Monthly reconciliation page.
// The user picks a ward, a month and a year. The page shows the status,
// the missing days and issues, and the comparison table.

import { useEffect, useState } from 'react';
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
  getMonthlyReconciliation,
  normalizeReconciliation,
} from '../../service/reconciliation';
import NavBar from '../../components/NavBar';
import SelectField from '../../components/SelectField';
import ComparisonTable from '../../components/ComparisonTable';
import ValidationCard from '../../components/ValidationCard';

// Month names shown to the user. The value sent to the server is 1-12
const MONTH_OPTIONS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
].map((name, index) => ({ value: index + 1, label: name }));

/**
 * Years offered in the dropdown: two years back, the current year, and one year ahead.
 */
function buildYearOptions(currentYear) {
  return [currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map((y) => ({
    value: y,
    label: String(y),
  }));
}

export default function MonthlyReconciliationScreen() {
  const router = useRouter();
  const { token, isAuthenticated } = useAuth();

  // Default to the current month and year
  const today = new Date();
  const yearOptions = buildYearOptions(today.getFullYear());

  // Form values
  const [wards, setWards] = useState([]);
  const [wardId, setWardId] = useState('');                 // '' until a ward is chosen
  const [month, setMonth] = useState(today.getMonth() + 1); // 1-12
  const [year, setYear] = useState(today.getFullYear());

  // Result of the last reconciliation
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Load the ward list once. Send signed-out users to login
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
      .catch((err) => setError(err.message));
  }, [isAuthenticated, token, router]);

  // Dropdown options
  const wardOptions = [
    { value: '', label: 'Select ward' },
    ...wards.map((w) => ({ value: w.id, label: w.name })),
  ];

  // Names used in the result labels
  const selectedWard = wards.find((w) => w.id === Number(wardId));
  const monthName = MONTH_OPTIONS.find((m) => m.value === month)?.label ?? '';

  // Ask the backend for the monthly reconciliation
  const handleReconcile = async () => {
    if (wardId === '') {
      setError('Please select a ward.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await getMonthlyReconciliation({
        wardId: Number(wardId),
        year,
        month,
        token,
      });
      setResult(normalizeReconciliation(res));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const canReconcile = !loading && wardId !== '';

  return (
    <View style={styles.screen}>
      <NavBar title="Monthly reconciliation" />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Reconcile a month</Text>
        <Text style={styles.subtitle}>
          Compare monthly bed utilization totals and census figures against inpatient statements.
        </Text>

        {/* Form: ward, month, year, and the reconcile button */}
        <View style={styles.card}>
          <SelectField
            label="Ward"
            options={wardOptions}
            value={wardId}
            onChange={setWardId}
          />
          <SelectField
            label="Month"
            options={MONTH_OPTIONS}
            value={month}
            onChange={setMonth}
          />
          <SelectField
            label="Year"
            options={yearOptions}
            value={year}
            onChange={setYear}
          />

          <TouchableOpacity
            style={[styles.button, !canReconcile && styles.disabled]}
            onPress={handleReconcile}
            disabled={!canReconcile}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" />
            ) : (
              <Text style={styles.buttonText}>Reconcile</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Error message, if any */}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {/* Result: status, key figures, missing days and issues, then the table */}
        {result && (
          <>
            {/* Green when the month reconciles, amber when it does not */}
            <View
              style={[
                styles.statusCard,
                result.isReconciled ? styles.okBg : styles.warnBg,
              ]}
            >
              <Text
                style={[
                  styles.statusTitle,
                  result.isReconciled ? styles.okText : styles.warnText,
                ]}
              >
                {result.isReconciled ? 'Reconciled' : 'Not reconciled'}
              </Text>
              {result.message ? (
                <Text style={styles.statusMessage}>{result.message}</Text>
              ) : null}
              <Text style={styles.statusMeta}>
                {monthName} {year} · {selectedWard?.name ?? `Ward ${wardId}`}
              </Text>
            </View>

            {/* Expected closing census */}
            <View style={styles.infoCard}>
              <Text style={styles.infoLabel}>Expected closing census</Text>
              <Text style={styles.infoValue}>{result.expectedClosingCensus ?? '—'}</Text>
            </View>

            {/* Missing days and other validation problems */}
            <ValidationCard missingDates={result.missingDates} issues={result.issues} />

            <Text style={styles.sectionTitle}>Comparison</Text>
            {result.rows.length > 0 ? (
              <ComparisonTable rows={result.rows} />
            ) : (
              <View style={styles.card}>
                <Text style={styles.muted}>No comparison data was returned.</Text>
              </View>
            )}
          </>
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

  // Form card
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  button: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 18,
  },
  buttonText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },
  disabled: { opacity: 0.5 },

  // Error text
  error: { color: '#b91c1c', marginBottom: 12, fontSize: 13 },

  // Status card, green or amber
  statusCard: { borderRadius: 14, padding: 16, marginBottom: 12 },
  okBg: { backgroundColor: '#dcfce7' },
  warnBg: { backgroundColor: '#fef3c7' },
  statusTitle: { fontSize: 16, fontWeight: '700' },
  okText: { color: '#166534' },
  warnText: { color: '#92400e' },
  statusMessage: { fontSize: 13, color: '#374151', marginTop: 4 },
  statusMeta: { fontSize: 12, color: '#6b7280', marginTop: 6 },

  // Expected census card
  infoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  infoLabel: { fontSize: 11, color: '#6b7280' },
  infoValue: { fontSize: 18, fontWeight: '700', color: '#111827', marginTop: 4 },

  // Section heading and empty message
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6b7280',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 6,
  },
  muted: { color: '#6b7280', fontSize: 14 },
});