import { useCallback, useEffect, useState } from 'react';
import {
    View,
    Text,
    TextInput,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    ActivityIndicator,
    Platform,
    RefreshControl,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { AuthError } from '../../service/bedUtilization';
import { getFindings, validateSingle, validateBatch } from '../../service/dataQuality';
import NavBar from '../../components/NavBar';

/* ================= Config ================= */

const ACTIONS = [
    { key: 'findings', label: 'Findings', hint: 'Browse and filter data quality findings.' },
    { key: 'patient', label: 'Patient', hint: 'Validate a single patient record.' },
    { key: 'inpatient', label: 'Inpatient', hint: 'Validate a single inpatient statement.' },
    { key: 'bed', label: 'Bed utilization', hint: 'Validate a single bed utilization record.' },
    { key: 'batch', label: 'Batch', hint: 'Validate many records at once by type, IDs and date range.' },
];

const SINGLE_LABELS = {
    patient: 'Patient record ID',
    inpatient: 'Inpatient statement ID',
    bed: 'Bed utilization record ID',
};

const RECORD_TYPES = [
    { value: 'patient', label: 'Patient' },
    { value: 'inpatient_statement', label: 'Inpatient statement' },
    { value: 'bed_utilization', label: 'Bed utilization' },
];

const SEVERITIES = ['critical', 'high', 'medium', 'low'];
const FINDING_STATUSES = ['open', 'resolved'];
const PAGE_SIZES = [10, 25, 50];

const EMPTY_FILTERS = {
    facility_id: '',
    record_type: '',
    record_id: '',
    rule_id: '',
    severity: '',
    status: '',
};

/* ================= Helpers ================= */

const pad = (n) => String(n).padStart(2, '0');
const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const fmtDate = (v) => (v ? new Date(v).toLocaleString() : '—');

const label = (v) => (v ? String(v).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '—');

const show = (v) =>
    v == null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v);

// Scores may arrive as 0–1 or 0–100
const pct = (v) => {
    const n = Number(v) || 0;
    return Math.round(n <= 1 ? n * 100 : n);
};

const scoreColor = (p) => (p >= 90 ? '#059669' : p >= 70 ? '#d97706' : '#e11d48');

const severityTone = (s) => {
    const v = (s || '').toLowerCase();
    if (['critical', 'high', 'error'].includes(v)) return 'bad';
    if (['medium', 'warning', 'warn'].includes(v)) return 'warn';
    return 'neutral';
};

const statusTone = (s) => {
    const v = (s || '').toLowerCase();
    if (['passed', 'pass', 'resolved', 'valid', 'completed', 'success'].includes(v)) return 'good';
    if (['failed', 'fail', 'open', 'invalid', 'error'].includes(v)) return 'bad';
    if (['warning', 'partial', 'in_progress', 'acknowledged'].includes(v)) return 'warn';
    return 'neutral';
};

const isRun = (x) => !!x && typeof x === 'object' && 'run_id' in x && 'overall_score' in x;

/* ================= Small UI pieces ================= */

const TONES = {
    good: { bg: '#ecfdf5', border: '#a7f3d0', text: '#047857' },
    warn: { bg: '#fffbeb', border: '#fde68a', text: '#b45309' },
    bad: { bg: '#fff1f2', border: '#fecdd3', text: '#be123c' },
    neutral: { bg: '#f1f5f9', border: '#e2e8f0', text: '#475569' },
};

function Badge({ text, tone }) {
    const t = TONES[tone];
    return (
        <View style={[styles.badge, { backgroundColor: t.bg, borderColor: t.border }]}>
            <Text style={[styles.badgeText, { color: t.text }]}>{label(text)}</Text>
        </View>
    );
}

function Chips({ options, value, onChange, allLabel }) {
    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
            keyboardShouldPersistTaps="handled"
        >
            {allLabel ? (
                <TouchableOpacity
                    onPress={() => onChange('')}
                    style={[styles.chip, value === '' && styles.chipActive]}
                >
                    <Text style={[styles.chipText, value === '' && styles.chipTextActive]}>{allLabel}</Text>
                </TouchableOpacity>
            ) : null}
            {options.map((o) => {
                const active = value === o.value;
                return (
                    <TouchableOpacity
                        key={o.value}
                        onPress={() => onChange(o.value)}
                        style={[styles.chip, active && styles.chipActive]}
                    >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{o.label}</Text>
                    </TouchableOpacity>
                );
            })}
        </ScrollView>
    );
}

function DateField({ value, onChange, max, placeholder = 'Any date', onClear }) {
    const [open, setOpen] = useState(false);
    const ios = Platform.OS === 'ios';

    return (
        <>
            <View style={styles.dateRow}>
                <TouchableOpacity style={[styles.input, styles.dateBtn]} onPress={() => setOpen(true)}>
                    <Text style={value ? styles.inputText : styles.placeholder}>{value || placeholder}</Text>
                </TouchableOpacity>
                {onClear && value ? (
                    <TouchableOpacity style={styles.clearBtn} onPress={onClear}>
                        <Text style={styles.clearText}>✕</Text>
                    </TouchableOpacity>
                ) : null}
            </View>
            {open && (
                <DateTimePicker
                    value={value ? new Date(`${value}T00:00:00`) : new Date()}
                    mode="date"
                    maximumDate={max}
                    display={ios ? 'inline' : 'default'}
                    onValueChange={(e, d) => {
                        if (e.type === 'set' && d) onChange(fmt(d));
                        setOpen(false);
                    }}
                />
            )}
        </>
    );
}

function ScoreTile({ name, value, wide }) {
    const p = pct(value);
    const color = scoreColor(p);
    return (
        <View style={[styles.scoreTile, wide && { width: '100%' }]}>
            <Text style={styles.scoreName}>{name}</Text>
            <Text style={[styles.scoreValue, { color }]}>{p}%</Text>
            <View style={styles.track}>
                <View style={[styles.fill, { width: `${Math.min(p, 100)}%`, backgroundColor: color }]} />
            </View>
        </View>
    );
}

function Count({ name, value, color }) {
    return (
        <View style={styles.count}>
            <Text style={[styles.countValue, color && { color }]}>{value ?? 0}</Text>
            <Text style={styles.countLabel}>{name}</Text>
        </View>
    );
}

function Banner({ children, tone = 'bad' }) {
    const t = TONES[tone === 'good' ? 'good' : 'bad'];
    return (
        <View style={[styles.banner, { backgroundColor: t.bg, borderColor: t.border }]}>
            <Text style={{ color: t.text, fontSize: 13 }}>{children}</Text>
        </View>
    );
}

function Skeleton() {
    return (
        <View style={[styles.box, { alignItems: 'center', paddingVertical: 40 }]}>
            <ActivityIndicator color={GREEN} />
        </View>
    );
}

/* ================= Findings ================= */

function ExpectedActual({ f }) {
    if (!f.expected_value && !f.actual_value) return null;
    return (
        <View style={styles.eaRow}>
            <View style={{ flex: 1 }}>
                <Text style={styles.eaLabel}>Expected</Text>
                <Text style={styles.eaValue}>{show(f.expected_value)}</Text>
            </View>
            <View style={{ flex: 1 }}>
                <Text style={styles.eaLabel}>Actual</Text>
                <Text style={styles.eaValue}>{show(f.actual_value)}</Text>
            </View>
        </View>
    );
}

// Used inside a validation run (compact)
function FindingItem({ f }) {
    return (
        <View style={styles.finding}>
            <View style={styles.wrapRow}>
                <Badge text={f.severity} tone={severityTone(f.severity)} />
                {f.field_name ? (
                    <View style={styles.fieldTag}>
                        <Text style={styles.fieldTagText}>{f.field_name}</Text>
                    </View>
                ) : null}
                {f.rule_id !== undefined ? <Text style={styles.faint}>Rule #{f.rule_id}</Text> : null}
            </View>
            {f.message ? <Text style={styles.findingMsg}>{f.message}</Text> : null}
            <ExpectedActual f={f} />
        </View>
    );
}

// Used in the findings list (full)
function FindingCard({ f }) {
    return (
        <View style={styles.card}>
            <View style={styles.wrapRow}>
                <Badge text={f.severity} tone={severityTone(f.severity)} />
                <Badge text={f.status} tone={statusTone(f.status)} />
                <Text style={styles.faint}>#{f.finding_id}</Text>
            </View>
            <Text style={styles.findingMsg}>{f.message || '—'}</Text>
            <Text style={styles.cardMeta}>
                {label(f.record_type)} #{f.record_id}
                {f.field_name ? `  ·  ${f.field_name}` : ''}
                {f.rule_id !== undefined ? `  ·  Rule #${f.rule_id}` : ''}
            </Text>
            <ExpectedActual f={f} />
            <Text style={[styles.faint, { marginTop: 8 }]}>Last seen {fmtDate(f.last_detected_at)}</Text>
            {f.resolution_notes ? (
                <View style={styles.resolution}>
                    <Text style={styles.resolutionText}>{f.resolution_notes}</Text>
                </View>
            ) : null}
        </View>
    );
}

function FindingsPanel({ call, reloadKey, onSettled }) {
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [skip, setSkip] = useState(0);
    const [limit, setLimit] = useState(10);

    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let stale = false;
        // Small delay so typing in a text filter doesn't fire a request per keystroke
        const timer = setTimeout(async () => {
            setLoading(true);
            setError('');
            try {
                const res = await call(getFindings, filters, skip, limit);
                if (!stale) setData(res);
            } catch (err) {
                if (!stale && !(err instanceof AuthError)) {
                    setError(err.message || 'Unable to load findings.');
                }
            } finally {
                if (!stale) {
                    setLoading(false);
                    onSettled?.();
                }
            }
        }, 300);
        return () => {
            stale = true;
            clearTimeout(timer);
        };
    }, [call, filters, skip, limit, reloadKey, onSettled]);

    const setFilter = (key) => (v) => {
        setFilters((prev) => ({ ...prev, [key]: v }));
        setSkip(0);
    };

    const activeCount = Object.values(filters).filter(Boolean).length;
    const results = data?.results ?? [];
    const total = data?.total ?? 0;
    const from = total === 0 ? 0 : skip + 1;
    const to = Math.min(skip + limit, total);

    return (
        <View>
            {/* Filters */}
            <View style={styles.box}>
                <TouchableOpacity style={styles.filterHead} onPress={() => setFiltersOpen((o) => !o)}>
                    <Text style={styles.filterTitle}>
                        Filters{activeCount ? ` (${activeCount})` : ''}
                    </Text>
                    <Text style={styles.chevron}>{filtersOpen ? '▲' : '▼'}</Text>
                </TouchableOpacity>

                {filtersOpen && (
                    <View>
                        <Text style={styles.fieldLabel}>Record type</Text>
                        <Chips
                            options={RECORD_TYPES}
                            value={filters.record_type}
                            onChange={setFilter('record_type')}
                            allLabel="All"
                        />

                        <Text style={styles.fieldLabel}>Severity</Text>
                        <Chips
                            options={SEVERITIES.map((s) => ({ value: s, label: label(s) }))}
                            value={filters.severity}
                            onChange={setFilter('severity')}
                            allLabel="All"
                        />

                        <Text style={styles.fieldLabel}>Status</Text>
                        <Chips
                            options={FINDING_STATUSES.map((s) => ({ value: s, label: label(s) }))}
                            value={filters.status}
                            onChange={setFilter('status')}
                            allLabel="All"
                        />

                        <View style={styles.formGrid}>
                            <View style={styles.formCell}>
                                <Text style={styles.fieldLabel}>Record ID</Text>
                                <TextInput
                                    style={styles.input}
                                    value={filters.record_id}
                                    onChangeText={setFilter('record_id')}
                                    placeholder="Any"
                                    placeholderTextColor="#9ca3af"
                                    autoCapitalize="none"
                                />
                            </View>
                            <View style={styles.formCell}>
                                <Text style={styles.fieldLabel}>Rule ID</Text>
                                <TextInput
                                    style={styles.input}
                                    value={filters.rule_id}
                                    onChangeText={(v) => setFilter('rule_id')(v.replace(/[^0-9]/g, ''))}
                                    placeholder="Any"
                                    placeholderTextColor="#9ca3af"
                                    keyboardType="number-pad"
                                />
                            </View>
                            <View style={styles.formCell}>
                                <Text style={styles.fieldLabel}>Facility ID</Text>
                                <TextInput
                                    style={styles.input}
                                    value={filters.facility_id}
                                    onChangeText={(v) => setFilter('facility_id')(v.replace(/[^0-9]/g, ''))}
                                    placeholder="Any"
                                    placeholderTextColor="#9ca3af"
                                    keyboardType="number-pad"
                                />
                            </View>
                        </View>
                    </View>
                )}

                <View style={styles.filterActions}>
                    <TouchableOpacity
                        disabled={!activeCount}
                        onPress={() => {
                            setFilters(EMPTY_FILTERS);
                            setSkip(0);
                        }}
                    >
                        <Text style={[styles.linkText, !activeCount && { opacity: 0.35 }]}>Clear filters</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {error ? (
                <View style={[styles.box, { marginTop: 12 }]}>
                    <Text style={styles.boxTitle}>Couldn’t load findings</Text>
                    <Text style={[styles.errorText, { marginTop: 4, marginBottom: 0 }]}>{error}</Text>
                </View>
            ) : null}

            {loading && !data ? (
                <View style={{ marginTop: 12 }}>
                    <Skeleton />
                </View>
            ) : null}

            {!error && data ? (
                <View style={{ opacity: loading ? 0.6 : 1 }}>
                    <View style={styles.listHead}>
                        <Text style={styles.sectionTitleInline}>
                            {total} {total === 1 ? 'FINDING' : 'FINDINGS'}
                        </Text>
                        <View style={styles.pageSizes}>
                            {PAGE_SIZES.map((n) => (
                                <TouchableOpacity
                                    key={n}
                                    onPress={() => {
                                        setLimit(n);
                                        setSkip(0);
                                    }}
                                    style={[styles.sizeBtn, limit === n && styles.sizeBtnActive]}
                                >
                                    <Text style={[styles.sizeText, limit === n && styles.sizeTextActive]}>{n}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    {results.length === 0 ? (
                        <View style={[styles.box, { alignItems: 'center', paddingVertical: 28 }]}>
                            <Text style={styles.boxTitle}>
                                {activeCount ? 'No findings match these filters' : 'No findings yet'}
                            </Text>
                            <Text style={[styles.emptyText, { marginTop: 4, textAlign: 'center', color: '#6b7280' }]}>
                                {activeCount ? 'Try loosening a filter.' : 'Run a validation to generate findings.'}
                            </Text>
                        </View>
                    ) : (
                        <>
                            {results.map((f, i) => (
                                <FindingCard key={f.finding_id ?? i} f={f} />
                            ))}

                            <View style={styles.pager}>
                                <TouchableOpacity
                                    style={[styles.pagerBtn, (skip === 0 || loading) && styles.pagerBtnOff]}
                                    disabled={skip === 0 || loading}
                                    onPress={() => setSkip(Math.max(0, skip - limit))}
                                >
                                    <Text style={styles.pagerText}>Previous</Text>
                                </TouchableOpacity>
                                <Text style={styles.pagerInfo}>
                                    {from}–{to} of {total}
                                </Text>
                                <TouchableOpacity
                                    style={[styles.pagerBtn, (skip + limit >= total || loading) && styles.pagerBtnOff]}
                                    disabled={skip + limit >= total || loading}
                                    onPress={() => setSkip(skip + limit)}
                                >
                                    <Text style={styles.pagerText}>Next</Text>
                                </TouchableOpacity>
                            </View>
                        </>
                    )}
                </View>
            ) : null}
        </View>
    );
}

/* ================= Validation results ================= */

function RunCard({ run }) {
    const findings = Array.isArray(run.findings) ? run.findings : [];
    return (
        <View style={styles.runCard}>
            <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.cardWard}>
                        {label(run.record_type)} · #{run.record_id}
                    </Text>
                    <Text style={styles.cardMeta}>
                        Run #{run.run_id} · {label(run.trigger)} · {fmtDate(run.created_at)}
                    </Text>
                </View>
                <Badge text={run.status} tone={statusTone(run.status)} />
            </View>

            <View style={styles.scoreGrid}>
                <ScoreTile name="Overall" value={run.overall_score} wide />
                <ScoreTile name="Completeness" value={run.completeness_score} />
                <ScoreTile name="Validity" value={run.validity_score} />
                <ScoreTile name="Uniqueness" value={run.uniqueness_score} />
                <ScoreTile name="Consistency" value={run.consistency_score} />
            </View>

            <View style={styles.countRow}>
                <Count name="Checked" value={run.checked_count} />
                <Count name="Passed" value={run.passed_count} color="#059669" />
                <Count name="Failed" value={run.failed_count} color={run.failed_count ? '#e11d48' : undefined} />
                <Count name="N/A" value={run.not_applicable_count} color="#64748b" />
            </View>

            <Text style={styles.sectionTitle}>FINDINGS ({findings.length})</Text>
            {findings.length === 0 ? (
                <Banner tone="good">No findings. All applicable checks passed.</Banner>
            ) : (
                findings.map((f, i) => <FindingItem key={f.finding_id ?? i} f={f} />)
            )}
        </View>
    );
}

// The batch response shape isn't fixed: handle a run, a list of runs, or fall back to raw JSON
function Results({ data }) {
    const list = Array.isArray(data)
        ? data
        : isRun(data)
            ? [data]
            : Array.isArray(data?.runs)
                ? data.runs
                : Array.isArray(data?.results)
                    ? data.results
                    : null;

    if (list && list.length === 0) {
        return (
            <View style={[styles.box, { alignItems: 'center', paddingVertical: 28 }]}>
                <Text style={styles.boxTitle}>No records were checked</Text>
                <Text style={[styles.emptyText, { marginTop: 4, color: '#6b7280' }]}>
                    Nothing matched those IDs or dates.
                </Text>
            </View>
        );
    }

    if (list && list.every(isRun)) {
        return (
            <View>
                {list.length > 1 ? <Text style={styles.subtitle}>{list.length} validation runs</Text> : null}
                {list.map((r) => (
                    <RunCard key={r.run_id} run={r} />
                ))}
            </View>
        );
    }

    return (
        <View style={styles.box}>
            <Text style={styles.boxTitle}>Result</Text>
            <ScrollView horizontal style={styles.raw}>
                <Text style={styles.rawText}>{JSON.stringify(data, null, 2)}</Text>
            </ScrollView>
        </View>
    );
}

/* ================= Single-record validation ================= */

function SingleValidate({ kind, call }) {
    const [recordId, setRecordId] = useState('');
    const [running, setRunning] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);

    const run = async () => {
        const id = recordId.trim();
        if (!id) return;
        setRunning(true);
        setError('');
        setResult(null);
        try {
            setResult(await call(validateSingle, kind, id));
        } catch (err) {
            if (!(err instanceof AuthError)) setError(err.message || 'Validation failed.');
        } finally {
            setRunning(false);
        }
    };

    return (
        <View>
            <View style={styles.box}>
                <Text style={styles.fieldLabelFirst}>{SINGLE_LABELS[kind]}</Text>
                <TextInput
                    style={styles.input}
                    value={recordId}
                    onChangeText={(v) => setRecordId(v.replace(/[^0-9]/g, ''))}
                    placeholder="e.g. 12"
                    placeholderTextColor="#9ca3af"
                    keyboardType="number-pad"
                    returnKeyType="go"
                    onSubmitEditing={run}
                />
                <TouchableOpacity
                    style={[styles.button, styles.buttonFull, (running || !recordId.trim()) && styles.buttonDisabled]}
                    disabled={running || !recordId.trim()}
                    onPress={run}
                >
                    {running ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Run validation</Text>}
                </TouchableOpacity>
            </View>

            {error ? <Banner>{error}</Banner> : null}
            {running ? <Skeleton /> : result ? <Results data={result} /> : null}
        </View>
    );
}

/* ================= Batch validation ================= */

function BatchValidate({ call }) {
    const [facilityId, setFacilityId] = useState('1');
    const [recordType, setRecordType] = useState('patient');
    const [ids, setIds] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [running, setRunning] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState(null);

    const run = async () => {
        setError('');
        setResult(null);

        const recordIds = ids
            .split(/[\s,]+/)
            .filter(Boolean)
            .map(Number);

        if (!facilityId || Number(facilityId) < 1) {
            setError('Enter a valid facility ID.');
            return;
        }
        if (recordIds.some((n) => !Number.isInteger(n) || n < 0)) {
            setError('Record IDs must be whole numbers separated by commas.');
            return;
        }
        if (!recordIds.length && !startDate && !endDate) {
            setError('Enter record IDs, a date range, or both.');
            return;
        }
        if (startDate && endDate && startDate > endDate) {
            setError('The start date must be on or before the end date.');
            return;
        }

        const body = { facility_id: Number(facilityId), record_type: recordType };
        if (recordIds.length) body.record_ids = recordIds;
        if (startDate) body.start_date = startDate;
        if (endDate) body.end_date = endDate;

        setRunning(true);
        try {
            setResult(await call(validateBatch, body));
        } catch (err) {
            if (!(err instanceof AuthError)) setError(err.message || 'Validation failed.');
        } finally {
            setRunning(false);
        }
    };

    return (
        <View>
            <View style={styles.box}>
                <Text style={styles.fieldLabelFirst}>Facility ID</Text>
                <TextInput
                    style={styles.input}
                    value={facilityId}
                    onChangeText={(v) => setFacilityId(v.replace(/[^0-9]/g, ''))}
                    keyboardType="number-pad"
                />

                <Text style={styles.fieldLabel}>Record type</Text>
                <Chips options={RECORD_TYPES} value={recordType} onChange={setRecordType} />

                <Text style={styles.fieldLabel}>Record IDs (optional, comma separated)</Text>
                <TextInput
                    style={styles.input}
                    value={ids}
                    onChangeText={(v) => setIds(v.replace(/[^0-9,\s]/g, ''))}
                    placeholder="e.g. 1, 2, 3"
                    placeholderTextColor="#9ca3af"
                    keyboardType="numbers-and-punctuation"
                />

                <Text style={styles.fieldLabel}>Start date (optional)</Text>
                <DateField
                    value={startDate}
                    max={new Date()}
                    onChange={setStartDate}
                    onClear={() => setStartDate('')}
                />

                <Text style={styles.fieldLabel}>End date (optional)</Text>
                <DateField
                    value={endDate}
                    max={new Date()}
                    onChange={setEndDate}
                    onClear={() => setEndDate('')}
                />

                <TouchableOpacity
                    style={[styles.button, styles.buttonFull, running && styles.buttonDisabled]}
                    disabled={running}
                    onPress={run}
                >
                    {running ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Run batch validation</Text>}
                </TouchableOpacity>
            </View>

            {error ? <Banner>{error}</Banner> : null}
            {running ? <Skeleton /> : result ? <Results data={result} /> : null}
        </View>
    );
}

/* ================= Screen ================= */

export default function DataQualityScreen() {
    const router = useRouter();
    const { token, isAuthenticated } = useAuth();

    const [action, setAction] = useState('findings');
    const [refreshing, setRefreshing] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        if (!isAuthenticated) router.replace('/auth/login');
    }, [isAuthenticated, router]);

    // Wraps every API call: bounce to login on an expired session
    const call = useCallback(
        (fn, ...args) =>
            fn(token, ...args).catch((err) => {
                if (err instanceof AuthError) router.replace('/auth/login');
                throw err;
            }),
        [token, router]
    );

    const onRefresh = () => {
        setRefreshing(true);
        setReloadKey((k) => k + 1);
    };
    const onSettled = useCallback(() => setRefreshing(false), []);

    const current = ACTIONS.find((a) => a.key === action);

    return (
        <View style={styles.screen}>
            <NavBar title="Data quality" />

            <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                refreshControl={
                    action === 'findings' ? (
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={GREEN} />
                    ) : undefined
                }
            >
                <Text style={styles.greeting}>What would you like to do?</Text>
                <Text style={styles.subtitle}>{current.hint}</Text>

                {/* Action picker */}
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
                    style={{ marginBottom: 16, marginHorizontal: -16 }}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={{ width: 8 }} />
                    {ACTIONS.map((a) => {
                        const active = action === a.key;
                        return (
                            <TouchableOpacity
                                key={a.key}
                                onPress={() => setAction(a.key)}
                                style={[styles.tab, active && styles.tabActive]}
                            >
                                <Text style={[styles.tabText, active && styles.tabTextActive]}>{a.label}</Text>
                            </TouchableOpacity>
                        );
                    })}
                    <View style={{ width: 8 }} />
                </ScrollView>

                {/* key remounts the panel so each action starts clean */}
                {action === 'findings' && (
                    <FindingsPanel key="findings" call={call} reloadKey={reloadKey} onSettled={onSettled} />
                )}
                {(action === 'patient' || action === 'inpatient' || action === 'bed') && (
                    <SingleValidate key={action} kind={action} call={call} />
                )}
                {action === 'batch' && <BatchValidate key="batch" call={call} />}
            </ScrollView>
        </View>
    );
}

/* ================= Styles ================= */

const GREEN = '#163d33';

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: '#f2f4f1' },
    content: { padding: 16, paddingBottom: 60 },

    greeting: { fontSize: 22, fontWeight: '700', color: '#111827' },
    subtitle: { fontSize: 13, color: '#6b7280', marginTop: 2, marginBottom: 18 },

    // Action tabs
    tab: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 999,
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#e5e7eb',
    },
    tabActive: { backgroundColor: GREEN, borderColor: GREEN },
    tabText: { fontSize: 13, color: '#374151', fontWeight: '500' },
    tabTextActive: { color: '#ffffff', fontWeight: '600' },

    sectionTitle: {
        fontSize: 12,
        fontWeight: '600',
        color: '#6b7280',
        letterSpacing: 0.5,
        marginTop: 18,
        marginBottom: 10,
    },
    sectionTitleInline: { fontSize: 12, fontWeight: '600', color: '#6b7280', letterSpacing: 0.5 },

    // Containers
    box: { backgroundColor: '#ffffff', borderRadius: 14, padding: 16, marginBottom: 12 },
    boxTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
    card: { backgroundColor: '#ffffff', borderRadius: 16, padding: 16, marginBottom: 12 },
    cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    cardWard: { fontSize: 16, fontWeight: '700', color: '#111827' },
    cardMeta: { fontSize: 12, color: '#9ca3af', marginTop: 4 },
    runCard: { backgroundColor: '#ffffff', borderRadius: 16, padding: 16, marginBottom: 12 },
    wrapRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
    faint: { fontSize: 12, color: '#9ca3af' },

    // Badge
    badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
    badgeText: { fontSize: 11, fontWeight: '600' },

    // Chips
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
    fieldLabelFirst: { fontSize: 12, color: '#6b7280' },
    dateRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    dateBtn: { flex: 1, marginTop: 4 },
    clearBtn: {
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginTop: 4,
    },
    clearText: { color: '#9ca3af' },
    formGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
    formCell: { width: '48%' },

    // Filters
    filterHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    filterTitle: { fontSize: 15, fontWeight: '600', color: '#111827' },
    chevron: { fontSize: 11, color: '#6b7280' },
    filterActions: { marginTop: 14, flexDirection: 'row', justifyContent: 'flex-end' },
    linkText: { fontSize: 13, fontWeight: '600', color: GREEN },

    // List header & pager
    listHead: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 8,
        marginBottom: 10,
    },
    pageSizes: { flexDirection: 'row', gap: 6 },
    sizeBtn: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#e5e7eb',
    },
    sizeBtnActive: { backgroundColor: GREEN, borderColor: GREEN },
    sizeText: { fontSize: 12, color: '#374151' },
    sizeTextActive: { color: '#ffffff', fontWeight: '600' },
    pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
    pagerBtn: {
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 10,
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    pagerBtnOff: { opacity: 0.4 },
    pagerText: { fontSize: 13, color: '#374151', fontWeight: '500' },
    pagerInfo: { fontSize: 12, color: '#6b7280' },

    // Findings
    finding: {
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 12,
        padding: 12,
        marginBottom: 8,
        backgroundColor: '#ffffff',
    },
    findingMsg: { fontSize: 14, color: '#1f2937', marginTop: 8 },
    fieldTag: { backgroundColor: '#f1f5f9', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
    fieldTagText: {
        fontSize: 11,
        color: '#475569',
        fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    },
    eaRow: { flexDirection: 'row', gap: 12, marginTop: 10 },
    eaLabel: { fontSize: 11, color: '#9ca3af' },
    eaValue: { fontSize: 12, color: '#374151', marginTop: 2 },
    resolution: { backgroundColor: '#ecfdf5', borderRadius: 8, padding: 10, marginTop: 10 },
    resolutionText: { fontSize: 12, color: '#065f46' },

    // Scores
    scoreGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10, marginTop: 16 },
    scoreTile: { width: '48%', backgroundColor: '#f8fafc', borderRadius: 14, padding: 12 },
    scoreName: { fontSize: 12, color: '#64748b' },
    scoreValue: { fontSize: 22, fontWeight: '700', marginTop: 2, marginBottom: 8 },
    track: { height: 6, borderRadius: 3, backgroundColor: '#e5e7eb', overflow: 'hidden' },
    fill: { height: 6, borderRadius: 3 },
    countRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
    count: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#e5e7eb',
        backgroundColor: '#ffffff',
    },
    countValue: { fontSize: 17, fontWeight: '700', color: '#111827' },
    countLabel: { fontSize: 11, color: '#6b7280', marginTop: 2 },

    // Messages & buttons
    banner: { borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 12 },
    errorText: { color: '#b91c1c', marginBottom: 12 },
    emptyText: { color: '#374151' },
    raw: { marginTop: 10, backgroundColor: '#f8fafc', borderRadius: 10, padding: 12, maxHeight: 320 },
    rawText: {
        fontSize: 11,
        color: '#334155',
        fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    },
    button: {
        alignSelf: 'flex-start',
        backgroundColor: GREEN,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 8,
        minWidth: 120,
        alignItems: 'center',
    },
    buttonFull: { alignSelf: 'stretch', marginTop: 20, paddingVertical: 14, borderRadius: 12 },
    buttonDisabled: { opacity: 0.5 },
    buttonText: { color: '#ffffff', fontWeight: '600' },
});