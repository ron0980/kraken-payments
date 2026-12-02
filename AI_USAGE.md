# AI Usage Disclosure

The original architecture and processing logic (SQLite schema, account matching, deduplication, reporting) were written manually. AI (Claude Code) was then used for the work listed below, with every change reviewed and verified by running the app and tests.

**AI used for:**
- Input validation with zod, so malformed records are skipped instead of failing the run
- Exit-code handling (`main()` returns 0/1) and the skip summary on stderr
- The test suite: designing, writing, and trimming it to 7 tests
- Reconciling the expected report independently (jq over the raw JSON, sqlite3 CLI over the stored deposits)
- README research, drafting, and later updates

---

## Test Generation Prompt

The current suite was built from these requirements:

```
ROLE & CONTEXT
You are a senior test engineer reviewing a Node.js Kraken-payments
transaction processor. The system has these functions:

  - main(dataDir)          → runs the pipeline, prints the report, returns the exit code
  - connect()              → opens SQLite connection
  - initDb(db)             → creates users, accounts, deposits tables
  - seedData(db)           → inserts 8 known users with 9 accounts
  - processTransaction(db, tx)    → matches tx to account, stores deposit in cents
  - processAllTransactions(db, txs) → validates each tx, stores the valid ones, returns the skip count
  - getStatistics(db)      → queries per-user deposit counts and sums
  - formatStatistics(stats) → builds human-readable report string

OBJECTIVE
Write a spec-driven test suite (BDD-style given/when/then names, TDD red-green-refactor):
  1. Acceptance tests drive main() end to end against a temp data directory
     with a real in-memory SQLite database, checking stdout, stderr and exit code
  2. Unit tests mock the DB layer only for what the report cannot show

CONSTRAINTS
  - No bloat: 20% of the tests should cover 80% of the code
  - FIRST: every test passes alone, in random order, and on repeat
  - No test writes to the project directory
  - Expected values are derived independently of the code under test

SUCCESS CRITERIA
  - 7 tests across 2 files (5 acceptance, 2 unit)
  - Acceptance tests cover: the sample files, a file delivered twice, an empty
    directory, bad records and files, and a missing directory (exit 1)
  - Unit tests cover: amounts stored as integer cents, and rollback when a
    transaction fails mid-batch
  - 15 of 16 hand-applied mutations to the business rules are caught; the one
    left is which version of a resent transaction ID wins, which the brief doesn't define
```

---

## README Generation Prompt

```
ROLE & CONTEXT
You are a technical writer producing a README for a take-home assignment.
The project is a Dockerized Node.js/TypeScript transaction processor
that ingests JSON bank files, deduplicates by transaction ID,
matches deposits to known customer accounts via routing + account number,
and reports per-customer totals.

KEY ELEMENTS
- Problem statement: What does the system solve?
- Design decisions: Why did you make architectural choices?
- How to run: Clear, copy-paste-ready commands
- Testing: How to validate the solution
- Implementation details: Highlight the tricky parts
- Key assumptions: What did you assume about the problem?

TONE
Professional and concise. Show thoughtfulness without being verbose. A hiring manager with limited time should immediately understand what you built and why.
```

**Process:** Initial draft (~180 lines) was manually refined to ~45 lines, then extended to the current ~75 lines when validation, exit codes and the new test suite were added.
