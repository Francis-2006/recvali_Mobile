const BASE = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
const RECORDS = '/api/v1/bed-utilization/';

export class AuthError extends Error { }

async function request(path, token, { method = 'GET', body } = {}) {
    if (!token) throw new AuthError('Not signed in.');
    if (!BASE) throw new Error('API URL is not configured.');

    const res = await fetch(`${BASE}${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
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
                            : 'Request failed.'
        );
    }
    return data;
}

export const getWards = (token) => request('/api/v1/bed-utilization/wards', token);

// Some APIs refuse to list without a ward, so fall back to one request per ward
export async function getRecords(token, wards = []) {
    try {
        const data = await request(RECORDS, token);
        return Array.isArray(data) ? data : [];
    } catch (err) {
        if (err instanceof AuthError || !wards.length) throw err;
        const parts = await Promise.all(
            wards.map((w) => request(`${RECORDS}?ward_id=${w.ward_id}`, token))
        );
        return parts.flat();
    }
}

export const getRecord = (token, id) => request(`${RECORDS}${id}`, token);

export const getOpeningCensus = (token, wardId, recordDate) =>
    request(`${RECORDS}opening-census?ward_id=${wardId}&record_date=${recordDate}`, token);

export const createRecord = (token, body) =>
    request(RECORDS, token, { method: 'POST', body });

export const updateRecord = (token, id, body) =>
    request(`${RECORDS}${id}`, token, { method: 'PATCH', body });

// Only the "message" of each finding that belongs to this record
export async function getFindings(token, recordId) {
    const data = await request(
        `/api/v1/quality/findings?record_type=bed_utilization&record_id=${recordId}`,
        token
    );
    const list = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
    return list
        .filter(
            (f) => f.record_type === 'bed_utilization' && String(f.record_id) === String(recordId)
        )
        .map((f) => (f.message || '').trim())
        .filter(Boolean);
}