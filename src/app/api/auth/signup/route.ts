import { authFailure, signedIn } from "@/server/auth-routes";
import { signUp } from "@/server/users";

/** Create an account and sign in. The very first account takes over any existing data. */
export async function POST(req: Request) {
  try {
    const { username, password } = (await req.json().catch(() => ({}))) as { username?: string; password?: string };
    const { account, adopted } = await signUp(String(username ?? ""), String(password ?? ""));
    return signedIn(account, { adopted });
  } catch (e) {
    return authFailure(e);
  }
}
