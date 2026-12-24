import { NextResponse } from "next/server";
import { withUser } from "@/server/session";

export const GET = () =>
  withUser(async (acc) => NextResponse.json({ username: acc.username, createdAt: acc.createdAt, lastLoginAt: acc.lastLoginAt }));
