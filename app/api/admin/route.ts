import { getDb, storageMode } from '../../../db';
import { access, sessions } from '../../../db/schema';
import { eq, and, lt, or, sql } from 'drizzle-orm';
import { config, session, token, digest, production, cookie, random, createLogin, matches, type Login } from '../../access';
import { demoSeedEnabled } from '../../../lib/local-store.mjs';
import { recordsFor } from '../../../lib/record-storage';
import { buildSyntheticHistory } from '../../../lib/seed-data.mjs';

export const dynamic = 'force-dynamic';
const ttl = 8 * 3600;

function reply(body: object, status = 200, value?: string) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Storage-Mode': storageMode(),
  });
  if (value !== undefined) {
    headers.set(
      'Set-Cookie',
      cookie + '=' + value + '; HttpOnly; Path=/; SameSite=Strict; Max-Age=' + (value ? ttl : 0) + (production ? '; Secure' : ''),
    );
  }
  return Response.json(body, { status, headers });
}

const fail = (error: string, status = 400) => reply({ error }, status);

// First use is allowed only inside the owner-exclusive hosted site (or isolated local sandbox).
async function installer(code: string) {
  const expected = process.env.LAKSHYA_SETUP_HASH;
  if (expected && (await digest(code)) === expected) return 'lakshya-owner';
  if (storageMode() === 'local' && !expected && code.length >= 4) return 'lakshya-sandbox';
  return null;
}

async function seedIfSandboxEmpty(owner: string) {
  if (!demoSeedEnabled()) return;
  const store = recordsFor(owner);
  const existing = await store.latest().catch(() => null);
  if (existing && existing.length > 0) return;
  const seed = buildSyntheticHistory();
  // Save full synthetic history as a single clean initial snapshot.
  const { activeIO } = await import('../../../lib/record-storage');
  const { createHash } = await import('node:crypto');
  const prefix = 'lakshya-register-v1/' + createHash('sha256').update(owner).digest('hex') + '/';
  const key = (seq: number) => prefix + String(Number.MAX_SAFE_INTEGER - seq).padStart(16, '0') + '.json';
  await activeIO().create(key(seed.length), seed);
}

export async function GET(req: Request) {
  try {
    const state = await config();
    const mode = storageMode();
    const seeded = demoSeedEnabled();
    if (!state) {
      return reply({
        setup: Boolean(process.env.LAKSHYA_SETUP_HASH) || mode === 'local',
        mode,
        sandbox: mode === 'local',
        demoSeed: seeded,
      });
    }
    const user = await session(req);
    if (!user) return reply({ setup: false, mode, sandbox: mode === 'local', demoSeed: seeded });
    return reply({
      id: user.id,
      slot: user.slot,
      expires: user.expires,
      mode,
      sandbox: mode === 'local',
      demoSeed: seeded,
      ids: user.slot === 0 ? JSON.parse(state.accounts).map((x: Login) => x.id) : [user.id],
    });
  } catch (err: any) {
    console.error('Lakshya auth check failed', err?.name || 'Error');
    return fail('Authentication service temporarily unavailable.', 503);
  }
}

export async function POST(req: Request) {
  if (
    req.headers.get('x-lakshya') !== '1' ||
    !req.headers.get('content-type')?.startsWith('application/json') ||
    req.headers.get('sec-fetch-site') === 'cross-site'
  ) {
    return fail('Access denied', 403);
  }

  const db = getDb();
  const data = (await req.json().catch(() => null)) as Record<string, string> | null;
  if (!data || Object.values(data).some((v) => typeof v !== 'string')) return fail('Invalid input.');

  const { action, password = '', second = '', current = '' } = data;
  const { id = '', other = '' } = data;
  // Admin names have NO unnecessary character restrictions — only non-empty check.
  const valid = (x: string) => x.trim().length > 0;
  const validPassword = (x: string) => Array.from(x).length >= 8;

  if (action === 'logout') {
    const raw = token(req);
    if (raw) await db.delete(sessions).where(eq(sessions.digest, await digest(raw)));
    return reply({ ok: true }, 200, '');
  }

  const state = await config();
  if (!state) {
    const owner = await installer(data.setupCode || '');
    if (action !== 'setup' || !owner) return fail('Enter the private owner setup code.', 403);
    if (!valid(id) || !valid(other) || id === other) return fail('Enter two different admin IDs.');
    if (!validPassword(password) || !validPassword(second)) {
      return fail('Each password must be at least 8 characters.');
    }
    const accounts = JSON.stringify([await createLogin(id, password), await createLogin(other, second)]);
    const created = await db
      .insert(access)
      .values({ id: 1, owner, accounts, attempts: 0, reset: 0 })
      .onConflictDoNothing()
      .returning({ id: access.id });
    if (created.length) {
      await seedIfSandboxEmpty(owner);
      return reply({ created: true });
    }
    return fail('Already set up. Reload and sign in.', 409);
  }

  if (!['login', 'change', 'transfer'].includes(action)) return fail('Reload and sign in.', 409);
  const now = Date.now();
  const users: Login[] = JSON.parse(state.accounts);
  const user = action !== 'login' ? await session(req) : null;
  if (action !== 'login' && !user) return fail('Sign in again.', 401);

  const allowed = await db
    .update(access)
    .set({
      attempts: sql`case when "reset" <= ${now} then 1 else "attempts"+1 end`,
      reset: sql`case when "reset" <= ${now} then ${now + 600000} else "reset" end`,
    })
    .where(and(eq(access.id, 1), or(lt(access.attempts, 8), lt(access.reset, now))))
    .returning({ id: access.id });
  if (!allowed.length) return fail('Too many attempts. Try again in 10 minutes.', 429);

  const slot = user ? user.slot : users.findIndex((x) => x.id === id);
  const loginSlot =
    slot < 0 && !user ? users.findIndex((x) => !x.exactId && x.id === id.trim().toLowerCase()) : slot;
  if (!(await matches(users[loginSlot] || users[0], user ? current : password)) || loginSlot < 0) {
    return fail('Check your ID and password.', 403);
  }
  await db.update(access).set({ attempts: 0 }).where(eq(access.id, 1));

  if (action === 'transfer') {
    if (user?.slot !== 0 || user.id !== users[0].id) return fail('Owner only.', 403);
    const bytes = new TextEncoder().encode(state.accounts);
    return reply({ value: btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')) });
  }

  if (user) {
    const target = Number(data.target);
    if (![0, 1].includes(target) || (slot !== 0 && target !== slot)) return fail('Access denied.', 403);
    if (!valid(id) || id === users[1 - target].id) return fail('Enter a unique admin ID.');
    if (!validPassword(password)) return fail('Use at least 8 characters for the new password.');
    users[target] = await createLogin(id, password);
    const changed = await db
      .update(access)
      .set({ accounts: JSON.stringify(users) })
      .where(and(eq(access.id, 1), eq(access.accounts, state.accounts)))
      .returning({ id: access.id });
    if (!changed.length) return fail('Account changed. Reload the page.', 409);
    await db.delete(sessions).where(eq(sessions.slot, target));
    return reply({ changed: true }, 200, target === slot ? '' : undefined);
  }

  await seedIfSandboxEmpty(state.owner);
  const raw = random();
  await db.delete(sessions).where(lt(sessions.expires, now));
  await db
    .insert(sessions)
    .values({ digest: await digest(raw), slot: loginSlot, revision: users[loginSlot].salt, expires: now + ttl * 1000 });
  return reply({ ok: true }, 200, raw);
}
