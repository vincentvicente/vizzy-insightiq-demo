import { json } from '@sveltejs/kit';
import { iqFetch } from '$lib/server/insightiq';

/**
 * Fetches data for a connected account, by type:
 *   /api/data/account?account_id=...
 *   /api/data/profile?account_id=...
 *   /api/data/contents?account_id=...&limit=10&offset=0
 *   /api/data/audience?account_id=...
 */
const builders: Record<string, (id: string, p: URLSearchParams) => string> = {
  account: (id) => `/v1/accounts/${encodeURIComponent(id)}`,
  profile: (id) => `/v1/profiles?account_id=${encodeURIComponent(id)}&limit=1`,
  contents: (id, p) => {
    const limit = p.get('limit') ?? '10';
    const offset = p.get('offset');
    let q = `/v1/social/contents?account_id=${encodeURIComponent(id)}&limit=${limit}`;
    if (offset) q += `&offset=${offset}`;
    return q;
  },
  audience: (id) => `/v1/audience?account_id=${encodeURIComponent(id)}`,
};

export async function GET({ url, params }) {
  const accountId = url.searchParams.get('account_id');
  if (!accountId) {
    return json({ error: 'account_id query param required' }, { status: 400 });
  }
  const build = builders[params.type];
  if (!build) {
    return json(
      { error: `unknown type "${params.type}". valid: ${Object.keys(builders).join(', ')}` },
      { status: 400 }
    );
  }
  const path = build(accountId, url.searchParams);
  const res = await iqFetch(path);
  return json(res.body, { status: res.status });
}
