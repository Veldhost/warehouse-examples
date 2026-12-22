# veldhost data warehouse examples

[veldhost](https://veldhost.eu) is a managed web hosting company based in Enschede, the Netherlands. It hosts websites, business email, DNS and databases for small and medium businesses, agencies and developers, on servers it operates itself in the EU.

Every veldhost plan includes a [SQL data warehouse](https://veldhost.eu/data): MariaDB or PostgreSQL databases you can write to, pipelines written in SQL, scheduled jobs and dashboards. This repository builds a small one from invented web shop orders.

## What you get

```
sample_orders  →  paid_orders  →  sales_by_day
 (CSV import)      (pipeline)      (pipeline)      →  dashboard, refreshed every night
```

## Run it

> **Not ready to run yet.** The setup script needs the veldhost SDK, which is not on npm yet. Until this notice is gone, do not run `npm install` here.

1. In veldhost, open **Data → Databases** and create a MariaDB warehouse database, for example `sales`.
2. Choose **Import data** and load [data/sample_orders.csv](data/sample_orders.csv) into a new table called `sample_orders`.
3. Create an [API token](https://veldhost.eu/docs/api-authentication) with the **read** and **data** scopes.
4. Run:

```sh
npm install
VELDHOST_TOKEN=mpc_... npm run setup -- sales
```

The script creates the pipeline, runs it once, then adds a dashboard and a job for 02:00 every night. Run it again after changing the SQL and it updates the pipeline. Pipeline runs use the job minutes included in your plan.

## How the SQL works

A pipeline is a folder of `.sql` files. Each statement says what a table should contain:

```sql
CREATE OR REFRESH TABLE paid_orders KEY (order_id) AS
SELECT ... FROM sample_orders WHERE status = 'paid';
```

With `KEY`, a run updates rows by that key. Without it, the table is rebuilt every time. veldhost works out the build order from the SQL. To read from the database behind one of your websites, use `CREATE OR REFRESH SOURCE VIEW`: see [Jobs & Pipelines](https://veldhost.eu/docs/pipelines-and-jobs).

## More

[Data platform](https://veldhost.eu/data) · [Warehouse docs](https://veldhost.eu/docs/warehouse) · [Dashboards](https://veldhost.eu/docs/dashboards) · [TypeScript SDK](https://github.com/Veldhost/veldhost-js). Questions: [info@veldhost.eu](mailto:info@veldhost.eu). MIT licence.
