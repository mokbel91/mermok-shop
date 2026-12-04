import type { CrudFilters, CrudSorting, DataProvider } from '@refinedev/core';
import { http } from './http';

/**
 * Refine data provider following the simple-rest convention used by the API's
 * admin endpoints: `_start/_end/_sort/_order` + filters, total in `x-total-count`.
 * (fetch-based instead of @refinedev/simple-rest's axios so cookies + token refresh
 * are handled in one place.)
 */
const base = (resource: string, meta?: Record<string, unknown>) => `/admin/${(meta?.path as string) ?? resource}`;

function filterParams(filters?: CrudFilters): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of filters ?? []) {
    if (!('field' in f)) continue;
    const v = f.value;
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    out[f.field] = Array.isArray(v) ? v.join(',') : String(v);
  }
  return out;
}

function sortParams(sorters?: CrudSorting): Record<string, string> {
  const s = sorters?.[0];
  return s ? { _sort: s.field, _order: s.order } : {};
}

const qs = (o: Record<string, string>) => {
  const s = new URLSearchParams(o).toString();
  return s ? `?${s}` : '';
};

export const dataProvider: DataProvider = {
  getApiUrl: () => '/api/v1/admin',

  getList: async ({ resource, pagination, sorters, filters, meta }) => {
    const current = pagination?.current ?? 1;
    const pageSize = pagination?.pageSize ?? 20;
    const params: Record<string, string> = { ...filterParams(filters), ...sortParams(sorters) };
    if (pagination?.mode !== 'off') {
      params._start = String((current - 1) * pageSize);
      params._end = String(current * pageSize);
    } else {
      params._start = '0';
      params._end = '200';
    }
    const { data, headers } = await http<unknown[]>(`${base(resource, meta)}${qs(params)}`);
    const total = Number(headers.get('x-total-count') ?? (Array.isArray(data) ? data.length : 0));
    return { data: (data ?? []) as never[], total };
  },

  getMany: async ({ resource, ids, meta }) => {
    const data = await Promise.all(ids.map((id) => http(`${base(resource, meta)}/${id}`).then((r) => r.data)));
    return { data: data as never[] };
  },

  getOne: async ({ resource, id, meta }) => {
    const { data } = await http(`${base(resource, meta)}/${id}`);
    return { data: data as never };
  },

  create: async ({ resource, variables, meta }) => {
    const { data } = await http(base(resource, meta), { method: 'POST', body: variables });
    return { data: data as never };
  },

  update: async ({ resource, id, variables, meta }) => {
    const { data } = await http(`${base(resource, meta)}/${id}`, {
      method: (meta?.method as string) ?? 'PATCH',
      body: variables,
    });
    return { data: data as never };
  },

  deleteOne: async ({ resource, id, meta }) => {
    const { data } = await http(`${base(resource, meta)}/${id}`, { method: 'DELETE' });
    return { data: data as never };
  },

  custom: async ({ url, method, payload, query, headers }) => {
    const path = url.replace(/^\/api\/v1/, '');
    const q = query ? qs(Object.fromEntries(Object.entries(query).map(([k, v]) => [k, String(v)]))) : '';
    const { data } = await http(`${path}${q}`, {
      method: method.toUpperCase(),
      body: payload,
      headers: headers as Record<string, string> | undefined,
    });
    return { data: data as never };
  },
};
