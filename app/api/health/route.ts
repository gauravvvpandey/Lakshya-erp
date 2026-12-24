import { storageMode } from '../../../db';
import { demoSeedEnabled } from '../../../lib/local-store.mjs';

export const dynamic = 'force-dynamic';

export async function GET() {
  const mode = storageMode();
  const messaging =
    process.env.LAKSHYA_OPENWA_ENABLED === 'true' &&
    Boolean(process.env.OPENWA_API_KEY) &&
    Boolean(process.env.OPENWA_BASE_URL)
      ? 'openwa-configured'
      : 'manual';
  return Response.json(
    {
      ok: true,
      version: '2.0.0',
      storageMode: mode,
      sandbox: mode === 'local',
      demoSeed: demoSeedEnabled(),
      messaging,
      timestamp: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
