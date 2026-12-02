import { Database } from 'sqlite3';
import { run, get } from './db';
import { Transaction, TransactionSchema } from './types';

export async function processTransaction(db: Database, tx: Transaction): Promise<void> {
  const { id, to, amount } = tx;
  const { routing_number, account_number } = to;
  const { amount: val, currency } = amount;

  await run(db, 'INSERT OR IGNORE INTO accounts (user_id, routing_number, account_number) VALUES (?, ?, ?)', [null, routing_number, account_number]);

  const acct = await get<{ id: number }>(db, 'SELECT id FROM accounts WHERE routing_number = ? AND account_number = ?', [routing_number, account_number]);
  if (!acct) {
    throw new Error(`Failed to find account after insertion: ${routing_number}/${account_number}`);
  }

  const cents = Math.round(val * 100);
  await run(db, `
    INSERT OR IGNORE INTO deposits (id, account_id, amount, currency)
    VALUES (?, ?, ?, ?)
  `, [id, acct.id, cents, currency]);
}

export async function processAllTransactions(db: Database, transactions: unknown[]): Promise<{ skipped: number }> {
  let skipped = 0;
  await run(db, 'BEGIN');
  try {
    for (const raw of transactions) {
      const parsed = TransactionSchema.safeParse(raw);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const id = (raw as { id?: unknown } | null)?.id ?? '?';
        console.error(`Skipping transaction ${id}: ${issue.path.join('.')} ${issue.message}`);
        skipped++;
        continue;
      }
      await processTransaction(db, parsed.data);
    }
    await run(db, 'COMMIT');
    return { skipped };
  } catch (err) {
    await run(db, 'ROLLBACK');
    throw err;
  }
}
