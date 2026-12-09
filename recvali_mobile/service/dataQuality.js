import { AuthError } from './bedUtilization';

// Adjust this to match however your bedUtilization service gets its base URL
const BASE = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');

const SINGLE_PATHS = {
    patient: 'patients',
    inpatient: 'inpatient-statements',
    bed: 'bed-utilization',
};

async function request(token, path, init = {}) {
    if (!BASE) throw new Error('API URL is not configured.');

    const res = await fetch(`${BASE}${path}`, {
        method: init.method ?? 'GET',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });

    if (res.status === 401) throw new AuthError('Session expired.');

    const data = await res.json().catch(() => null);

    if (!res.ok) {
        const detail = data?.detail;
        throw new Error(
            Array.isArray(detail)
                ? detail.map((e) => `${e.loc?.slice(-1)[0] ?? 'field'}: ${e.msg}`).join(', ')
                : typeof detail === 'string'
                    ? detail
                    : typeof detail?.message === 'string'
                        ? detail.message
                        : typeof data?.message === 'string'
                            ? data.message
                            : `Request failed (HTTP ${res.status}).`
        );
    }
    return data;
}

export async function getFindings(token, filters, skip, limit) {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
        const t = String(v).trim();
        if (t) qs.set(k, t);
    });
    qs.set('skip', String(skip));
    qs.set('limit', String(limit));

    const res = await request(token, `/api/v1/quality/findings?${qs.toString()}`);
    return Array.isArray(res)
        ? { total: res.length, skip, limit, results: res }
        : {
            total: Number(res?.total ?? 0),
            skip: Number(res?.skip ?? skip),
            limit: Number(res?.limit ?? limit),
            results: Array.isArray(res?.results) ? res.results : [],
        };
}

export const validateSingle = (token, kind, id) =>
    request(token, `/api/v1/quality/${SINGLE_PATHS[kind]}/${encodeURIComponent(id)}/validate`, {
        method: 'POST',
    });

export const validateBatch = (token, body) =>
    request(token, '/api/v1/quality/validate', { method: 'POST', body });