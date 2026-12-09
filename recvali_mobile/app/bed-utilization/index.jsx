import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    View,
    Text,
    TextInput,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    Modal,
    Pressable,
    KeyboardAvoidingView,
    Platform,
    RefreshControl,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import {
    AuthError,
    getWards,
    getRecords,
    getRecord,
    getOpeningCensus,
    getFindings,
    createRecord,
    updateRecord,
} from '../../service/bedUtilization';
import NavBar from '../../components/NavBar';
import StatCard from '../../components/StatCard';
import WardPicker from '../../components/WardPicker';

/* ================= Helpers ================= */

const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => fmt(new Date());

const NUMBER_FIELDS = [
    ['opening_census', 'Opening census'],
    ['occupied_beds', 'Occupied beds'],
    ['admissions', 'Admissions'],
    ['discharges', 'Discharges'],
    ['deaths', 'Deaths'],
    ['transfers_in', 'Transfers in'],
    ['transfers_out', 'Transfers out'],
];

const rateColor = (rate) => (rate > 100 ? '#b91c1c' : rate > 85 ? '#b45309' : '#163d33');

const sourceText = (source) =>
    source === 'previous_record'
        ? 'Filled from the previous record'
        : source
            ? `Filled from ${source.replace(/_/g, ' ')}`
            : '';

/* ================= Small UI pieces ================= */

function StatusBadge({ status }) {
    const valid = (status || '').toUpperCase() === 'VALID';
    const label = status ? status.charAt(0).toUpperCase() + status.slice(1).toLowerCase() : '—';
    return (
        <View style={[styles.badge, valid ? styles.badgeOk : styles.badgeWarn]}>
            <Text style={[styles.badgeText, { color: valid ? '#047857' : '#b45309' }]}>{label}</Text>
        </View>
    );
}

function DateField({ value, onChange, max, placeholder = 'Any date', onClear }) {
    const [show, setShow] = useState(false);
    const ios = Platform.OS === 'ios';

    return (
        <>
            <View style={styles.dateRow}>
                <TouchableOpacity style={[styles.input, styles.dateBtn]} onPress={() => setShow(true)}>
                    <Text style={value ? styles.inputText : styles.placeholder}>{value || placeholder}</Text>
                </TouchableOpacity>
                {onClear && value ? (
                    <TouchableOpacity style={styles.clearBtn} onPress={onClear}>
                        <Text style={styles.clearText}>✕</Text>
                    </TouchableOpacity>
                ) : null}
            </View>
            {show && (
                <DateTimePicker
                    value={value ? new Date(`${value}T00:00:00`) : new Date()}
                    mode="date"
                    maximumDate={max}
                    display={ios ? 'inline' : 'default'}
                    onValueChange={(e, d) => {
                        if (e.type === 'set' && d) onChange(fmt(d));
                        setShow(false);
                    }}
                />
            )}
        </>
    );
}

function RecordCard({ record: r, wardName, onPress }) {
    const rate = Math.round(r.daily_occupancy_rate || 0);
    const color = rateColor(rate);

    return (
        <TouchableOpacity style={styles.card} activeOpacity={0.75} onPress={onPress}>
            <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.cardWard} numberOfLines={1}>
                        {wardName}
                    </Text>
                    <Text style={styles.cardMeta}>
                        {r.record_date.slice(0, 10)}  ·  #{r.bed_utilization_id}
                    </Text>
                </View>
                <StatusBadge status={r.validation_status} />
            </View>

            <View style={styles.rateRow}>
                <Text style={styles.rateLabel}>Occupancy</Text>
                <Text style={[styles.rateValue, { color }]}>{rate}%</Text>
            </View>
            <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.min(rate, 100)}%`, backgroundColor: color }]} />
            </View>

            <View style={styles.miniRow}>
                <Mini label="Occupied" value={`${r.occupied_beds}/${r.total_beds_available}`} />
                <Mini label="Vacant" value={r.vacant_beds} />
                <Mini label="Admitted" value={r.admissions} />
                <Mini label="Discharged" value={r.discharges} />
            </View>
        </TouchableOpacity>
    );
}

function Mini({ label, value }) {
    return (
        <View style={styles.mini}>
            <Text style={styles.miniValue}>{value}</Text>
            <Text style={styles.miniLabel}>{label}</Text>
        </View>
    );
}

function Sheet({ title, onClose, children }) {
    return (
        <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <Pressable style={styles.backdrop} onPress={onClose} />
                <View style={styles.sheet}>
                    <View style={styles.grabber} />
                    <View style={styles.sheetHeader}>
                        <Text style={styles.sheetTitle}>{title}</Text>
                        <TouchableOpacity onPress={onClose} hitSlop={12}>
                            <Text style={styles.sheetClose}>✕</Text>
                        </TouchableOpacity>
                    </View>
                    <ScrollView
                        contentContainerStyle={styles.sheetBody}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        {children}
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

/* ================= Record details ================= */

function RecordView({ record: r, wardName, onEdit, loadFindings }) {
    const [warnings, setWarnings] = useState([]);
    const [wLoading, setWLoading] = useState(true);
    const [wError, setWError] = useState('');
    const rate = Math.round(r.daily_occupancy_rate || 0);
    const balanced = r.closing_census_difference === 0;

    useEffect(() => {
        let stale = false;
        setWLoading(true);
        setWError('');
        loadFindings(r.bed_utilization_id)
            .then((m) => !stale && setWarnings(m))
            .catch((e) => !stale && setWError(e.message || 'Unable to load warnings.'))
            .finally(() => !stale && setWLoading(false));
        return () => {
            stale = true;
        };
    }, [r.bed_utilization_id, r.validation_status, loadFindings]);

    return (
        <View>
            <View style={styles.viewHead}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.viewWard}>{wardName}</Text>
                    <Text style={styles.cardMeta}>
                        {r.record_date.slice(0, 10)}  ·  Record #{r.bed_utilization_id}
                    </Text>
                </View>
                <StatusBadge status={r.validation_status} />
            </View>

            {/* Occupancy hero */}
            <View style={styles.occupancyCard}>
                <Text style={styles.occupancyLabel}>Occupancy rate</Text>
                <Text style={[styles.occupancyValue, { color: rateColor(rate) }]}>{rate}%</Text>
                <View style={[styles.track, { marginTop: 10 }]}>
                    <View
                        style={[
                            styles.fill,
                            { width: `${Math.min(rate, 100)}%`, backgroundColor: rateColor(rate) },
                        ]}
                    />
                </View>
                <Text style={styles.occupancyNote}>
                    {r.occupied_beds} of {r.total_beds_available} beds occupied · {r.vacant_beds} vacant
                </Text>
            </View>

            {/* Validation warnings */}
            {(wLoading || warnings.length > 0 || wError) && (
                <>
                    <Text style={styles.sectionTitle}>Validation warnings</Text>
                    {wLoading ? (
                        <ActivityIndicator color="#163d33" style={{ marginVertical: 8 }} />
                    ) : wError ? (
                        <View style={styles.box}>
                            <Text style={styles.emptyText}>{wError}</Text>
                        </View>
                    ) : (
                        warnings.map((m, i) => (
                            <View key={i} style={styles.warning}>
                                <Text style={styles.warningText}>{m}</Text>
                            </View>
                        ))
                    )}
                </>
            )}

            <Text style={styles.sectionTitle}>Patient flow</Text>
            <View style={styles.grid}>
                <StatCard label="Admissions" value={r.admissions} />
                <StatCard label="Discharges" value={r.discharges} />
                <StatCard label="Deaths" value={r.deaths} />
                <StatCard label="Patient days" value={r.patient_days} />
                <StatCard label="Transfers in" value={r.transfers_in} />
                <StatCard label="Transfers out" value={r.transfers_out} />
            </View>

            <Text style={styles.sectionTitle}>Census</Text>
            <View style={styles.grid}>
                <StatCard label="Opening census" value={r.opening_census} />
                <StatCard label="Expected closing" value={r.expected_closing_census} />
            </View>
            <View style={[styles.note, balanced ? styles.noteOk : styles.noteWarn]}>
                <Text style={{ color: balanced ? '#065f46' : '#92400e', fontSize: 13 }}>
                    {balanced
                        ? 'Census matches.'
                        : `Census differs by ${Math.abs(r.closing_census_difference)}. Check this day's entries.`}
                </Text>
            </View>

            {r.remarks ? (
                <>
                    <Text style={styles.sectionTitle}>Remarks</Text>
                    <View style={styles.box}>
                        <Text style={{ color: '#374151' }}>{r.remarks}</Text>
                    </View>
                </>
            ) : null}

            <TouchableOpacity style={[styles.button, styles.buttonFull]} onPress={onEdit}>
                <Text style={styles.buttonText}>Edit record</Text>
            </TouchableOpacity>
        </View>
    );
}

/* ================= Add / edit form ================= */

function RecordForm({ wards, initial, defaultWardId, loadOpening, onSubmit }) {
    // Occupied beds can't change after creation, so editing leaves it out
    const fields = initial ? NUMBER_FIELDS.filter(([k]) => k !== 'occupied_beds') : NUMBER_FIELDS;

    const [f, setF] = useState(() => ({
        ward_id: defaultWardId,
        record_date: today(),
        ...Object.fromEntries(NUMBER_FIELDS.map(([k]) => [k, String(initial?.[k] ?? 0)])),
        remarks: initial?.remarks ?? '',
    }));
    const [saving, setSaving] = useState(false);
    const [err, setErr] = useState('');
    const [fetching, setFetching] = useState(false);
    const [openingNote, setOpeningNote] = useState('');

    const set = (k) => (v) => setF((prev) => ({ ...prev, [k]: v }));

    // When adding, fetch the opening census for the chosen ward and date
    useEffect(() => {
        if (initial || !f.ward_id || !f.record_date) return;
        let stale = false;
        setFetching(true);
        setOpeningNote('');
        loadOpening(f.ward_id, f.record_date)
            .then((res) => {
                if (stale) return;
                setF((prev) => ({ ...prev, opening_census: String(res.opening_census ?? 0) }));
                setOpeningNote(sourceText(res.source));
            })
            .catch(() => !stale && setOpeningNote('Unable to fetch opening census.'))
            .finally(() => !stale && setFetching(false));
        return () => {
            stale = true;
        };
    }, [initial, f.ward_id, f.record_date, loadOpening]);

    const submit = async () => {
        setSaving(true);
        setErr('');
        const numbers = Object.fromEntries(fields.map(([k]) => [k, Number(f[k] || 0)]));
        try {
            await onSubmit(
                initial
                    ? { ...numbers, remarks: f.remarks }
                    : {
                        ward_id: Number(f.ward_id),
                        record_date: f.record_date,
                        ...numbers,
                        remarks: f.remarks,
                    }
            );
        } catch (e) {
            setErr(e.message || 'Unable to save.');
            setSaving(false);
        }
    };

    return (
        <View>
            {!initial && (
                <>
                    <Text style={styles.fieldLabel}>Ward</Text>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
                    >
                        {wards.map((w) => {
                            const active = String(w.ward_id) === String(f.ward_id);
                            return (
                                <TouchableOpacity
                                    key={w.ward_id}
                                    onPress={() => set('ward_id')(String(w.ward_id))}
                                    style={[styles.chip, active && styles.chipActive]}
                                >
                                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                                        {w.ward_name}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>

                    <Text style={styles.fieldLabel}>Date</Text>
                    <DateField
                        value={f.record_date}
                        max={new Date()}
                        onChange={set('record_date')}
                        placeholder="Pick a date"
                    />
                </>
            )}

            <View style={styles.formGrid}>
                {fields.map(([key, label]) => (
                    <View key={key} style={styles.formCell}>
                        <Text style={styles.fieldLabel}>{label}</Text>
                        <TextInput
                            style={styles.input}
                            keyboardType="number-pad"
                            value={f[key]}
                            onChangeText={(v) => set(key)(v.replace(/[^0-9]/g, ''))}
                            selectTextOnFocus
                        />
                        {key === 'opening_census' && !initial && (fetching || openingNote) ? (
                            <Text style={styles.hint}>{fetching ? 'Fetching…' : openingNote}</Text>
                        ) : null}
                    </View>
                ))}
            </View>

            <Text style={styles.fieldLabel}>Remarks (optional)</Text>
            <TextInput
                style={[styles.input, { height: 84, textAlignVertical: 'top' }]}
                multiline
                value={f.remarks}
                onChangeText={set('remarks')}
            />

            {err ? <Text style={[styles.errorText, { marginTop: 12 }]}>{err}</Text> : null}

            <TouchableOpacity
                style={[styles.button, styles.buttonFull, (saving || fetching) && styles.buttonDisabled]}
                onPress={submit}
                disabled={saving || fetching}
            >
                {saving ? (
                    <ActivityIndicator color="#ffffff" />
                ) : (
                    <Text style={styles.buttonText}>{initial ? 'Save changes' : 'Save record'}</Text>
                )}
            </TouchableOpacity>
        </View>
    );
}

/* ================= Screen ================= */

export default function BedUtilizationScreen() {
    const router = useRouter();
    const { token, isAuthenticated } = useAuth();

    const [wards, setWards] = useState([]);
    const [records, setRecords] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const [wardId, setWardId] = useState(null); // null = all wards
    const [date, setDate] = useState('');
    const [searchId, setSearchId] = useState('');
    const [searchError, setSearchError] = useState('');
    const [sheet, setSheet] = useState(null); // { type: 'add' | 'edit' | 'view', record? }

    // Wraps every API call: bounce to login on an expired session
    const call = useCallback(
        (fn, ...args) =>
            fn(token, ...args).catch((err) => {
                if (err instanceof AuthError) router.replace('/auth/login');
                throw err;
            }),
        [token, router]
    );

    const loadAll = useCallback(async () => {
        setError('');
        let wardList = [];
        try {
            wardList = await call(getWards);
            setWards(wardList);
        } catch {
            // Records can still load; ward names fall back to "Ward {id}"
        }
        try {
            setRecords(await call(getRecords, wardList));
        } catch (err) {
            setError(err.message || 'Unable to load records.');
        }
    }, [call]);

    useEffect(() => {
        if (!isAuthenticated) {
            router.replace('/auth/login');
            return;
        }
        setLoading(true);
        loadAll().finally(() => setLoading(false));
    }, [isAuthenticated, loadAll, router]);

    const onRefresh = async () => {
        setRefreshing(true);
        await loadAll();
        setRefreshing(false);
    };

    // The WardPicker uses { id, name }, the API uses { ward_id, ward_name }
    const wardOptions = useMemo(
        () => wards.map((w) => ({ id: w.ward_id, name: w.ward_name })),
        [wards]
    );
    const wardName = useCallback(
        (id) => wards.find((w) => w.ward_id === id)?.ward_name ?? `Ward ${id}`,
        [wards]
    );

    const visible = useMemo(
        () =>
            records
                .filter(
                    (r) =>
                        (wardId === null || r.ward_id === wardId) &&
                        (!date || r.record_date.slice(0, 10) === date)
                )
                .sort(
                    (a, b) =>
                        b.record_date.localeCompare(a.record_date) ||
                        b.bed_utilization_id - a.bed_utilization_id
                ),
        [records, wardId, date]
    );

    const avgRate = visible.length
        ? Math.round(
            visible.reduce((sum, r) => sum + (r.daily_occupancy_rate || 0), 0) / visible.length
        )
        : null;

    const search = async () => {
        const id = searchId.trim();
        if (!id) return;
        setSearchError('');
        try {
            setSheet({ type: 'view', record: await call(getRecord, id) });
        } catch (err) {
            if (!(err instanceof AuthError)) setSearchError(err.message || 'Record not found.');
        }
    };

    const loadFindings = useCallback((id) => call(getFindings, id), [call]);
    const loadOpening = useCallback((w, d) => call(getOpeningCensus, w, d), [call]);

    // After saving, show the saved record straight away
    const saveRecord = async (body) => {
        const saved =
            sheet?.type === 'edit'
                ? await call(updateRecord, sheet.record.bed_utilization_id, body)
                : await call(createRecord, body);
        await loadAll().catch(() => undefined);
        setSheet(saved?.bed_utilization_id ? { type: 'view', record: saved } : null);
    };

    const closeSheet = () => setSheet(null);

    return (
        <View style={styles.screen}>
            <NavBar title="Bed utilization" />

            <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#163d33" />
                }
            >
                <Text style={styles.greeting}>Daily records</Text>
                <Text style={styles.subtitle}>
                    Search by ID, filter by ward or date, or add a new record.
                </Text>

                {/* Search */}
                <View style={styles.searchRow}>
                    <TextInput
                        style={[styles.input, styles.searchInput]}
                        placeholder="Search by record ID"
                        placeholderTextColor="#9ca3af"
                        keyboardType="number-pad"
                        value={searchId}
                        onChangeText={(v) => {
                            setSearchId(v.replace(/[^0-9]/g, ''));
                            setSearchError('');
                        }}
                        onSubmitEditing={search}
                        returnKeyType="search"
                    />
                    <TouchableOpacity style={styles.searchBtn} onPress={search}>
                        <Text style={styles.buttonText}>Find</Text>
                    </TouchableOpacity>
                </View>
                {searchError ? <Text style={styles.errorText}>{searchError}</Text> : null}

                {/* Filters */}
                <Text style={styles.filterLabel}>Ward</Text>
                <View style={styles.filter}>
                    <WardPicker wards={wardOptions} selectedId={wardId} onSelect={setWardId} />
                </View>

                <Text style={styles.filterLabel}>Date</Text>
                <View style={styles.filter}>
                    <DateField
                        value={date}
                        max={new Date()}
                        onChange={setDate}
                        onClear={() => setDate('')}
                    />
                </View>

                {/* Records */}
                {loading ? (
                    <ActivityIndicator size="large" color="#163d33" style={{ marginTop: 40 }} />
                ) : error ? (
                    <View style={styles.box}>
                        <Text style={styles.errorText}>{error}</Text>
                        <TouchableOpacity style={styles.button} onPress={loadAll}>
                            <Text style={styles.buttonText}>Retry</Text>
                        </TouchableOpacity>
                    </View>
                ) : visible.length === 0 ? (
                    <View style={styles.box}>
                        <Text style={styles.emptyText}>
                            {records.length === 0
                                ? 'No records yet. Tap “Add record” to create the first one.'
                                : 'No records match these filters. Try another ward or date.'}
                        </Text>
                    </View>
                ) : (
                    <>
                        <View style={styles.hero}>
                            <Text style={styles.heroLabel}>Average occupancy</Text>
                            <Text style={styles.heroValue}>{avgRate}%</Text>
                            <Text style={styles.heroNote}>
                                Across {visible.length} record{visible.length === 1 ? '' : 's'}
                            </Text>
                        </View>

                        <Text style={styles.sectionTitle}>
                            {visible.length} {visible.length === 1 ? 'RECORD' : 'RECORDS'}
                        </Text>
                        {visible.map((r) => (
                            <RecordCard
                                key={r.bed_utilization_id}
                                record={r}
                                wardName={wardName(r.ward_id)}
                                onPress={() => setSheet({ type: 'view', record: r })}
                            />
                        ))}
                    </>
                )}
            </ScrollView>

            {/* Floating add button */}
            <TouchableOpacity style={styles.fab} onPress={() => setSheet({ type: 'add' })}>
                <Text style={styles.fabPlus}>+</Text>
                <Text style={styles.fabText}>Add record</Text>
            </TouchableOpacity>

            {/* Sheet: view / add / edit */}
            {sheet && (
                <Sheet
                    title={
                        sheet.type === 'add'
                            ? 'Add daily record'
                            : sheet.type === 'edit'
                                ? 'Edit record'
                                : 'Record details'
                    }
                    onClose={closeSheet}
                >
                    {sheet.type === 'view' ? (
                        <RecordView
                            record={sheet.record}
                            wardName={wardName(sheet.record.ward_id)}
                            onEdit={() => setSheet({ type: 'edit', record: sheet.record })}
                            loadFindings={loadFindings}
                        />
                    ) : (
                        <RecordForm
                            wards={wards}
                            initial={sheet.type === 'edit' ? sheet.record : undefined}
                            defaultWardId={
                                wardId !== null ? String(wardId) : wards[0] ? String(wards[0].ward_id) : ''
                            }
                            loadOpening={loadOpening}
                            onSubmit={saveRecord}
                        />
                    )}
                </Sheet>
            )}
        </View>
    );
}

/* ================= Styles ================= */

const GREEN = '#163d33';

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#f2f4f1' },
    content: { padding: 16, paddingBottom: 110 },

    greeting: { fontSize: 22, fontWeight: '700', color: '#111827' },
    subtitle: { fontSize: 13, color: '#6b7280', marginTop: 2, marginBottom: 18 },

    // Search
    searchRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
    searchInput: { flex: 1, marginTop: 0 },
    searchBtn: {
        backgroundColor: GREEN,
        borderRadius: 10,
        paddingHorizontal: 18,
        justifyContent: 'center',
    },

    // Filters
    filterLabel: { fontSize: 12, color: '#6b7280', marginBottom: 6 },
    filter: { marginBottom: 16 },

    sectionTitle: {
        fontSize: 12,
        fontWeight: '600',
        color: '#6b7280',
        letterSpacing: 0.5,
        marginTop: 20,
        marginBottom: 10,
    },

    // Dark summary card
    hero: {
        backgroundColor: GREEN,
        borderRadius: 16,
        padding: 20,
        marginTop: 4,
    },
    heroLabel: { fontSize: 13, color: '#a7c4b8' },
    heroValue: { fontSize: 40, fontWeight: '700', color: '#ffffff', marginTop: 4 },
    heroNote: { fontSize: 12, color: '#a7c4b8', marginTop: 6 },

    // Record cards
    card: {
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
    },
    cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    cardWard: { fontSize: 16, fontWeight: '700', color: '#111827' },
    cardMeta: { fontSize: 12, color: '#9ca3af', marginTop: 2 },
    rateRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        marginTop: 14,
        marginBottom: 6,
    },
    rateLabel: { fontSize: 12, color: '#6b7280' },
    rateValue: { fontSize: 20, fontWeight: '700' },
    track: { height: 6, borderRadius: 3, backgroundColor: '#e5e7eb', overflow: 'hidden' },
    fill: { height: 6, borderRadius: 3 },
    miniRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 14,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f3f4f6',
    },
    mini: { alignItems: 'flex-start', flex: 1 },
    miniValue: { fontSize: 15, fontWeight: '600', color: '#111827' },
    miniLabel: { fontSize: 11, color: '#9ca3af', marginTop: 2 },

    // Badge
    badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
    badgeOk: { backgroundColor: '#ecfdf5', borderColor: '#a7f3d0' },
    badgeWarn: { backgroundColor: '#fffbeb', borderColor: '#fde68a' },
    badgeText: { fontSize: 11, fontWeight: '600' },

    // Inputs
    input: {
        backgroundColor: '#ffffff',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: '#e5e7eb',
        paddingHorizontal: 12,
        paddingVertical: 12,
        fontSize: 14,
        color: '#111827',
        marginTop: 4,
    },
    inputText: { fontSize: 14, color: '#111827' },
    placeholder: { fontSize: 14, color: '#9ca3af' },
    fieldLabel: { fontSize: 12, color: '#6b7280', marginTop: 14 },
    hint: { fontSize: 11, color: '#9ca3af', marginTop: 4 },
    dateRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    dateBtn: { flex: 1, marginTop: 0 },
    clearBtn: {
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    clearText: { color: '#9ca3af' },

    // Form
    formGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
    formCell: { width: '48%' },
    chip: {
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 999,
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#e5e7eb',
        marginTop: 6,
    },
    chipActive: { backgroundColor: GREEN, borderColor: GREEN },
    chipText: { fontSize: 13, color: '#374151' },
    chipTextActive: { color: '#ffffff', fontWeight: '600' },

    // Sheet
    backdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 20, 0.5)' },
    sheet: {
        backgroundColor: '#f2f4f1',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        maxHeight: '90%',
    },
    grabber: {
        alignSelf: 'center',
        width: 40,
        height: 4,
        borderRadius: 2,
        backgroundColor: '#d1d5db',
        marginTop: 10,
    },
    sheetHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 14,
    },
    sheetTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
    sheetClose: { fontSize: 18, color: '#6b7280' },
    sheetBody: { paddingHorizontal: 16, paddingBottom: 40 },

    // Record view
    viewHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 14 },
    viewWard: { fontSize: 18, fontWeight: '700', color: '#111827' },
    occupancyCard: { backgroundColor: '#ffffff', borderRadius: 16, padding: 18 },
    occupancyLabel: { fontSize: 13, color: '#6b7280' },
    occupancyValue: { fontSize: 36, fontWeight: '700', marginTop: 4 },
    occupancyNote: { fontSize: 12, color: '#9ca3af', marginTop: 8 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
    warning: {
        backgroundColor: '#fffbeb',
        borderWidth: 1,
        borderColor: '#fde68a',
        borderRadius: 12,
        padding: 12,
        marginBottom: 8,
    },
    warningText: { color: '#92400e', fontSize: 13 },
    note: { borderRadius: 12, padding: 12, marginTop: 4 },
    noteOk: { backgroundColor: '#ecfdf5' },
    noteWarn: { backgroundColor: '#fffbeb' },

    // Messages & buttons
    box: { backgroundColor: '#ffffff', borderRadius: 14, padding: 16 },
    errorText: { color: '#b91c1c', marginBottom: 12 },
    emptyText: { color: '#374151' },
    button: {
        alignSelf: 'flex-start',
        backgroundColor: GREEN,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 8,
        minWidth: 120,
        alignItems: 'center',
    },
    buttonFull: { alignSelf: 'stretch', marginTop: 24, paddingVertical: 14, borderRadius: 12 },
    buttonDisabled: { opacity: 0.6 },
    buttonText: { color: '#ffffff', fontWeight: '600' },

    // Floating action button
    fab: {
        position: 'absolute',
        right: 16,
        bottom: 24,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: GREEN,
        paddingHorizontal: 20,
        paddingVertical: 14,
        borderRadius: 999,
        elevation: 6,
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
    },
    fabPlus: { color: '#ffffff', fontSize: 20, lineHeight: 22 },
    fabText: { color: '#ffffff', fontWeight: '600' },
});