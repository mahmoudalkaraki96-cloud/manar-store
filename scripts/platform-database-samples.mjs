import fs from 'node:fs';
import {cloudflareClient} from './platform-cloudflare.mjs';

const resources = JSON.parse(fs.readFileSync('platform/control/resources.json', 'utf8'));
const client = cloudflareClient(process.env.CLOUDFLARE_ACCOUNT_ID, process.env.CLOUDFLARE_API_TOKEN);

const control = await client.call('/d1/database/' + resources.databaseId);
if (control.name !== resources.databaseName || control.name !== 'store-platform-db') {
  throw new Error('Unexpected platform database');
}
const records = await client.query(resources.databaseId, 'SELECT id, resources_json FROM platform_stores');
const sampledAt = Math.floor(Date.now() / 86400000) * 86400000;
let errors = 0;
for (const store of records[0].results) {
  try {
    const binding = JSON.parse(store.resources_json || '{}');
    const databaseId = binding.databaseId;
    if (!databaseId) continue;
    if (!/^[a-f0-9-]{36}$/.test(databaseId)) throw new Error('Invalid database identifier');
    const database = await client.call('/d1/database/' + databaseId);
    if (database.name !== binding.databaseName || !Number.isSafeInteger(database.file_size) || database.file_size < 0) {
      throw new Error('Database size unavailable');
    }
    await client.query(resources.databaseId,
      'INSERT OR REPLACE INTO platform_database_samples(store_id,database_id,sampled_at,bytes) VALUES(?,?,?,?)',
      [store.id, databaseId, sampledAt, database.file_size]);
    console.log(store.id + ': ' + database.file_size + ' bytes');
  } catch (error) {
    errors++;
    console.error(store.id + ': ' + error.message);
  }
}
await client.query(resources.databaseId, 'DELETE FROM platform_database_samples WHERE sampled_at < ?', [sampledAt - 90 * 86400000]);
if (errors) process.exitCode = 1;
