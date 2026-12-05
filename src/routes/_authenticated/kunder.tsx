import { createFileRoute } from "@tanstack/react-router";
import { ContactsPage } from "@/components/contacts/contacts-page";

export const Route = createFileRoute("/_authenticated/kunder")({
  head: () => ({ meta: [
    { title: "Kunder — Eriksminde" },
    { name: "description", content: "Eriksmindes kunder, lejere og forpagtere." },
    { property: "og:title", content: "Kunder — Eriksminde" },
    { property: "og:description", content: "Eriksmindes kunder, lejere og forpagtere." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => (
    <ContactsPage
      kind="customers"
      title="Kunder"
      description="Kunder, lejere, forpagtere og jagtlejere"
    />
  ),
});
