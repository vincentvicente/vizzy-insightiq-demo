import { json } from '@sveltejs/kit';
import { randomUUID } from 'node:crypto';
import { iqFetch } from '$lib/server/insightiq';

/**
 * Creates a fresh InsightIQ user + SDK token for this visitor.
 * Each call returns a NEW user (unique external_id), so each browser
 * session gets its own scope.
 */
export async function POST() {
  const externalId = `vizzy_demo_${randomUUID()}`;

  const userRes = await iqFetch<{ id: string }>('/v1/users', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Vizzy Demo Visitor',
      external_id: externalId,
    }),
  });
  if (!userRes.ok) {
    return json({ step: 'create_user', ...userRes }, { status: userRes.status });
  }

  const userId = userRes.body.id;

  const tokenRes = await iqFetch<{ sdk_token: string; expires_at: string }>(
    '/v1/sdk-tokens',
    {
      method: 'POST',
      body: JSON.stringify({
        user_id: userId,
        products: ['IDENTITY', 'ENGAGEMENT', 'ENGAGEMENT.AUDIENCE'],
      }),
    }
  );
  if (!tokenRes.ok) {
    return json({ step: 'create_token', ...tokenRes }, { status: tokenRes.status });
  }

  return json({
    user_id: userId,
    external_id: externalId,
    sdk_token: tokenRes.body.sdk_token,
    expires_at: tokenRes.body.expires_at,
  });
}
