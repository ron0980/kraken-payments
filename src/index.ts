import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { Database } from 'sqlite3';
import { connect, initDb, seedData } from './db';
import { processAllTransactions } from './processor';
import { getStatistics, formatStatistics } from './reporter';

const DATA_DIR = join(__dirname, '..', 'data');

async function processFiles(db: Database, dataDir: string) {
  let badTx = 0;
  let badFiles = 0;
  const files = readdirSync(dataDir).filter(f => f.endsWith('.json'));

  for (const file of files) {
    let content;
    try {
      content = JSON.parse(readFileSync(join(dataDir, file), 'utf8'));
    } catch (err) {
      console.error(`Skipping ${file}, bad JSON: ${err instanceof Error ? err.message : err}`);
      badFiles++;
      continue;
    }
    if (!Array.isArray(content?.transactions)) {
      console.error(`Skipping ${file}, no transactions array`);
      badFiles++;
      continue;
    }
    const { skipped } = await processAllTransactions(db, content.transactions);
    badTx += skipped;
  }
  return { badTx, badFiles };
}

type ExitCode = 0 | 1;

export async function main(dataDir = DATA_DIR): Promise<ExitCode> {
  let db: Database | undefined;
  try {
    db = await connect();
    await initDb(db);
    await seedData(db);
    const { badTx, badFiles } = await processFiles(db, dataDir);

    const stats = await getStatistics(db);
    console.log(formatStatistics(stats));

    if (badTx || badFiles) {
      console.error(`Skipped ${badTx} invalid transaction(s) and ${badFiles} unreadable file(s)`);
    }
    return 0;
  } catch (err) {
    console.error('Error:', err);
    return 1;
  } finally {
    if (db) db.close();
  }
}

if (require.main === module) {
  main().then(code => {
    process.exitCode = code;
  });
}
