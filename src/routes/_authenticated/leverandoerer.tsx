import { createFileRoute } from "@tanstack/react-router";
import { ContactsPage } from "@/components/contacts/contacts-page";

export const Route = createFileRoute("/_authenticated/leverandoerer")({
  head: () => ({ meta: [
    { title: "Leverandører — Eriksminde" },
    { name: "description", content: "Eriksmindes håndværkere, forsyning og leverandører." },
    { property: "og:title", content: "Leverandører — Eriksminde" },
    { property: "og:description", content: "Eriksmindes håndværkere, forsyning og leverandører." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <ContactsPage
      kind="suppliers"
      title="Leverandører"
      description="Håndværkere, forsikring, forsyning m.v."
    />
  ),
});
