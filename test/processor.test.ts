import { Database } from 'sqlite3';
import { processAllTransactions, processTransaction } from '../src/processor';
import { run, get } from '../src/db';

jest.mock('../src/db');

test('stores 0.29 as 29 integer cents, not the float 0.29 * 100', async () => {
  (run as jest.Mock).mockResolvedValue({});
  (get as jest.Mock).mockResolvedValue({ id: 1 });

  await processTransaction({} as Database, {
    id: 'tx-c',
    to: { routing_number: '1', account_number: '2' },
    from: { routing_number: '0', account_number: '0' },
    amount: { amount: 0.29, currency: 'USD' }
  });

  const insert = (run as jest.Mock).mock.calls.find(c => c[1].includes('INTO deposits'));
  expect(insert[2][2]).toBe(29);
});

test('rolls back the batch and rethrows when the account lookup fails', async () => {
  const accountLookupFails = null;
  (run as jest.Mock).mockResolvedValue({});
  (get as jest.Mock).mockResolvedValue(accountLookupFails);

  const tx = {
    id: 'tx-1',
    to: { routing_number: '123', account_number: '456' },
    from: { routing_number: '0', account_number: '0' },
    amount: { amount: 100, currency: 'USD' }
  };

  await expect(processAllTransactions({} as Database, [tx]))
    .rejects.toThrow('Failed to find account after insertion: 123/456');

  const sql = (run as jest.Mock).mock.calls.map(c => c[1]);
  expect(sql).toContain('ROLLBACK');
  expect(sql).not.toContain('COMMIT');
});
