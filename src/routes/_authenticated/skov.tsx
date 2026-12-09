import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SkovOverblikPage } from "@/components/pages/skov-overblik-tab";
import { HugstPage } from "@/components/pages/skov-hugst-tab";

const searchSchema = z.object({
  tab: z.string().optional().catch(undefined),
  parcel: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/_authenticated/skov")({
  head: () => ({
    meta: [
      { title: "Skov & hugst — Eriksminde" },
      { name: "description", content: "Skovparceller, hugst og aktiviteter på Eriksminde." },
      { property: "og:title", content: "Skov & hugst — Eriksminde" },
      { property: "og:description", content: "Skovparceller, hugst og aktiviteter på Eriksminde." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>): z.infer<typeof searchSchema> =>
    searchSchema.parse(search),
  component: SkovTabsPage,
});

function SkovTabsPage() {
  const { tab, parcel } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const active = tab === "hugst" ? "hugst" : "overblik";
  const go = (next: { tab?: string; parcel?: string }) =>
    navigate({ to: ".", search: next, replace: true });

  return (
    <div className="px-6 py-6 w-full mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-[var(--brand-900)]">Skov & hugst</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Skovparceller og aktiviteter</p>
      </div>
      <Tabs value={active} onValueChange={(value) => go(value === "hugst" ? { tab: "hugst" } : {})}>
        <TabsList>
          <TabsTrigger value="overblik">Skovoverblik</TabsTrigger>
          <TabsTrigger value="hugst">Hugst & aktivitet</TabsTrigger>
        </TabsList>
        <TabsContent value="overblik" className="mt-4">
          <SkovOverblikPage
            highlightId={parcel}
            onShowActivities={(id) => go({ tab: "hugst", parcel: id })}
          />
        </TabsContent>
        <TabsContent value="hugst" className="mt-4">
          <HugstPage
            parcelId={parcel}
            onParcelChange={(id) => go(id ? { tab: "hugst", parcel: id } : { tab: "hugst" })}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
