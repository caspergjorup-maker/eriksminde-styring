import { geometryPath } from "@/lib/geo-shape";

/** The outline of a field as drawn on the map, scaled to fit its box. */
export function FieldShape({
  geometry,
  label,
  className,
}: {
  geometry: unknown;
  label: string;
  className?: string;
}) {
  const d = geometryPath(geometry);
  if (!d) return null;
  return (
    <svg viewBox="0 0 100 100" role="img" aria-label={label} className={className}>
      <path
        d={d}
        fillRule="evenodd"
        strokeWidth={1.5}
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        className="fill-success/20 stroke-success"
      />
    </svg>
  );
}
