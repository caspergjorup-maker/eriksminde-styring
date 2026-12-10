import { MatrikelMap } from "@/components/matrikel-map";

export function MatrikelkortPage({ drawFieldId }: { drawFieldId?: string | undefined }) {
  return (
    <div>
      <h2 className="text-lg font-medium mb-1">Markkort</h2>
      <p className="text-sm text-muted-foreground mb-4">
        Markerne vises, som de er tegnet på luftfotoet. Matrikelskel fra Datafordeler
        (Klimadatastyrelsen) vises som stiplede hjælpelinjer.
      </p>
      <MatrikelMap drawFieldId={drawFieldId} />
    </div>
  );
}
