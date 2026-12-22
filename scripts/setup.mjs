// Creates (or updates) the daily-sales pipeline, a nightly job and a dashboard.
//   VELDHOST_TOKEN=mpc_… node scripts/setup.mjs <warehouse-database-name>
// The token needs the read and data scopes.
import { readFile, readdir } from 'node:fs/promises';
import { Veldhost } from '@veldhost/sdk';

const databaseName = process.argv[2];
if (!databaseName) throw new Error('usage: setup.mjs <warehouse-database-name>');
const veldhost = new Veldhost({ token: process.env.VELDHOST_TOKEN ?? '' });

/**
 * @template T
 * @param {AsyncIterable<T>} items
 * @param {(item: T) => boolean} matches
 */
async function find(items, matches) {
  for await (const item of items) if (matches(item)) return item;
}

const database = await find(veldhost.paginate('/data/databases'), (d) => d.role === 'warehouse' && d.name === databaseName);
if (!database) throw new Error(`No warehouse database called ${databaseName}`);

// 1. The pipeline: every .sql file in the folder.
const folder = new URL('../pipelines/daily-sales/', import.meta.url);
const names = (await readdir(folder)).filter((name) => name.endsWith('.sql')).sort();
const files = await Promise.all(names.map(async (name) => ({ name, sql: await readFile(new URL(name, folder), 'utf8') })));
const definition = { name: 'daily-sales', target_database_id: database.id, files };

const existing = await find(veldhost.paginate('/pipelines'), (p) => p.name === definition.name);
const { pipeline, compile } = existing
  ? await veldhost.put('/pipelines/{id}', { path: { id: existing.id }, body: { ...definition, version: existing.version } })
  : await veldhost.post('/pipelines', { body: definition });
if (!compile.ok) throw new Error(`The pipeline does not compile:\n${JSON.stringify(compile.errors, null, 2)}`);

const { run } = await veldhost.post('/pipelines/{id}/run', { path: { id: pipeline.id } });
const result = await veldhost.waitForRun(run.id);
if (result.status !== 'succeeded') throw new Error(`Pipeline run ${result.status}: ${result.message ?? result.skip_reason ?? ''}`);
console.log(`Pipeline built, ${result.rows_written} rows written`);

// 2. The dashboard.
const title = 'Sales (sample)';
let uid = (await find(veldhost.paginate('/dashboards'), (d) => d.title === title))?.uid;
if (!uid) {
  const panel = (type, name, sql) => ({ type, title: name, database_id: database.id, sql });
  const { dashboard } = await veldhost.post('/dashboards', {
    body: {
      title,
      time: { from: 'now-180d', to: 'now' },
      panels: [
        panel('stat', 'Revenue', 'SELECT SUM(revenue) AS revenue FROM paid_orders WHERE $__timeFilter(created_at)'),
        panel('timeseries', 'Revenue per day', 'SELECT $__timeGroupAlias(created_at, 1d), SUM(revenue) AS revenue FROM paid_orders WHERE $__timeFilter(created_at) GROUP BY 1 ORDER BY 1'),
        panel('bar', 'Revenue by product', 'SELECT product, SUM(revenue) AS revenue FROM paid_orders WHERE $__timeFilter(created_at) GROUP BY product ORDER BY revenue DESC'),
      ],
    },
  });
  uid = dashboard.uid;
}

// 3. The nightly job: build the tables, then warm the dashboard.
if (!(await find(veldhost.paginate('/jobs'), (j) => j.name === 'daily-sales nightly'))) {
  await veldhost.post('/jobs', {
    body: {
      name: 'daily-sales nightly',
      enabled: true,
      trigger: { kind: 'schedule', cron: '0 2 * * *', timezone: 'Europe/Amsterdam' },
      on_failure: { email: true },
      steps: [
        { type: 'run_pipeline', pipeline_id: pipeline.id },
        { type: 'refresh_dashboard', dashboard_uid: uid, time: { from: 'now-180d', to: 'now' } },
      ],
    },
  });
}
console.log('The job runs every night at 02:00. Open Data → Dashboards in veldhost to see the result.');
