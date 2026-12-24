import { session } from "../../access";
import { demoSeedEnabled } from "../../../lib/local-store.mjs";

export const dynamic = "force-dynamic";

// Tiny clean SVG->not PNG, so we embed a minimal handwritten-style transparent PNG
// sample ONLY when running in explicit synthetic demo sandbox without a real signature.
const SAMPLE_SIG_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="120" viewBox="0 0 320 120"><path d="M28 86 C42 28, 66 22, 62 72 C58 98, 92 52, 108 66 C122 78, 132 42, 148 64 C162 84, 178 44, 198 62 C216 78, 240 50, 290 56" fill="none" stroke="#3c2d21" stroke-width="4.5" stroke-linecap="round"/><path d="M36 96 Q155 82 282 90" fill="none" stroke="#8b6236" stroke-width="2" stroke-linecap="round" opacity="0.65"/><text x="160" y="114" font-family="sans-serif" font-size="11" fill="#6d482b" text-anchor="middle" opacity="0.75">SAMPLE SANDBOX SIGNATURE</text></svg>`;

export async function GET(req: Request) {
  if (!(await session(req))) return new Response(null, { status: 401 });
  const ink = process.env.LAKSHYA_SIGNATURE_PNG_BASE64;
  if (!ink) {
    if (demoSeedEnabled()) {
      return new Response(SAMPLE_SIG_SVG, {
        headers: {
          "Content-Type": "image/svg+xml",
          "Cache-Control": "private, no-store",
          "Cross-Origin-Resource-Policy": "same-origin",
        },
      });
    }
    return new Response(null, { status: 404 });
  }
  return new Response(Uint8Array.from(atob(ink), (v) => v.charCodeAt(0)), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, no-store",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
