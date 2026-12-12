import { createFileRoute, redirect } from "@tanstack/react-router";

// Årsresultat er afløst af Prognose; den gamle adresse sender videre.
export const Route = createFileRoute("/_authenticated/oekonomi")({
  beforeLoad: () => {
    throw redirect({ to: "/prognose" });
  },
});
