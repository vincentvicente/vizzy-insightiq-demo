import { json } from '@sveltejs/kit';
import { iqFetch } from '$lib/server/insightiq';

/**
 * Lists InsightIQ accounts (= connected platforms) for a given user_id.
 * GET /api/accounts?user_id=...
 */
export async function GET({ url }) {
  const userId = url.searchParams.get('user_id');
  if (!userId) {
    return json({ error: 'user_id query param required' }, { status: 400 });
  }
  const res = await iqFetch(
    `/v1/accounts?user_id=${encodeURIComponent(userId)}&limit=50`
  );
  return json(res.body, { status: res.status });
}
