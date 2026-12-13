import { createFileRoute } from "@tanstack/react-router";
import { streamAdvisorExplanation } from "@/lib/assistant.server";
import { verifiedUserId } from "@/lib/auth/verify.server";
import { advisorRequestSchema } from "@/lib/finance/advisor";

const MAX_BODY_BYTES = 100_000;

// Called only by the Investment Advisor's "My plan" tab, for signed-in users. It holds no
// stored data: the page sends the plan to explain with each request.
export const Route = createFileRoute("/api/advisor")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await verifiedUserId(request)))
          return Response.json({ error: "Sign in to use the advisor" }, { status: 401 });
        const raw = await request.text();
        if (raw.length > MAX_BODY_BYTES)
          return Response.json({ error: "Request too large" }, { status: 413 });
        let json: unknown;
        try {
          json = JSON.parse(raw);
        } catch {
          return Response.json({ error: "Invalid request" }, { status: 400 });
        }
        const parsed = advisorRequestSchema.safeParse(json);
        if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
        return streamAdvisorExplanation(parsed.data, request.signal);
      },
    },
  },
});
