import { createFileRoute } from "@tanstack/react-router";
import { DocumentsPage } from "@/components/documents/documents-page";

export const Route = createFileRoute("/_authenticated/dokumenter")({
  head: () => ({ meta: [
    { title: "Dokumenter — Eriksminde" },
    { name: "description", content: "Eriksmindes dokumentbibliotek med kontrakter og bilag." },
    { property: "og:title", content: "Dokumenter — Eriksminde" },
    { property: "og:description", content: "Eriksmindes dokumentbibliotek med kontrakter og bilag." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <DocumentsPage />,
});
