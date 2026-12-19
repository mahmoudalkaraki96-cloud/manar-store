// 1.13.0: collects the platform's Cloudflare state every 30 minutes (GitHub Actions) and stores one
// snapshot in the platform database; the console's "المتابعة" page reads it. Read-only towards the stores:
// it only reads analytics, sizes, order counts and workflow runs, and writes the single snapshot row.
import fs from 'node:fs';
import {cloudflareClient} from './platform-cloudflare.mjs';

const ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const resources = JSON.parse(fs.readFileSync('platform/control/resources.json', 'utf8'));
const client = cloudflareClient(ACCOUNT, TOKEN);
const DAY = 86400000;
const now = Date.now();
const errors = [];
const headers = {authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json'};

async function section(name, work, fallback = null) {
  try { return await work(); } catch (error) { errors.push({section: name, error: String(error.code || error.message || error).slice(0, 200)}); return fallback; }
}
async function graphql(query) {
  const response = await fetch('https://api.cloudflare.com/client/v4/graphql', {method: 'POST', headers, body: JSON.stringify({query}), signal: AbortSignal.timeout(45000)});
  const data = await response.json();
  if (data.errors?.length) throw new Error(data.errors.map(e => e.message).join('; ').slice(0, 200));
  return data.data;
}
async function zoneApi(route) {
  const response = await fetch('https://api.cloudflare.com/client/v4' + route, {headers, signal: AbortSignal.timeout(45000)});
  const data = await response.json();
  if (!response.ok || data.success === false) throw new Error('zone_request_failed_' + response.status);
  return data.result;
}
// Start of "today" in Palestine time, in ms.
function hebronDayStart(at = Date.now()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: 'Asia/Hebron', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false}).formatToParts(new Date(at)).map(p => [p.type, p.value]));
  const local = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
  const offset = local - Math.floor(at / 1000) * 1000;
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day) - offset;
}
async function check(url) {
  if (!url) return null;
  const started = Date.now();
  try {
    const response = await fetch(url, {redirect: 'manual', signal: AbortSignal.timeout(20000), headers: {'user-agent': 'store-platform-monitor'}});
    return {status: response.status, ms: Date.now() - started, up: response.status < 500};
  } catch (error) {
    return {status: 0, ms: Date.now() - started, up: false, error: String(error.name || 'failed')};
  }
}
// 1.13.1: images are checked separately (R2 can stop while the pages still load). Up to 3 real product
// images per store, with a unique query so the check reads R2 and not a cached copy.
async function checkImages(storefrontUrl, databaseId) {
  if (!storefrontUrl || !/^[a-f0-9-]{36}$/.test(databaseId || '')) return null;
  const rows = await client.query(databaseId, "SELECT m.url FROM product_media m JOIN products p ON p.id=m.product_id WHERE p.active=1 AND m.media_type='image' AND m.url LIKE '/media/%' ORDER BY p.updated_at DESC,m.is_primary DESC LIMIT 3");
  const urls = rows[0].results.map(r => r.url);
  if (!urls.length) return null;
  const results = await Promise.all(urls.map(async path => {
    const started = Date.now();
    try {
      const response = await fetch(new URL(path, storefrontUrl).href + (path.includes('?') ? '&' : '?') + '_monitor=' + now, {signal: AbortSignal.timeout(20000), headers: {'user-agent': 'store-platform-monitor'}});
      const type = response.headers.get('content-type') || '';
      await response.arrayBuffer();
      return {ok: response.status === 200 && /^(image|video)\//.test(type), status: response.status, ms: Date.now() - started};
    } catch (error) { return {ok: false, status: 0, ms: Date.now() - started}; }
  }));
  const ok = results.filter(r => r.ok).length;
  return {checked: results.length, ok, up: ok === results.length, status: results.find(r => !r.ok)?.status ?? 200, ms: Math.max(...results.map(r => r.ms))};
}
const iso = ms => new Date(ms).toISOString();
const day = ms => iso(ms).slice(0, 10);

const storeRows = await client.query(resources.databaseId, "SELECT id,name_ar,status,custom_domain,app_version,resources_json FROM platform_stores WHERE status='active' ORDER BY created_at,id");
const stores = storeRows[0].results.map(row => {
  const r = JSON.parse(row.resources_json || '{}');
  return {id: row.id, name: row.name_ar, version: row.app_version || r.storefrontVersion || null, adminVersion: r.adminVersion || null, storefrontUrl: r.storefrontUrl || null, adminUrl: r.adminUrl || null, storefrontWorker: r.storefrontWorker || null, adminWorker: r.adminWorker || null, databaseId: r.databaseId || null, databaseName: r.databaseName || null, mediaBucket: r.mediaBucket || null};
});

const monthStart = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), 1);
const weekStart = now - 7 * DAY;
const [workers24, workersDaily, workersMonth, d1Day, d1Month, r2Storage, r2Ops] = await Promise.all([
  section('workers', () => graphql(`{viewer{accounts(filter:{accountTag:"${ACCOUNT}"}){rows:workersInvocationsAdaptive(limit:500,filter:{datetime_geq:"${iso(now - DAY)}",datetime_leq:"${iso(now)}"}){sum{requests errors}quantiles{cpuTimeP50 cpuTimeP99}dimensions{scriptName status}}}}}`).then(d => d.viewer.accounts[0].rows), []),
  section('workers_daily', () => graphql(`{viewer{accounts(filter:{accountTag:"${ACCOUNT}"}){rows:workersInvocationsAdaptive(limit:2000,filter:{datetime_geq:"${iso(weekStart)}",datetime_leq:"${iso(now)}"}){sum{requests errors}dimensions{scriptName date}}}}}`).then(d => d.viewer.accounts[0].rows), []),
  section('workers_month', () => graphql(`{viewer{accounts(filter:{accountTag:"${ACCOUNT}"}){rows:workersInvocationsAdaptive(limit:500,filter:{datetime_geq:"${iso(monthStart)}",datetime_leq:"${iso(now)}"}){sum{requests cpuTimeUs}dimensions{scriptName}}}}}`).then(d => d.viewer.accounts[0].rows), []),
  section('d1', () => graphql(`{viewer{accounts(filter:{accountTag:"${ACCOUNT}"}){rows:d1AnalyticsAdaptiveGroups(limit:100,filter:{date_geq:"${day(now - DAY)}"}){sum{readQueries writeQueries rowsRead rowsWritten}dimensions{databaseId}}}}}`).then(d => d.viewer.accounts[0].rows), []),
  section('d1_month', () => graphql(`{viewer{accounts(filter:{accountTag:"${ACCOUNT}"}){rows:d1AnalyticsAdaptiveGroups(limit:100,filter:{date_geq:"${day(monthStart)}"}){sum{rowsRead rowsWritten}dimensions{databaseId}}}}}`).then(d => d.viewer.accounts[0].rows), []),
  section('r2_storage', () => graphql(`{viewer{accounts(filter:{accountTag:"${ACCOUNT}"}){rows:r2StorageAdaptiveGroups(limit:100,filter:{datetime_geq:"${iso(now - DAY)}",datetime_leq:"${iso(now)}"},orderBy:[datetime_DESC]){max{payloadSize metadataSize objectCount}dimensions{bucketName datetime}}}}}`).then(d => d.viewer.accounts[0].rows), []),
  section('r2_operations', () => graphql(`{viewer{accounts(filter:{accountTag:"${ACCOUNT}"}){rows:r2OperationsAdaptiveGroups(limit:200,filter:{datetime_geq:"${iso(monthStart)}",datetime_leq:"${iso(now)}"}){sum{requests}dimensions{actionType}}}}}`).then(d => d.viewer.accounts[0].rows), []),
]);

const [workerList, d1List, bucketList, zoneList] = await Promise.all([
  section('worker_list', () => client.call('/workers/scripts'), []),
  section('d1_list', () => client.call('/d1/database?per_page=100'), []),
  section('r2_list', () => client.call('/r2/buckets?per_page=100').then(r => r.buckets || r), []),
  section('zones', () => zoneApi('/zones?per_page=50&account.id=' + ACCOUNT), []),
]);

// Latest stored size per bucket (the storage dataset is sampled, so take the newest row of each bucket).
const bucketSize = {};
for (const row of r2Storage || []) {
  const name = row.dimensions.bucketName;
  if (!bucketSize[name]) bucketSize[name] = {bytes: row.max.payloadSize + (row.max.metadataSize || 0), objects: row.max.objectCount};
}

function workerStats(script) {
  if (!script) return null;
  const rows = (workers24 || []).filter(r => r.dimensions.scriptName === script);
  const sum = key => rows.reduce((t, r) => t + (r.sum[key] || 0), 0);
  const byStatus = {};
  for (const r of rows) byStatus[r.dimensions.status] = (byStatus[r.dimensions.status] || 0) + r.sum.requests;
  const cpu = rows.filter(r => r.dimensions.status === 'success').sort((a, b) => b.sum.requests - a.sum.requests)[0];
  const daily = {};
  for (const r of (workersDaily || []).filter(r => r.dimensions.scriptName === script)) {
    const d = daily[r.dimensions.date] ||= {date: r.dimensions.date, requests: 0, errors: 0};
    d.requests += r.sum.requests; d.errors += r.sum.errors;
  }
  return {
    requests24h: sum('requests'), errors24h: sum('errors'),
    exceptions24h: byStatus.scriptThrewException || 0, exceededResources24h: byStatus.exceededResources || byStatus.exceededCpu || 0,
    disconnected24h: byStatus.clientDisconnected || 0,
    cpuP50: cpu ? Math.round(cpu.quantiles.cpuTimeP50) / 1000 : null, cpuP99: cpu ? Math.round(cpu.quantiles.cpuTimeP99) / 1000 : null,
    daily: Object.values(daily).sort((a, b) => a.date < b.date ? -1 : 1),
  };
}

const todayStart = hebronDayStart(now);
const zones = await section('zone_details', () => Promise.all((zoneList || []).map(async zone => {
  const traffic = await section('zone_traffic_' + zone.name, () => graphql(`{viewer{zones(filter:{zoneTag:"${zone.id}"}){rows:httpRequests1dGroups(limit:10,filter:{date_geq:"${day(now - 7 * DAY)}"},orderBy:[date_ASC]){sum{requests cachedRequests threats pageViews bytes}uniq{uniques}dimensions{date}}}}}`).then(d => d.viewer.zones[0].rows.map(r => ({date: r.dimensions.date, requests: r.sum.requests, cached: r.sum.cachedRequests, threats: r.sum.threats, pageViews: r.sum.pageViews, bytes: r.sum.bytes, visitors: r.uniq.uniques}))), []);
  const ssl = await section('zone_ssl_' + zone.name, () => zoneApi('/zones/' + zone.id + '/settings/ssl').then(r => r.value), null);
  return {name: zone.name, status: zone.status, plan: zone.plan?.name || null, paused: !!zone.paused, nameServers: zone.name_servers || [], ssl, traffic};
})), []);

function zoneFor(url) {
  try { const host = new URL(url).hostname; return (zones || []).find(z => host === z.name || host.endsWith('.' + z.name)) || null; } catch { return null; }
}

const storeSnapshots = await Promise.all(stores.map(async store => {
  const [storefrontCheck, adminCheck, imagesCheck, orders] = await Promise.all([
    check(store.storefrontUrl), check(store.adminUrl),
    section('images_' + store.id, () => checkImages(store.storefrontUrl, store.databaseId)),
    section('orders_' + store.id, async () => {
      if (!/^[a-f0-9-]{36}$/.test(store.databaseId || '')) return null;
      const result = await client.query(store.databaseId,
        "SELECT SUM(created_at>=?) today,COALESCE(SUM(CASE WHEN created_at>=? THEN total_agorot END),0) today_total,SUM(created_at>=?) week,COALESCE(SUM(CASE WHEN created_at>=? THEN total_agorot END),0) week_total,SUM(created_at>=?) month,COALESCE(SUM(CASE WHEN created_at>=? THEN total_agorot END),0) month_total,SUM(status='new') waiting,MAX(created_at) last FROM orders WHERE status<>'cancelled' AND status<>'draft'",
        [todayStart, todayStart, weekStart, weekStart, now - 30 * DAY, now - 30 * DAY]);
      const r = result[0].results[0] || {};
      return {today: r.today || 0, todayTotal: (r.today_total || 0) / 100, week: r.week || 0, weekTotal: (r.week_total || 0) / 100, month: r.month || 0, monthTotal: (r.month_total || 0) / 100, waiting: r.waiting || 0, lastAt: r.last || null};
    }),
  ]);
  const db = (d1List || []).find(d => d.uuid === store.databaseId);
  const dbDay = (d1Day || []).find(r => r.dimensions.databaseId === store.databaseId);
  const zone = zoneFor(store.storefrontUrl);
  const today = day(now);
  const zoneToday = zone?.traffic?.find(t => t.date === today) || null;
  return {
    id: store.id, name: store.name, version: store.version, adminVersion: store.adminVersion,
    storefrontUrl: store.storefrontUrl, adminUrl: store.adminUrl,
    checks: {storefront: storefrontCheck, admin: adminCheck, images: imagesCheck},
    storefront: workerStats(store.storefrontWorker), admin: workerStats(store.adminWorker),
    orders,
    database: {name: store.databaseName, bytes: db?.file_size ?? null, rowsRead24h: dbDay?.sum.rowsRead ?? null, rowsWritten24h: dbDay?.sum.rowsWritten ?? null, queries24h: dbDay ? dbDay.sum.readQueries + dbDay.sum.writeQueries : null},
    media: {bucket: store.mediaBucket, ...(bucketSize[store.mediaBucket] || {bytes: null, objects: null})},
    zone: zone ? zone.name : null,
    visitorsToday: zoneToday ? zoneToday.visitors : null,
  };
}));

const runs = await section('github', async () => {
  const repo = process.env.GITHUB_REPOSITORY, gh = process.env.GITHUB_TOKEN;
  if (!repo || !gh) return [];
  const list = [['warm-thumbnails.yml', 'مهمة الليل (الصور والتنظيف)'], ['platform-publisher.yml', 'نشر التحديثات'], ['platform-console.yml', 'لوحة المنصة وعيّنات القواعد'], ['platform-monitor.yml', 'تحديث المتابعة']];
  return Promise.all(list.map(async ([file, label]) => {
    const response = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${file}/runs?per_page=5&exclude_pull_requests=true`, {headers: {authorization: 'Bearer ' + gh, accept: 'application/vnd.github+json', 'user-agent': 'store-platform-monitor'}});
    if (!response.ok) return {file, label, error: 'unavailable_' + response.status};
    const data = await response.json();
    const finished = data.workflow_runs.filter(r => r.status === 'completed');
    const last = finished[0];
    return {file, label, url: `https://github.com/${repo}/actions/workflows/${file}`,
      last: last ? {conclusion: last.conclusion, at: Date.parse(last.updated_at), event: last.event, url: last.html_url} : null,
      lastSuccessAt: (() => { const ok = finished.find(r => r.conclusion === 'success'); return ok ? Date.parse(ok.updated_at) : null; })(),
      running: data.workflow_runs.some(r => r.status !== 'completed')};
  }));
}, []);

const backups = await section('backups', async () => {
  const objects = await client.call('/r2/buckets/store-platform-backups/objects?per_page=1000');
  const full = (Array.isArray(objects) ? objects : []).filter(o => o.key.endsWith('.sql')).sort((a, b) => a.last_modified < b.last_modified ? 1 : -1);
  const latest = full[0];
  return {fullCount: full.length, latest: latest ? {key: latest.key, at: Date.parse(latest.last_modified), bytes: latest.size} : null};
}, null);

const sumMonth = (rows, key) => (rows || []).reduce((t, r) => t + (r.sum[key] || 0), 0);
const classA = new Set(['PutObject', 'CopyObject', 'CreateMultipartUpload', 'UploadPart', 'UploadPartCopy', 'CompleteMultipartUpload', 'ListObjects', 'ListBuckets', 'ListMultipartUploads', 'ListParts', 'PutBucket', 'PutBucketCors', 'PutBucketLifecycleConfiguration', 'PutBucketEncryption', 'LifecycleStorageTierTransition']);
const classB = new Set(['GetObject', 'HeadObject', 'HeadBucket', 'GetBucketLocation', 'GetBucketCors', 'GetBucketLifecycleConfiguration', 'GetBucketEncryption']);
const usage = {
  periodStart: monthStart,
  workerRequests: sumMonth(workersMonth, 'requests'),
  workerCpuMs: Math.round(sumMonth(workersMonth, 'cpuTimeUs') / 1000),
  d1RowsRead: sumMonth(d1Month, 'rowsRead'),
  d1RowsWritten: sumMonth(d1Month, 'rowsWritten'),
  d1StorageBytes: (d1List || []).reduce((t, d) => t + (d.file_size || 0), 0),
  r2StorageBytes: Object.values(bucketSize).reduce((t, b) => t + (b.bytes || 0), 0),
  r2ClassA: (r2Ops || []).filter(r => classA.has(r.dimensions.actionType)).reduce((t, r) => t + r.sum.requests, 0),
  r2ClassB: (r2Ops || []).filter(r => classB.has(r.dimensions.actionType)).reduce((t, r) => t + r.sum.requests, 0),
};

const snapshot = {
  schema: 1, collectedAt: now, stores: storeSnapshots, usage, zones, runs, backups,
  account: {
    workers: (workerList || []).map(w => ({name: w.id, modifiedAt: w.modified_on ? Date.parse(w.modified_on) : null})).sort((a, b) => a.name < b.name ? -1 : 1),
    databases: (d1List || []).map(d => ({name: d.name, bytes: d.file_size ?? null})).sort((a, b) => (b.bytes || 0) - (a.bytes || 0)),
    buckets: (bucketList || []).map(b => ({name: b.name, ...(bucketSize[b.name] || {bytes: null, objects: null})})).sort((a, b) => (b.bytes || 0) - (a.bytes || 0)),
  },
  errors,
};

const body = JSON.stringify(snapshot);
if (body.length > 900000) throw new Error('snapshot_too_large');
if (process.env.MONITOR_DRY_RUN) { fs.writeFileSync(process.env.MONITOR_DRY_RUN, JSON.stringify(snapshot, null, 1)); console.log('dry run: ' + body.length + ' bytes, errors ' + JSON.stringify(errors)); process.exit(0); }
await client.query(resources.databaseId, 'CREATE TABLE IF NOT EXISTS platform_monitor (id TEXT PRIMARY KEY, collected_at INTEGER NOT NULL, snapshot_json TEXT NOT NULL)');
await client.query(resources.databaseId, "INSERT OR REPLACE INTO platform_monitor(id,collected_at,snapshot_json) VALUES('latest',?,?)", [now, body]);
console.log('monitor snapshot saved: ' + storeSnapshots.length + ' stores, ' + body.length + ' bytes, ' + errors.length + ' unavailable sections');
for (const e of errors) console.log('unavailable: ' + e.section + ' — ' + e.error);
