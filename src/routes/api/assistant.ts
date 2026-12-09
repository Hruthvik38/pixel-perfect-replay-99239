import { createFileRoute } from "@tanstack/react-router";
import { streamAssistantAnswer } from "@/lib/assistant.server";
import { verifiedUserId } from "@/lib/auth/verify.server";
import { assistantRequestSchema } from "@/lib/finance/assistant";

const MAX_BODY_BYTES = 200_000;

// Called only by the Ask Finora page, for signed-in users. It holds no stored data:
// the page sends the summary to explain with each question.
export const Route = createFileRoute("/api/assistant")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await verifiedUserId(request)))
          return Response.json({ error: "Sign in to ask Finora" }, { status: 401 });
        const raw = await request.text();
        if (raw.length > MAX_BODY_BYTES)
          return Response.json({ error: "Request too large" }, { status: 413 });
        let json: unknown;
        try {
          json = JSON.parse(raw);
        } catch {
          return Response.json({ error: "Invalid request" }, { status: 400 });
        }
        const parsed = assistantRequestSchema.safeParse(json);
        if (!parsed.success || parsed.data.messages.at(-1)?.role !== "user") {
          return Response.json({ error: "Invalid request" }, { status: 400 });
        }
        return streamAssistantAnswer(parsed.data, request.signal);
      },
    },
  },
});
