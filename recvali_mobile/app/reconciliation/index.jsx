// app/reconciliation/index.jsx
// "Reconcile a day" page.
// The user picks a ward and a date, and the page shows whether that ward's
// bed utilization matches its inpatient statements, with a comparison table.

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
  getDailyReconciliation,
  normalizeReconciliation,
} from '../../service/reconciliation';
import { formatIsoDate } from '../../components/DateField';
import NavBar from '../../components/NavBar';
import SelectField from '../../components/SelectField';
import DateField from '../../components/DateField';
import ComparisonTable from '../../components/ComparisonTable';

export default function ReconciliationScreen() {
  const router = useRouter();
  const { token, isAuthenticated } = useAuth();

  // Form values
  const [wards, setWards] = useState([]);
  const [wardId, setWardId] = useState('');                     // '' until a ward is chosen
  const [date, setDate] = useState(formatIsoDate(new Date())); // today by default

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

  // Dropdown options: a placeholder first, then each ward
  const wardOptions = [
    { value: '', label: 'Select ward' },
    ...wards.map((w) => ({ value: w.id, label: w.name })),
  ];

  // The ward currently chosen, used for the result labels
  const selectedWard = wards.find((w) => w.id === Number(wardId));

  // Ask the backend for the reconciliation of the chosen ward and date
  const handleReconcile = async () => {
    if (wardId === '') {
      setError('Please select a ward.');
      return;
    }
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await getDailyReconciliation({
        wardId: Number(wardId),
        date,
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
      <NavBar title="Reconciliation" />

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.heading}>Reconcile a day</Text>
        <Text style={styles.subtitle}>
          Check a ward's bed utilization record against its inpatient statements.
        </Text>

        {/* Form: ward, date and the reconcile button */}
        <View style={styles.card}>
          <SelectField
            label="Ward"
            options={wardOptions}
            value={wardId}
            onChange={setWardId}
          />
          <DateField label="Record date" value={date} onChange={setDate} />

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

        {/* Result: status, key numbers, then the comparison table */}
        {result && (
          <>
            {/* Green when the records match, amber when they do not */}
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
              <Text style={styles.statusMessage}>
                {result.message ||
                  (result.isReconciled
                    ? 'Records reconcile successfully.'
                    : 'Records do not match.')}
              </Text>
            </View>

            {/* Key numbers side by side */}
            <View style={styles.infoRow}>
              <View style={styles.infoCard}>
                <Text style={styles.infoLabel}>Expected closing census</Text>
                <Text style={styles.infoValue}>{result.expectedClosingCensus ?? '—'}</Text>
              </View>
              <View style={styles.infoCard}>
                <Text style={styles.infoLabel}>Record date</Text>
                <Text style={styles.infoValue}>{date}</Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>
              Comparison{selectedWard ? ` · ${selectedWard.name}` : ''}
            </Text>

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

  // Key numbers in a row
  infoRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  infoCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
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
  },
  muted: { color: '#6b7280', fontSize: 14 },
});