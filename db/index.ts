import { drizzle } from 'drizzle-orm/sqlite-proxy';
import { get, put } from '@vercel/blob';
import { DatabaseSync } from 'node:sqlite';
import * as schema from './schema';
import { storageMode, localTableRead, localTableWrite } from '../lib/local-store.mjs';

const tables = {
  access: ['id', 'owner', 'accounts', 'attempts', 'reset'],
  sessions: ['digest', 'slot', 'revision', 'expires'],
  monthly: ['owner', 'period', 'student', 'status'],
  events: ['owner', 'seq', 'data', 'stamp'],
};
const ddl = {
  access: 'id integer primary key, owner text, accounts text, attempts integer, reset integer',
  sessions: 'digest text primary key, slot integer, revision text, expires integer',
  monthly: 'owner text, period text, student text, status text, primary key(owner,period,student)',
  events: 'owner text, seq integer, data text, stamp text, primary key(owner,seq)',
};

const pathFor = (table: string) => 'lakshya-db-v1/' + table + '.json';

const db = drizzle(async (query, args, method) => {
  const match = query.match(/(?:from|into|update)\s+[`"](access|events|monthly|sessions)[`"]/i);
  if (!match) throw Error('Unsupported SQL query');
  const table = match[1] as keyof typeof tables;
  const pathname = pathFor(table);
  const reading = /^\s*select\b/i.test(query);
  const useLocal = storageMode() === 'local';

  for (let attempt = 0; attempt < 8; attempt++) {
    let rows: any[];
    let currentEtag: string | null = null;
    let exists = false;

    if (useLocal) {
      const state = localTableRead(pathname);
      rows = state.rows;
      currentEtag = state.etag;
      exists = state.exists;
    } else {
      const current = await get(pathname, { access: 'private', useCache: false });
      if (current && (!current.stream || current.statusCode !== 200)) {
        throw Error('Private storage unavailable');
      }
      rows = current ? await new Response(current.stream).json() : [];
      exists = Boolean(current);
      currentEtag = current ? current.blob.etag : null;
    }

    if (!Array.isArray(rows)) throw Error('Invalid storage');
    const sql = new DatabaseSync(':memory:');
    let result: any;
    let next: any;
    try {
      sql.exec('create table ' + table + ' (' + ddl[table] + ')');
      const insert = sql.prepare('insert into ' + table + ' values(' + tables[table].map(() => '?').join(',') + ')');
      for (const row of rows) insert.run(...row);
      const stmt = sql.prepare(query);
      stmt.setReturnArrays(true);
      result = method === 'run' ? [] : method === 'get' ? stmt.get(...args) : stmt.all(...args);
      if (method === 'run') stmt.run(...args);
      if (reading) return { rows: result };
      const select = sql.prepare('select ' + tables[table].join(',') + ' from ' + table);
      select.setReturnArrays(true);
      next = select.all();
    } finally {
      sql.close();
    }

    if (JSON.stringify(rows) === JSON.stringify(next)) return { rows: result };
    try {
      if (useLocal) {
        localTableWrite(pathname, next, exists ? currentEtag : null);
      } else {
        await put(pathname, JSON.stringify(next), {
          access: 'private',
          allowOverwrite: exists,
          addRandomSuffix: false,
          contentType: 'application/json',
          ...(exists && currentEtag ? { ifMatch: currentEtag } : {}),
        });
      }
      return { rows: result };
    } catch (error: any) {
      if (attempt === 7) throw error;
      if (!/precondition|etag|already exists|conflict|overwrite/i.test(String(error?.message || error))) throw error;
      await new Promise((r) => setTimeout(r, 40 * (attempt + 1)));
    }
  }
  throw Error('Storage conflict; retry');
}, { schema });

export const getDb = () => db;
export { storageMode };
