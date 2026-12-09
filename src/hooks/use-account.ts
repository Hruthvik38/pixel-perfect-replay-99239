import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { profileQueryOptions } from "@/lib/auth/session";

const signedIn = getRouteApi("/_authenticated");

/** The signed-in person's profile. Only for components rendered under the signed-in pages. */
export function useAccount() {
  const { userId } = signedIn.useRouteContext();
  return useSuspenseQuery(profileQueryOptions(userId)).data;
}
