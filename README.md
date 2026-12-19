# CartScope · E-Commerce Sales & Customer Analytics

[Live dashboard](https://cartscope-analytics.vigilantseal256.chatgpt.site) · [55 SQL queries](sql/05_analysis.sql) · [Database schema](sql/01_schema.sql) · [Execution plans](reports/query-plans.txt)

CartScope uses **MySQL 8.4** to analyse 17,637 simulated orders from 16 Indian cities. Explore product margins, returning customers, refunds and monthly sales through an interactive dashboard. The dataset covers December 2024 through November 2026. All customer records are fictional.

## Findings

| Question | What the data shows | Query |
| --- | --- | --- |
| Did sales fall in November 2026? | Revenue fell 20.33% from October but rose 25.11% compared with November 2025. | Q02, Q03 |
| Which category led on profit? | Fashion generated ₹63.79 lakh in gross profit, ahead of electronics at ₹63.30 lakh. Electronics led on revenue. | Q23 |
| How concentrated were sales? | 39 of 80 products contributed at least 80% of revenue. | Q27 |
| How many buyers returned? | 2,558 of 3,095 buyers made multiple purchases over the 24 months. Q19 compares cohorts over a fixed one-month window. | Q14, Q19 |
| Does revenue reconcile? | Order, item, customer and product totals all equal ₹5,03,97,574 across 15,617 completed sales. | Q53 |

These findings describe the simulated dataset. The dashboard initially shows the last 12 months. The SQL library covers the full 24 months.

## Try it

Open [the live demo](https://cartscope-analytics.vigilantseal256.chatgpt.site) or download the project and open **docs/index.html** in a recent browser. No database account is needed to explore the saved results.

1. Filter by region or sales channel. Compare revenue with the preceding period.
2. Select a category in the chart, then open a product for its channel breakdown.
3. Open a customer to see their orders. Filter the directory to repeat buyers and export the matching rows.
4. Find Q25 in the SQL library to see a window function rank products within each category. Try Q53 to check the totals.

## Run the SQL

Connect to a local MySQL 8.4 instance with permission to create a schema, tables, views, routines and triggers. Choose an instance where the database **cartscope_demo** does not already exist. Run the entire [Install.sql](Install.sql) file once in MySQL Workbench, or run the following commands from the MySQL client started in the project root.

```sql
SOURCE Install.sql
USE cartscope_demo;
SELECT COUNT(*) AS placed FROM orders;
SELECT COUNT(*) AS completed, SUM(revenue) AS net_revenue FROM v_sales;
CALL sales_between('2026-09-01', '2026-12-01');
CALL customer_report(3304);
```

The installer includes the sample data. Run selected statements from [the analysis library](sql/05_analysis.sql). [Procedure examples](sql/07_examples.sql) also demonstrate a status change and rollback.

## Design and validation

```mermaid
flowchart TD
  C["Customers"] -->|"place"| O["Orders"]
  O -->|"contain"| I["Order items"]
  P["Products"] -->|"appear in"| I
  I -->|"can receive"| R["Reviews"]
  O -->|"have a payment attempt"| M["Payments"]
  O -->|"record changes in"| A["Order status log"]
```

**Revenue** includes captured payments on delivered orders. Cancelled, returned and pending orders are excluded. The model supports full refunds and assumes a single payment attempt per order. Prices exclude shipping and taxes.

**Basket totals** use one row per order in `v_sales`. Product reports use `v_lines` and sum quantity times discounted unit price. This avoids counting the payment once for every item in the basket. Gross profit subtracts the catalogue cost of the units sold.

**Customer analysis** includes observed lifetime spending, recency, frequency, monetary scores and next-month retention. The last acquisition month is excluded from retention because its following month falls outside the dataset.

**Performance** was measured using [EXPLAIN ANALYZE](sql/06_explain.sql). For one week of delivered orders, a full scan read 17,637 rows. The covering index on status and timestamp read 214 matching entries. Both queries returned the same count. [Recorded plans](reports/query-plans.txt) show the scans and timings for this sample.

## Reproduce the project

The dashboard embeds its MySQL results and recalculates filters in the browser. It uses no server credentials. To rebuild from the included snapshot, run the following from the repository root with Python 3.10 or newer.

```bash
python tools/refresh.py --offline
```

To run the [16 database checks](tests/check_mysql.py) and refresh results from local MySQL, first install the schema, then run the following commands. Substitute your local MySQL username. Passwords are prompted for locally.

```bash
python -m pip install -r requirements.txt
python tests/check_mysql.py --user root
python tools/refresh.py --user root
```

The tests expect the original dataset. Changes made by the constraint and trigger tests are rolled back. [Recorded test results](reports/test-results.txt) are included.

The refresh writes `web/snapshot.b64` and `docs/index.html`. Use fictional data only. The HTML includes the exported rows. To regenerate the sample CSVs and combined installer, run `python tools/generate.py` with Python 3.12.

## Repository guide

| Folder | Contents |
| --- | --- |
| [sql](sql) | Tables, seed inserts, five views, two stored procedures, two triggers, indexes and reports |
| [data](data) | Six synthetic CSV tables |
| [web](web) | Template, CSS, JavaScript, compressed sample data and [Inter font license](web/OFL.txt) |
| [docs](docs) | Generated, self-contained entry page for GitHub Pages |
| [tools](tools) | Deterministic data generator and snapshot builder |
| [reports](reports) | Sample execution plans, test results and procedure output |

To host this copy with GitHub Pages, publish the **main** branch from **/docs**. Commit the rebuilt HTML after changing the source or refreshing the snapshot.
