import { mkdtempSync, copyFileSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { main } from '../src/index';

const SAMPLES = join(__dirname, '..', 'data');

// Reconciled independently of this code: jq over data/*.json and the sqlite3 CLI over the stored deposits.
const EXPECTED_REPORT = [
  'Deposited for Jadzia Dax: count=6 sum=3160.73 USD',
  'Deposited for James T. Kirk: count=5 sum=2087.89 USD',
  'Deposited for Jean-Luc Picard: count=3 sum=1573.55 USD',
  'Deposited for Jonathan Archer: count=7 sum=3763.39 USD',
  'Deposited for Leonard McCoy: count=3 sum=839.65 USD',
  'Deposited for Montgomery Scott: count=4 sum=2360.65 USD',
  'Deposited for Spock: count=10 sum=5312.81 USD',
  'Deposited for Wesley Crusher: count=3 sum=1694.19 USD',
  'Deposited without known user: count=4 sum=1786.67 USD',
  'Smallest valid deposit: 140.67 USD',
  'Largest valid deposit: 988.53 USD',
].join('\n');

const jadzia = { routing_number: '011000015', account_number: '6622085487' };
const sender = { routing_number: '999', account_number: '999' };

let dir: string;
let stdout: jest.SpyInstance;
let stderr: jest.SpyInstance;

function dataDir(files: string[] = []): string {
  for (const f of files) copyFileSync(join(SAMPLES, f), join(dir, f));
  return dir;
}

function errors(): string {
  return stderr.mock.calls.map(c => c.join(' ')).join('\n');
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'deposits-'));
  stdout = jest.spyOn(console, 'log').mockImplementation(() => {});
  stderr = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
  rmSync(dir, { recursive: true, force: true });
});

describe('running the deposit report', () => {
  test('given the sample files, prints the 11-line report and exits 0', async () => {
    const code = await main(dataDir(['sample1.json', 'sample2.json']));

    expect(code).toBe(0);
    expect(stdout).toHaveBeenCalledTimes(1);
    expect(stdout).toHaveBeenCalledWith(EXPECTED_REPORT);
    expect(stderr).not.toHaveBeenCalled();
  });

  test('given the same file delivered twice, totals are unchanged', async () => {
    dataDir(['sample1.json', 'sample2.json']);
    copyFileSync(join(SAMPLES, 'sample1.json'), join(dir, 'sample1-again.json'));

    const code = await main(dir);

    expect(code).toBe(0);
    expect(stdout).toHaveBeenCalledWith(EXPECTED_REPORT);
  });

  test('given an empty data directory, prints a zero report and exits 0', async () => {
    const code = await main(dataDir());

    expect(code).toBe(0);
    const out = stdout.mock.calls[0][0] as string;
    expect(out.split('\n')).toHaveLength(11);
    expect(out).toContain('Deposited for Spock: count=0 sum=0.00 USD');
    expect(out).toContain('Smallest valid deposit: 0.00 USD');
  });
});

describe('when the input is partly bad', () => {
  test('skips bad records and files, reports a skip summary, and still exits 0', async () => {
    writeFileSync(join(dir, 'mixed.json'), JSON.stringify({
      transactions: [
        { id: 'good', to: jadzia, from: sender, amount: { amount: 100, currency: 'USD' } },
        { id: 'no-to', from: sender, amount: { amount: 5, currency: 'USD' } },
        { id: 'str-amount', to: jadzia, from: sender, amount: { amount: '5', currency: 'USD' } },
        { id: undefined, to: jadzia, from: sender, amount: { amount: 5, currency: 'USD' } },
        null,
      ],
    }));
    writeFileSync(join(dir, 'broken.json'), '{ not json');
    writeFileSync(join(dir, 'no-array.json'), JSON.stringify({ transactions: { oops: true } }));

    const code = await main(dir);

    expect(code).toBe(0);
    expect(stdout.mock.calls[0][0]).toContain('Deposited for Jadzia Dax: count=1 sum=100.00 USD');
    expect(errors()).toContain('Skipped 4 invalid transaction(s) and 2 unreadable file(s)');
  });
});

describe('when the run cannot complete', () => {
  test('given a missing data directory, logs the error and exits 1', async () => {
    const code = await main(join(dir, 'does-not-exist'));

    expect(code).toBe(1);
    expect(stdout).not.toHaveBeenCalled();
    expect(errors()).toMatch(/ENOENT/);
  });
});
