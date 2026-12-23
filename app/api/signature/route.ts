import { session } from "../../access";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (!(await session(req))) return new Response(null, { status: 401 });
  const ink = process.env.LAKSHYA_SIGNATURE_PNG_BASE64;
  if (!ink) return new Response(null, { status: 404 });
  return new Response(Uint8Array.from(atob(ink), v=>v.charCodeAt(0)), {
    headers: {"Content-Type":"image/png","Cache-Control":"private, no-store","Cross-Origin-Resource-Policy":"same-origin"}
  });
}
