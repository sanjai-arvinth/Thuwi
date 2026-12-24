import { read } from "@/server/http";
import { listTreats } from "@/server/habits";

export const GET = () => read(listTreats);
