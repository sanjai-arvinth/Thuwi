import { read } from "@/server/http";
import { getStats } from "@/server/stats";

export const GET = () => read(getStats);
