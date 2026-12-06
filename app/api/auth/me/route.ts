import { isAdmin } from "../../../../lib/auth";
import { json } from "../../../../lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return json({ loggedIn: isAdmin(req) }, isAdmin(req) ? 200 : 401);
}
