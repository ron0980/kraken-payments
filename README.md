# Kraken Fiat Payments: Deposit Processor

A dockerized Node.js/TypeScript application that ingests bank transaction files, identifies valid deposits against known customer accounts, stores them in SQLite, and reports per-customer totals.

## Running

```bash
docker-compose up
```

## Local Development

Install dependencies locally for IDE support and running tests:

```bash
npm install
npm run build
npm test
```

## How It Works

1. Connects to SQLite and seeds the 8 known customer accounts
2. Reads every `.json` file from `data/` (picks up additional files automatically during scoring)
3. Validates each transaction against a zod schema. Malformed records are logged to stderr and skipped, so one bad record doesn't fail the whole file
4. Matches each transaction's destination `(routing_number, account_number)` pair to a known customer
5. Inserts deposits into the database. Duplicates are skipped via `INSERT OR IGNORE` on the transaction ID primary key
6. Transactions to unknown accounts are stored with `user_id = NULL` and reported separately
7. Queries the database for per-customer aggregates and prints the 11-line report to stdout

## Project Structure

```
src/
  index.ts          Entry point, orchestrates the pipeline
  db.ts             SQLite connection, schema, seed data, query helpers
  processor.ts      Transaction processing and deposit insertion
  reporter.ts       Aggregation queries and output formatting
  types.ts          Zod transaction schema and report types
test/
  acceptance.test.ts    Spec tests: full pipeline, stdout/stderr, exit codes
  processor.test.ts     Unit tests for what the report can't show (cents, rollback)
  use-memory-db.ts      Points DB_PATH at :memory: so tests never touch deposits.db
data/
  sample1.json      23 transactions
  sample2.json      22 transactions
```

## Design Decisions

- **SQLite**: no separate server needed, ACID-compliant, fits a single-run batch model
- **Dedup via primary key**: transaction ID is the PK on deposits; `INSERT OR IGNORE` makes dedup atomic at the DB layer
- **Routing + account matching**: composite pair, not account number alone (Spock has two accounts at different banks)
- **`--build-from-source` in Docker**: compiles the native `sqlite3` addon inside the container to avoid glibc mismatch with the host OS

## Testing

Run tests in Docker:

```bash
docker compose run --rm test
```

Or locally:

```bash
npm test
```

Seven tests, kept deliberately small:

**Acceptance tests** ([acceptance.test.ts](test/acceptance.test.ts)) run `main()` against a temp data directory with a real in-memory SQLite db, and check the exact 11-line report, the skip summary on stderr, and the exit code. Scenarios: the sample files, a file delivered twice, an empty directory, bad records and files, and a missing directory. The expected report was reconciled independently with `jq` over the raw JSON and the `sqlite3` CLI over the stored deposits.

**Unit tests** ([processor.test.ts](test/processor.test.ts)) mock the DB for the two things the report can't show: amounts are stored as integer cents, and a failure mid-batch rolls back.

Exit codes: `0` on success, including when bad records or files were skipped (they're listed on stderr); `1` when the run can't complete (e.g. the db can't be opened or `data/` is missing).
