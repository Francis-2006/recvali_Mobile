// app/inpatient-statements/index.jsx
// Inpatient statements page:
//  - summary cards: total, currently admitted, closed
//  - filters: statement ID, search, patient ID, ward, admission date, date added
//  - paged list of statement cards (tap one to open its details)
//  - "New statement" button opens the add form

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
import {
  getStatementsPage,
  getAllStatements,
  createStatement,
} from '../../service/inpatient';
import { getWardsList } from '../../service/wards';
import NavBar from '../../components/NavBar';
import SelectField from '../../components/SelectField';
import DateField from '../../components/DateField';
import FormField from '../../components/FormField';
import StatementCard from '../../components/StatementCard';
import StatementFormModal from '../../components/StatementFormModal';
import StatementDetailModal from '../../components/StatementDetailModal';

// Statements shown per page
const PAGE_SIZE = 5;

// Empty filter values. Empty values are not sent to the server
const EMPTY_FILTERS = {
  statement_id: '',
  search: '',
  patient_id: '',
  ward_id: '',
  admission_date: '',
  created_date: '', // "date added"
};

/**
 * Get the id of a statement, whichever name the API uses.
 */
function getStatementId(statement) {
  return statement.inpatient_statement_id ?? statement.statement_id;
}

/**
 * Small white card with a label and a number.
 */
function SummaryCard({ label, value }) {
  return (
    <View style={styles.summaryCard}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
    </View>
  );
}

export default function InpatientStatementsScreen() {
  const router = useRouter();
  const { token, isAuthenticated } = useAuth();

  // Statements on the current page
  const [statements, setStatements] = useState([]);
  const [total, setTotal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Current page number
  const [page, setPage] = useState(1);

  // Filters. "draft" holds what the user is typing,
  // "applied" holds the filters the list is using
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [applied, setApplied] = useState(EMPTY_FILTERS);

  // Dropdown options and summary numbers
  const [wards, setWards] = useState([]);
  const [summary, setSummary] = useState({ total: 0, admitted: 0, closed: 0 });

  // Popups and their state
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [selectedId, setSelectedId] = useState(null); // statement open in the detail popup

  // Load one page of statements using the applied filters
  const loadPage = useCallback(
    async (pageToLoad, filters) => {
      setLoading(true);
      setError('');
      try {
        const { items, total: count } = await getStatementsPage({
          page: pageToLoad,
          pageSize: PAGE_SIZE,
          filters,
          token,
        });
        setStatements(items);
        setTotal(count);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  // Load all statements to calculate the summary cards
  const loadSummary = useCallback(async () => {
    try {
      const all = await getAllStatements(token);
      const admitted = all.filter((s) => s.outcome === 'Still Admitted').length;
      setSummary({
        total: all.length,
        admitted,
        closed: all.length - admitted,
      });
    } catch {
      // The summary is secondary, so keep the last numbers if this fails
    }
  }, [token]);

  // Load the ward list for the dropdowns
  const loadWards = useCallback(async () => {
    try {
      const list = await getWardsList(token);
      setWards(
        list.map((w) => {
          const id = w.id ?? w.ward_id;
          return { id, name: w.name ?? w.ward_name ?? `Ward ${id}` };
        })
      );
    } catch {
      setWards([]); // the page still works, just without ward names
    }
  }, [token]);

  // Send signed-out users to login. Otherwise load the wards and summary once
  useEffect(() => {
    if (!isAuthenticated) {
      router.replace('/auth/login');
      return;
    }
    loadWards();
    loadSummary();
  }, [isAuthenticated, loadWards, loadSummary, router]);

  // Load the list whenever the page number or the applied filters change
  useEffect(() => {
    if (isAuthenticated) loadPage(page, applied);
  }, [isAuthenticated, page, applied, loadPage]);

  // Update one field of the draft filters
  const setDraftField = (key) => (value) =>
    setDraft((prev) => ({ ...prev, [key]: value }));

  // Apply the typed filters, starting again from page 1
  const applyFilters = () => {
    setPage(1);
    setApplied(draft);
  };

  // Reset every filter back to empty
  const clearFilters = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };

  // Save a new statement, then refresh the list and the summary
  const handleCreate = async (payload) => {
    setSaving(true);
    setSaveError('');
    try {
      await createStatement({ payload, token });
      setShowAdd(false);
      await Promise.all([loadPage(page, applied), loadSummary()]);
    } catch (err) {
      setSaveError(err.message); // keep the form open so the user can fix it
    } finally {
      setSaving(false);
    }
  };

  // Called after the detail popup saves a change
  const handleChanged = () => {
    loadPage(page, applied);
    loadSummary();
  };

  // Ward dropdown options: "All wards" first, then each ward
  const wardOptions = [
    { value: '', label: 'All wards' },
    ...wards.map((w) => ({ value: w.id, label: w.name })),
  ];

  // Paging: total pages when the server sent a total, otherwise guess from the page size
  const totalPages = total !== null ? Math.max(1, Math.ceil(total / PAGE_SIZE)) : null;
  const hasNext = totalPages !== null ? page < totalPages : statements.length === PAGE_SIZE;

  return (
    <View style={styles.screen}>
      <NavBar title="Inpatient statements" />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Heading and add button */}
        <Text style={styles.heading}>Inpatient statements</Text>
        <Text style={styles.subtitle}>
          Admissions, discharges and outcomes for every inpatient.
        </Text>

        <TouchableOpacity
          style={styles.newButton}
          onPress={() => {
            setSaveError('');
            setShowAdd(true);
          }}
        >
          <Text style={styles.newButtonText}>+ New statement</Text>
        </TouchableOpacity>

        {/* Summary cards */}
        <View style={styles.summaryRow}>
          <SummaryCard label="Statements" value={summary.total} />
          <SummaryCard label="Currently admitted" value={summary.admitted} />
          <SummaryCard label="Closed" value={summary.closed} />
        </View>

        {/* Filter panel */}
        <View style={styles.filterBox}>
          <FormField
            label="Find by statement ID"
            value={draft.statement_id}
            onChangeText={setDraftField('statement_id')}
            keyboardType="number-pad"
          />
          <FormField
            label="Search (patient name or condition)"
            value={draft.search}
            onChangeText={setDraftField('search')}
          />
          <FormField
            label="Patient ID"
            value={draft.patient_id}
            onChangeText={setDraftField('patient_id')}
            keyboardType="number-pad"
          />
          <SelectField
            label="Ward"
            options={wardOptions}
            value={draft.ward_id}
            onChange={setDraftField('ward_id')}
          />
          <DateField
            label="Admission date"
            value={draft.admission_date}
            onChange={setDraftField('admission_date')}
            optional
          />
          <DateField
            label="Date added"
            value={draft.created_date}
            onChange={setDraftField('created_date')}
            optional
          />

          {/* Apply and clear buttons */}
          <TouchableOpacity style={styles.searchButton} onPress={applyFilters}>
            <Text style={styles.searchText}>Search</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={clearFilters} style={styles.clearButton}>
            <Text style={styles.clearText}>Clear filters</Text>
          </TouchableOpacity>
        </View>

        {/* Result count */}
        {!loading && !error && (
          <Text style={styles.count}>
            {total ?? statements.length} statements found
          </Text>
        )}

        {/* Loading, error, empty, or the statement cards */}
        {loading ? (
          <ActivityIndicator size="large" color="#163d33" style={{ marginTop: 30 }} />
        ) : error ? (
          <View style={styles.box}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={() => loadPage(page, applied)}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : statements.length === 0 ? (
          <View style={styles.box}>
            <Text style={styles.emptyText}>No statements match your filters</Text>
          </View>
        ) : (
          statements.map((statement, index) => (
            <StatementCard
              key={String(getStatementId(statement) ?? index)}
              statement={statement}
              onPress={(item) => setSelectedId(getStatementId(item))}
            />
          ))
        )}

        {/* Previous and Next controls */}
        {!loading && !error && (
          <View style={styles.pager}>
            <TouchableOpacity
              style={[styles.pagerButton, page <= 1 && styles.disabled]}
              disabled={page <= 1}
              onPress={() => setPage(page - 1)}
            >
              <Text style={styles.pagerText}>Previous</Text>
            </TouchableOpacity>

            <Text style={styles.pagerInfo}>
              {totalPages ? `Page ${page} of ${totalPages}` : `Page ${page}`}
            </Text>

            <TouchableOpacity
              style={[styles.pagerButton, !hasNext && styles.disabled]}
              disabled={!hasNext}
              onPress={() => setPage(page + 1)}
            >
              <Text style={styles.pagerText}>Next</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Add form popup */}
      <StatementFormModal
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        onSave={handleCreate}
        saving={saving}
        serverError={saveError}
        wards={wards}
      />

      {/* Details popup: opens when a card is tapped */}
      <StatementDetailModal
        visible={selectedId !== null}
        statementId={selectedId}
        onClose={() => setSelectedId(null)}
        onChanged={handleChanged}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f2f4f1' },
  content: { padding: 16, paddingBottom: 32 },

  // Heading
  heading: { fontSize: 22, fontWeight: '700', color: '#111827' },
  subtitle: { fontSize: 13, color: '#6b7280', marginTop: 2, marginBottom: 14 },

  // Add button
  newButton: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 14,
  },
  newButtonText: { color: '#ffffff', fontWeight: '600', fontSize: 15 },

  // Summary cards in a row
  summaryRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  summaryCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
  },
  summaryLabel: { fontSize: 11, color: '#6b7280' },
  summaryValue: { fontSize: 24, fontWeight: '700', color: '#111827', marginTop: 4 },

  // Filter panel
  filterBox: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  searchButton: {
    backgroundColor: '#0f172a',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  searchText: { color: '#ffffff', fontWeight: '600', fontSize: 14 },
  clearButton: { alignItems: 'center', paddingVertical: 10 },
  clearText: { color: '#6b7280', fontSize: 13 },

  // Result count
  count: { fontSize: 12, color: '#6b7280', marginBottom: 8 },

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

  // Previous / Next row
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  pagerButton: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  pagerText: { color: '#ffffff', fontWeight: '600', fontSize: 13 },
  pagerInfo: { fontSize: 13, color: '#374151' },
  disabled: { opacity: 0.4 },
});