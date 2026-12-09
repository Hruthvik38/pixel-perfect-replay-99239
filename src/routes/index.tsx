import { createFileRoute, redirect } from "@tanstack/react-router";

// The dashboard is the home page; it sends signed-out visitors on to sign in.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
