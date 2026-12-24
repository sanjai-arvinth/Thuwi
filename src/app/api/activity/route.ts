import { z } from "zod";
import { body, mutate, read } from "@/server/http";
import { addComment, listActivity } from "@/server/stats";

export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const n = (k: string) => (q.get(k) ? Number(q.get(k)) : undefined);
  const kind = q.get("kind");
  return read(() =>
    listActivity({
      issueId: n("issueId"),
      projectId: n("projectId"),
      limit: n("limit"),
      kind: kind === "notes" || kind === "changes" ? kind : undefined,
    }),
  );
}

const Comment = z.object({
  issueId: z.number().int().nullable().optional(),
  projectId: z.number().int().nullable().optional(),
  body: z.string().trim().min(1).max(20000),
});

export const POST = (req: Request) => mutate(async () => addComment(await body(req, Comment)));
