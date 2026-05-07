<script lang="ts">
  import { onMount } from 'svelte';

  // Phyllo work_platform_ids (verified via GET /v1/work-platforms on staging)
  const PLATFORMS = [
    { id: 'de55aeec-0dc8-4119-bf90-16b3d1f0c987', name: 'TikTok',    color: '#000000' },
    { id: '9bb8913b-ddd9-430b-a66a-d74d846e6c66', name: 'Instagram', color: '#c13584' },
    { id: '14d9ddf5-51c6-415e-bde6-f8ed36ad7054', name: 'YouTube',   color: '#cc0000' },
  ];

  // ─── Session state ─────────────────────────────────────
  let userId    = $state<string | null>(null);
  let sdkToken  = $state<string | null>(null);
  let expiresAt = $state<string | null>(null);
  let initError = $state<string | null>(null);

  // ─── UI state ──────────────────────────────────────────
  let accounts        = $state<any[]>([]);
  let activeAccountId = $state<string | null>(null);
  let activeFetch     = $state<string | null>(null);  // 'profile' | 'contents' | 'audience' | 'account'
  let output          = $state<unknown>(null);
  let loading         = $state(false);
  let log             = $state<string[]>([]);
  let contentsOffset  = $state(0);
  let contentsLimit   = 10;

  function addLog(msg: string) {
    const t = new Date().toLocaleTimeString();
    log = [`[${t}] ${msg}`, ...log].slice(0, 30);
  }

  // ─── Init session on mount ─────────────────────────────
  onMount(async () => {
    // Reuse existing session if present in sessionStorage
    const stored = sessionStorage.getItem('iq_session');
    if (stored) {
      try {
        const s = JSON.parse(stored);
        userId    = s.user_id;
        sdkToken  = s.sdk_token;
        expiresAt = s.expires_at;
        addLog(`reused session: user_id=${userId?.slice(0, 8)}…`);
        await refreshAccounts();
        return;
      } catch { /* fall through to fresh init */ }
    }

    addLog('initializing fresh session…');
    try {
      const res = await fetch('/api/session/init', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(JSON.stringify(data, null, 2));
      userId    = data.user_id;
      sdkToken  = data.sdk_token;
      expiresAt = data.expires_at;
      sessionStorage.setItem('iq_session', JSON.stringify(data));
      addLog(`session ready: user_id=${data.user_id.slice(0, 8)}…`);
    } catch (e: any) {
      initError = e.message ?? String(e);
      addLog(`init failed: ${initError}`);
    }
  });

  // ─── Connect SDK ───────────────────────────────────────
  function openConnect(workPlatformId: string | null) {
    if (!sdkToken || !userId) {
      addLog('SDK not ready');
      return;
    }
    const PhylloConnect = (window as any).PhylloConnect;
    if (!PhylloConnect) {
      addLog('Phyllo SDK not loaded yet — try again in a sec');
      return;
    }
    const config: any = {
      clientDisplayName: 'Vizzy × InsightIQ Demo',
      environment: 'staging',
      userId,
      token: sdkToken,
    };
    if (workPlatformId) config.workPlatformId = workPlatformId;

    const phylloConnect = PhylloConnect.initialize(config);
    // Phyllo SDK validates callback arity at runtime — keep all params.
    phylloConnect.on(
      'accountConnected',
      async (accountId: string, wpId: string, _uid: string) => {
        addLog(`✅ accountConnected: ${accountId.slice(0, 8)}… (${platformName(wpId)})`);
        await refreshAccounts();
      }
    );
    phylloConnect.on(
      'accountDisconnected',
      (accountId: string, _wpId: string, _uid: string) => {
        addLog(`⚠️ accountDisconnected: ${accountId.slice(0, 8)}…`);
        refreshAccounts();
      }
    );
    phylloConnect.on('tokenExpired', (_uid: string) => addLog('❌ tokenExpired'));
    phylloConnect.on('exit', (reason: string, _uid: string) => addLog(`exit: ${reason}`));
    phylloConnect.on(
      'connectionFailure',
      (reason: string, _wpId: string, _uid: string) =>
        addLog(`❌ connectionFailure: ${reason}`)
    );

    phylloConnect.open();
    addLog('widget opened');
  }

  function platformName(wpId: string) {
    return PLATFORMS.find((p) => p.id === wpId)?.name ?? 'unknown';
  }

  // ─── API calls ─────────────────────────────────────────
  async function refreshAccounts() {
    if (!userId) return;
    const res = await fetch(`/api/accounts?user_id=${userId}`);
    const data = await res.json();
    accounts = data?.data ?? [];
    addLog(`accounts: ${accounts.length} connected`);
  }

  async function fetchData(type: string, accountId: string, offset = 0) {
    loading = true;
    activeAccountId = accountId;
    activeFetch = type;
    if (type === 'contents') contentsOffset = offset;
    let url = `/api/data/${type}?account_id=${accountId}`;
    if (type === 'contents') url += `&limit=${contentsLimit}&offset=${offset}`;
    addLog(`GET ${url}`);
    try {
      const res = await fetch(url);
      output = await res.json();
    } catch (e: any) {
      output = { error: e.message ?? String(e) };
    }
    loading = false;
  }

  function resetSession() {
    // Browser-side reset only: clears local session and reloads.
    // The previous InsightIQ user (and its connected accounts) is NOT
    // deleted from InsightIQ's server — it stays as orphaned data.
    sessionStorage.removeItem('iq_session');
    location.reload();
  }
</script>

<svelte:head>
  <title>Vizzy × InsightIQ Demo</title>
  <script src="https://cdn.getphyllo.com/connect/v2/phyllo-connect.js"></script>
</svelte:head>

<main>
  <header>
    <h1>Vizzy × InsightIQ Demo</h1>
    <div class="meta">
      {#if userId}
        <span>user_id: <code>{userId}</code></span>
        <span>expires: <code>{expiresAt}</code></span>
        <button class="link" onclick={resetSession}>reset session</button>
      {:else if initError}
        <span class="error">init failed: {initError}</span>
      {:else}
        <span>initializing…</span>
      {/if}
    </div>
  </header>

  <section>
    <h2>1. Connect a platform</h2>
    <div class="row">
      {#each PLATFORMS as p}
        <button
          class="connect-btn"
          style="background:{p.color}"
          disabled={!sdkToken}
          onclick={() => openConnect(p.id)}
        >
          Connect {p.name}
        </button>
      {/each}
    </div>
  </section>

  <section>
    <h2>2. Connected accounts ({accounts.length})</h2>
    {#if accounts.length === 0}
      <p class="muted">No accounts yet. Connect one above.</p>
    {:else}
      <ul class="accounts">
        {#each accounts as a}
          <li>
            <div class="acc-head">
              <strong>{a.work_platform?.name}</strong>
              <span class="muted">{a.platform_username ?? a.username}</span>
              <code>{a.id}</code>
            </div>
            <div class="row">
              <button onclick={() => fetchData('account',  a.id)}>account</button>
              <button onclick={() => fetchData('profile',  a.id)}>profile</button>
              <button onclick={() => fetchData('contents', a.id, 0)}>contents</button>
              <button onclick={() => fetchData('audience', a.id)}>audience</button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <section>
    <h2>3. Output</h2>
    {#if loading}
      <p class="muted">loading…</p>
    {:else if output}
      <div class="output-meta">
        <code>/api/data/{activeFetch}?account_id={activeAccountId}</code>
        {#if activeFetch === 'contents' && activeAccountId}
          <span class="pagination">
            offset: {contentsOffset}, limit: {contentsLimit}
            <button onclick={() => fetchData('contents', activeAccountId!, Math.max(0, contentsOffset - contentsLimit))} disabled={contentsOffset === 0}>prev</button>
            <button onclick={() => fetchData('contents', activeAccountId!, contentsOffset + contentsLimit)}>next</button>
          </span>
        {/if}
      </div>
      <pre class="json">{JSON.stringify(output, null, 2)}</pre>
    {:else}
      <p class="muted">Pick a connected account, click a fetch button.</p>
    {/if}
  </section>

  <section>
    <h2>Event log</h2>
    <pre class="log">{log.join('\n') || '(nothing yet)'}</pre>
  </section>
</main>

<style>
  :global(body) {
    margin: 0;
    background: #f7f7f8;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    color: #1a1a1a;
  }
  main {
    max-width: 960px;
    margin: 0 auto;
    padding: 32px 20px 80px;
  }
  header {
    border-bottom: 1px solid #e0e0e2;
    padding-bottom: 16px;
    margin-bottom: 24px;
  }
  h1 { margin: 0 0 8px; font-size: 22px; }
  h2 { font-size: 15px; margin: 24px 0 10px; color: #444; }
  section { margin-bottom: 22px; }
  .meta { display: flex; gap: 16px; flex-wrap: wrap; font-size: 12px; color: #666; }
  .meta code { background: #ececef; padding: 2px 6px; border-radius: 3px; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; }
  button {
    font-size: 13px;
    padding: 6px 12px;
    border: 1px solid #d0d0d4;
    background: white;
    border-radius: 6px;
    cursor: pointer;
  }
  button:hover:not(:disabled) { background: #f0f0f3; }
  button:disabled { opacity: 0.4; cursor: not-allowed; }
  .connect-btn {
    color: white;
    border: none;
    padding: 10px 18px;
    font-weight: 500;
    font-size: 14px;
  }
  .connect-btn.ghost { background: #555; }
  .link {
    background: transparent;
    border: none;
    color: #0b6fcc;
    text-decoration: underline;
    cursor: pointer;
    font-size: 12px;
    padding: 0;
  }
  .accounts { list-style: none; padding: 0; }
  .accounts li { background: white; border: 1px solid #e0e0e2; border-radius: 8px; padding: 12px 14px; margin-bottom: 8px; }
  .acc-head { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-bottom: 8px; font-size: 13px; }
  .acc-head code { background: #ececef; padding: 2px 6px; border-radius: 3px; font-size: 11px; }
  .muted { color: #888; font-size: 13px; }
  .error { color: #c0392b; }
  .output-meta { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; margin-bottom: 8px; font-size: 12px; }
  .output-meta code { background: #ececef; padding: 2px 6px; border-radius: 3px; }
  .pagination { display: flex; gap: 6px; align-items: center; }
  .json {
    background: #1f1f24;
    color: #e6e6e9;
    padding: 14px;
    border-radius: 8px;
    overflow-x: auto;
    font-size: 12px;
    line-height: 1.45;
    max-height: 500px;
    overflow-y: auto;
  }
  .log {
    background: #f0f0f3;
    padding: 12px;
    border-radius: 6px;
    font-size: 11px;
    line-height: 1.6;
    max-height: 200px;
    overflow-y: auto;
    margin: 0;
  }
</style>
