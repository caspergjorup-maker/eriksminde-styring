import { createFileRoute } from "@tanstack/react-router";
import { PagePlaceholder } from "@/components/page-placeholder";

export const Route = createFileRoute("/_authenticated/oekonomi")({
  head: () => ({ meta: [
    { title: "Årsresultat — Eriksminde" },
    { name: "description", content: "Eriksmindes årsresultat og økonomiske overblik." },
    { property: "og:title", content: "Årsresultat — Eriksminde" },
    { property: "og:description", content: "Eriksmindes årsresultat og økonomiske overblik." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <PagePlaceholder title="Årsresultat" description="Realiseret vs. budget på tværs af kategorier" />,
});
