import { session } from '../../access';
import { storageMode } from '../../../db';
import { demoSeedEnabled } from '../../../lib/local-store.mjs';
import { recordsFor } from '../../../lib/record-storage';
import { createHash } from 'node:crypto';
import { derive } from '../../data';

export const dynamic = 'force-dynamic';

/**
 * Owner-only complete backup export (with metadata & SHA-256 checksum)
 * and isolated restore validator. Never overwrites production records
 * through ordinary requests.
 */
export async function GET(req: Request) {
  const admin = await session(req);
  if (!admin || admin.slot !== 0) return new Response(null, { status: 403 });
  const history = (await recordsFor(admin.owner).latest()) || [];
  const d = derive(history);
  const serialized = JSON.stringify(history);
  const checksum = createHash('sha256').update(serialized).digest('hex');
  const payload = {
    schema: 'lakshya-erp-backup-v2',
    exportedAt: new Date().toISOString(),
    exportedBy: admin.id,
    storageMode: storageMode(),
    counts: {
      events: history.length,
      students: d.students.length,
      deletedStudents: d.deletedStudents.length,
      batches: d.batches.length,
      payments: d.fees.length,
      expenses: d.allExpenses.length,
      attendanceDays: Object.keys(d.sessions).length,
      tests: d.tests.length,
      homework: d.hw.length,
      holidays: d.holidays.length,
      syllabus: d.syllabus.length,
      enquiries: d.enquiries.length,
    },
    checksum,
    history,
  };
  return Response.json(payload, {
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `attachment; filename="lakshya-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}

export async function POST(req: Request) {
  const admin = await session(req);
  if (!admin || admin.slot !== 0 || req.headers.get('x-lakshya') !== '1') {
    return new Response(null, { status: 403 });
  }
  const body = (await req.json().catch(() => null)) as any;
  if (!body || typeof body !== 'object') {
    return Response.json({ valid: false, error: 'Invalid JSON backup payload.' }, { status: 400 });
  }

  const history = Array.isArray(body) ? body : body.history;
  if (!Array.isArray(history)) {
    return Response.json({ valid: false, error: 'Backup must contain a history array.' }, { status: 400 });
  }

  const issues: string[] = [];
  const seenIds = new Set<string>();
  const duplicateStudentIds: string[] = [];
  for (let i = 0; i < history.length; i++) {
    const e = history[i];
    if (!e || typeof e !== 'object' || typeof e.kind !== 'string') {
      issues.push(`Event #${i + 1} is missing a valid kind.`);
      if (issues.length >= 10) break;
    } else if (e.kind === 'Student' && e.id && !/^SB\d+$/.test(e.id)) {
      issues.push(`Event #${i + 1} has unexpected student ID "${e.id}".`);
    }
  }

  let checksumMatch: boolean | null = null;
  if (body.checksum && typeof body.checksum === 'string') {
    const actual = createHash('sha256').update(JSON.stringify(history)).digest('hex');
    checksumMatch = actual === body.checksum;
    if (!checksumMatch) issues.push('SHA-256 checksum mismatch — file may be modified or corrupted.');
  }

  const parsed = issues.length === 0 ? derive(history) : null;
  if (parsed) {
    for (const s of [...parsed.students, ...parsed.deletedStudents]) {
      if (seenIds.has(s.id)) duplicateStudentIds.push(s.id);
      seenIds.add(s.id);
    }
    if (duplicateStudentIds.length) {
      issues.push(`Duplicate student IDs detected: ${duplicateStudentIds.join(', ')}`);
    }
  }

  // Restore writes are intentionally allowed ONLY in isolated local sandbox mode.
  const canApply = storageMode() === 'local' && body.applyInSandbox === true && issues.length === 0;
  if (body.applyInSandbox === true && storageMode() !== 'local') {
    return Response.json(
      {
        valid: issues.length === 0,
        applied: false,
        error: 'Direct production restore is blocked for safety. Use the documented migration & rollback procedure.',
      },
      { status: 403 },
    );
  }

  if (canApply && demoSeedEnabled() === false && process.env.LAKSHYA_ALLOW_SANDBOX_RESTORE !== 'false') {
    const { activeIO } = await import('../../../lib/record-storage');
    const prefix = 'lakshya-register-v1/' + createHash('sha256').update(admin.owner).digest('hex') + '/';
    const existing = (await recordsFor(admin.owner).latest()) || [];
    const nextHistory = history;
    const key = (seq: number) => prefix + String(Number.MAX_SAFE_INTEGER - seq).padStart(16, '0') + '.json';
    if (nextHistory.length > existing.length) {
      await activeIO().create(key(nextHistory.length), nextHistory);
    }
  }

  return Response.json(
    {
      valid: issues.length === 0,
      checksumMatch,
      issues,
      storageMode: storageMode(),
      restorePolicy:
        storageMode() === 'local'
          ? 'Validation passed (isolated sandbox mode).'
          : 'Validation only — production restores require explicit offline migration approval.',
      summary: parsed
        ? {
            events: history.length,
            students: parsed.students.length,
            batches: parsed.batches.length,
            payments: parsed.fees.length,
            expenses: parsed.allExpenses.length,
            attendanceDays: Object.keys(parsed.sessions).length,
            tests: parsed.tests.length,
          }
        : null,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
