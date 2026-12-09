import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { usernameSchema } from "@/lib/auth/validation";
import { isUsernameFree } from "./username.server";

// Public on purpose: the sign-up form asks before an account exists. It answers
// yes or no for one username and returns nothing else about any profile.
export const checkUsername = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ username: usernameSchema }).parse(d))
  .handler(async ({ data }) => ({ available: await isUsernameFree(data.username) }));
