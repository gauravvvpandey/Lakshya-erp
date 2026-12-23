import { session } from "../../access";
import { monthly } from "../../../db/schema";
import { getDb } from "../../../db";
import { eq } from "drizzle-orm";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const visitor = await session(req);
  if (!visitor) return new Response(null, { status: 401 });
  const rows = await (await getDb())
    .select()
    .from(monthly)
    .where(eq(monthly.owner, visitor.owner));
  return Response.json(
    rows.map(({ period, student, status }) => ({ period, student, status })),
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  if (req.headers.get("x-lakshya") !== "monthly") return new Response(null, { status: 403 });
  return Response.json({state:"Image reports require manual sharing until WhatsApp API is integrated", sent:0});
}
