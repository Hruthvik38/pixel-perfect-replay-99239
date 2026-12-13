// Reads an AI answer streamed by a signed-in /api route as newline-delimited JSON frames.
import { supabase } from "@/integrations/supabase/client";

type Frame =
  { type: "delta"; text: string } | { type: "error"; message: string } | { type: "done" };

export const ANSWER_ERROR = "The explanation could not be written just now. Please try again.";

/**
 * Posts `body` to `path` and calls `onText` with the answer so far as it arrives.
 * Resolves to an error message, or null when the answer finished or was stopped.
 */
export async function readAnswer(
  path: string,
  body: unknown,
  signal: AbortSignal,
  onText: (text: string) => void,
): Promise<string | null> {
  let received = "";
  let failure: string | null = null;
  try {
    const { data: auth } = await supabase.auth.getSession();
    const res = await fetch(path, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${auth.session?.access_token ?? ""}`,
      },
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok || !res.body) return ANSWER_ERROR;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const handle = (line: string) => {
      if (!line.trim()) return;
      const frame = JSON.parse(line) as Frame;
      if (frame.type === "delta") {
        received += frame.text;
        onText(received);
      } else if (frame.type === "error") {
        failure = frame.message;
      }
    };
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      lines.forEach(handle);
    }
    handle(buffer);
    return failure ?? (received ? null : ANSWER_ERROR);
  } catch (e) {
    // Stopping keeps whatever was already written.
    if (e instanceof DOMException && e.name === "AbortError") return null;
    console.error(e);
    return ANSWER_ERROR;
  }
}
