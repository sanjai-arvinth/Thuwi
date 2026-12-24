import { authFailure, signedIn } from "@/server/auth-routes";
import { withUser } from "@/server/session";
import { changePassword } from "@/server/users";

/** Change password. Signs out every other device; this one gets a fresh cookie. */
export const POST = (req: Request) =>
  withUser(async (acc) => {
    try {
      const { current, next } = (await req.json().catch(() => ({}))) as { current?: string; next?: string };
      return signedIn(await changePassword(acc, String(current ?? ""), String(next ?? "")));
    } catch (e) {
      return authFailure(e);
    }
  });
