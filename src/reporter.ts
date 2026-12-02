import { Database } from 'sqlite3';
import { all, get } from './db';
import { Statistics, UserStats } from './types';

export async function getStatistics(db: Database): Promise<Statistics> {
  const rows = await all<{ name: string; count: number; sum: number | null }>(db, `
    SELECT users.name, COUNT(deposits.id) as count, SUM(deposits.amount) as sum
    FROM users
    LEFT JOIN accounts ON accounts.user_id = users.id
    LEFT JOIN deposits ON deposits.account_id = accounts.id
    GROUP BY users.name ORDER BY users.name
  `);

  const perUser: UserStats[] = rows.map(row => ({
    name: row.name,
    count: row.count,
    sum: ((row.sum ?? 0) / 100).toFixed(2)
  }));

  const unknownRow = await get<{ count: number; sum: number | null }>(db, `
    SELECT COUNT(*) as count, SUM(amount) as sum
    FROM deposits
    JOIN accounts ON deposits.account_id = accounts.id
    WHERE accounts.user_id IS NULL
  `);

  const unknown = {
    count: unknownRow!.count,
    sum: ((unknownRow!.sum ?? 0) / 100).toFixed(2)
  };

  const minMax = await get<{ min: number | null; max: number | null }>(db, 'SELECT MIN(amount) as min, MAX(amount) as max FROM deposits');
  const min = ((minMax?.min ?? 0) / 100).toFixed(2);
  const max = ((minMax?.max ?? 0) / 100).toFixed(2);

  return {
    users: perUser,
    unknown,
    min,
    max
  };
}

export function formatStatistics(stats: Statistics): string {
  let output = '';
  for (const user of stats.users) {
    output += `Deposited for ${user.name}: count=${user.count} sum=${user.sum} USD\n`;
  }
  output += `Deposited without known user: count=${stats.unknown.count} sum=${stats.unknown.sum} USD\n`;
  output += `Smallest valid deposit: ${stats.min} USD\n`;
  output += `Largest valid deposit: ${stats.max} USD`;
  return output;
}
