import { NextResponse } from "next/server";
import { countAccounts, signupAllowed } from "@/server/accounts";
import { cloudEnabled } from "@/server/vault";

/** For the login / sign-up screens: is this a brand-new install, and can people sign up? */
export async function GET() {
  const accounts = await countAccounts();
  return NextResponse.json({ hasAccounts: accounts > 0, signupAllowed: signupAllowed(), cloud: cloudEnabled() });
}
