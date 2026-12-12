import { createFileRoute, redirect } from "@tanstack/react-router";

// Budget vs. bogført er afløst af Faktisk; den gamle adresse sender videre.
export const Route = createFileRoute("/_authenticated/bogfoert")({
  beforeLoad: () => {
    throw redirect({ to: "/faktisk" });
  },
});
