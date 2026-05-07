import {
  INSIGHTIQ_CLIENT_ID,
  INSIGHTIQ_CLIENT_SECRET,
  INSIGHTIQ_BASE_URL,
} from '$env/static/private';

const auth =
  'Basic ' +
  Buffer.from(`${INSIGHTIQ_CLIENT_ID}:${INSIGHTIQ_CLIENT_SECRET}`).toString('base64');

export type IQResult<T = unknown> = {
  ok: boolean;
  status: number;
  body: T;
};

export async function iqFetch<T = unknown>(
  path: string,
  init: RequestInit = {}
): Promise<IQResult<T>> {
  const url = `${INSIGHTIQ_BASE_URL}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: auth,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* leave as text */
  }
  return { ok: res.ok, status: res.status, body: body as T };
}
