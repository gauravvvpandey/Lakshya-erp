import { getDb } from '../db';
import { access, sessions } from '../db/schema';
import { eq } from 'drizzle-orm';

export type Login = { exactId?: boolean; id: string; salt: string; hash: string; iterations: number };

const encode = (s: string) => new TextEncoder().encode(s);
const hex = (b: ArrayBuffer) =>
  Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, '0')).join('');

export const random = () => hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
export const digest = async (s: string) => hex(await crypto.subtle.digest('SHA-256', encode(s)));

export async function hash(password: string, salt: string, iterations: number) {
  const key = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(
    await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations, salt: encode(salt) }, key, 256),
  );
}

export async function createLogin(id: string, password: string): Promise<Login> {
  const salt = random();
  let iterations = 600000;
  try {
    return { exactId: true, id, salt, iterations, hash: await hash(password, salt, iterations) };
  } catch (err) {
    // Some runtimes cap Web Crypto PBKDF2 at 100,000 iterations.
    if (!/iteration|100000/i.test(String(err))) throw err;
    iterations = 100000;
    return { exactId: true, id, salt, iterations, hash: await hash(password, salt, iterations) };
  }
}

export async function matches(a: Login, p: string) {
  const computed = await hash(p, a.salt, a.iterations);
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= computed.charCodeAt(i) ^ a.hash.charCodeAt(i);
  return diff === 0;
}

export const config = async () => (await getDb().select().from(access).where(eq(access.id, 1)))[0];

export const secureCookies =
  process.env.NODE_ENV !== 'development' && process.env.LAKSHYA_INSECURE_LOCAL_COOKIE !== '1';
export const production = secureCookies;
export const cookie = secureCookies ? '__Host-lakshya' : 'lakshya_local';

export const token = (req: Request) =>
  req.headers
    .get('cookie')
    ?.split(';')
    .map((v) => v.trim())
    .find((v) => v.startsWith(cookie + '='))
    ?.slice(cookie.length + 1);

export async function session(req: Request) {
  const raw = token(req);
  if (!raw || !/^[a-f0-9]{64}$/.test(raw)) return null;
  const [entry] = await getDb().select().from(sessions).where(eq(sessions.digest, await digest(raw)));
  if (!entry || entry.expires <= Date.now()) return null;
  const state = await config();
  if (!state) return null;
  const users: Login[] = JSON.parse(state.accounts);
  if (users[entry.slot]?.salt !== entry.revision) return null;
  return { owner: state.owner, slot: entry.slot, expires: entry.expires, id: users[entry.slot].id };
}
