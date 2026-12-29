import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

import { MONTHS } from "@/lib/budget-math";
import { sum, sumRows } from "@/lib/finance-view";

/** Den ene månedstabel alle økonomisider bruger: Jan–Dec + I alt, fast første kolonne og sektioner der kan foldes sammen. */

export type MonthTableRow = {
  key: string;
  label: string;
  values: (number | null)[];
  /** Underkategorier der kan foldes ud under en kategorirække. */
  children?: MonthTableRow[];
  /** Tal i de ekstra kolonner efter "I alt" (f.eks. Budget og Afvigelse). */
  extra?: (number | null)[];
  /** Fremhævet resultatrække. */
  result?: boolean;
  /** Farv tallene efter fortegn (grøn over nul, rød under). */
  signed?: boolean;
  /** Saldorækker har ingen meningsfuld sum. */
  noTotal?: boolean;
};

export type MonthTableSection = {
  key: string;
  title: string;
  rows: MonthTableRow[];
  note?: string;
  /** Farv sektionens sum efter fortegn. */
  signed?: boolean;
};

export type MonthTableBlock = MonthTableRow | MonthTableSection;

const isSection = (b: MonthTableBlock): b is MonthTableSection => "rows" in b;
const num = (n: number) => Math.round(n).toLocaleString("da-DK");
const tone = (n: number) => (n > 0 ? "text-brand-700" : n < 0 ? "text-destructive" : "");

function Cell({
  value,
  signed,
  className = "",
}: {
  value: number | null | undefined;
  signed?: boolean | undefined;
  className?: string;
}) {
  const empty = value === null || value === undefined || Math.round(value) === 0;
  return (
    <td className={`px-3 py-2 text-right whitespace-nowrap ${className}`}>
      {empty ? (
        <span className="text-muted-foreground">–</span>
      ) : (
        <span className={signed ? tone(value) : ""}>{num(value)}</span>
      )}
    </td>
  );
}

export function MonthTable({
  ariaLabel,
  firstColumn,
  blocks,
  extraHeads = [],
  signedExtra,
  actualThrough = 0,
  openMonth = -1,
}: {
  ariaLabel: string;
  firstColumn: string;
  blocks: MonthTableBlock[];
  extraHeads?: string[];
  /** Indeks i de ekstra kolonner, der farves efter fortegn (afvigelsen). */
  signedExtra?: number;
  /** Antal måneder fra januar, der er faktiske tal; de får en svag baggrund. */
  actualThrough?: number;
  /** Indeks på den måned, der endnu ikke er lukket; den markeres i overskriften. */
  openMonth?: number;
}) {
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({});
  const shade = (m: number) => (m < actualThrough ? "bg-[var(--brand-50)]/70" : "");

  const renderRow = (
    r: MonthTableRow,
    opts: { indent?: "category" | "sub"; head?: React.ReactNode; strong?: boolean; rowKey?: string } = {},
  ) => {
    const strong = opts.strong || r.result;
    const bg = r.result ? "bg-accent" : opts.strong ? "bg-muted/40" : opts.indent === "sub" ? "bg-muted/15" : "bg-card";
    const pad = opts.indent === "sub" ? "pl-14 font-normal text-muted-foreground" : opts.indent === "category" ? "pl-9 font-normal" : "";
    return (
      <tr
        key={opts.rowKey ?? r.key}
        className={`${bg} ${strong ? "font-semibold" : ""} ${r.result ? "border-t-2 border-border" : ""}`}
      >
        <th
          scope="row"
          className={`sticky left-0 z-10 ${bg} px-3 py-2 text-left font-[inherit] ${pad}`}
        >
          {opts.head ?? r.label}
        </th>
        {MONTHS.map((_, m) => (
          <Cell key={m} value={r.values[m]} signed={r.signed || r.result} className={shade(m)} />
        ))}
        {r.noTotal ? (
          <td className="px-3 py-2" />
        ) : (
          <Cell value={sum(r.values)} signed={r.signed || r.result} className="font-semibold bg-muted/30" />
        )}
        {extraHeads.map((_, i) => (
          <Cell key={i} value={r.extra?.[i]} signed={i === signedExtra} />
        ))}
      </tr>
    );
  };

  return (
    <div className="bg-card border border-border rounded-xl overflow-x-auto">
      <table aria-label={ariaLabel} className="w-full min-w-[1150px] text-sm tabular-nums">
        <thead className="bg-muted/60 text-xs uppercase text-muted-foreground">
          <tr>
            <th scope="col" className="sticky left-0 z-10 bg-muted px-3 py-2 text-left min-w-52">
              {firstColumn}
            </th>
            {MONTHS.map((m, i) => (
              <th
                key={m}
                scope="col"
                title={i === openMonth ? "Måneden er ikke lukket endnu" : undefined}
                className={`px-3 py-2 text-right ${shade(i)} ${i === openMonth ? "italic underline decoration-dotted underline-offset-4" : ""}`}
              >
                {m}
              </th>
            ))}
            <th scope="col" className="px-3 py-2 text-right font-semibold">
              I alt
            </th>
            {extraHeads.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 text-right">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {blocks.map((b) => {
            if (!isSection(b)) return renderRow(b);
            const open = !closed[b.key];
            const head: MonthTableRow = {
              key: b.key,
              label: b.title,
              values: sumRows(b.rows),
              ...(b.signed ? { signed: true } : {}),
              extra: extraHeads.map((_, i) =>
                b.rows.some((r) => r.extra?.[i] != null) ? sum(b.rows.map((r) => r.extra?.[i] ?? 0)) : null,
              ),
            };
            return (
              <Fragment key={b.key}>
                {renderRow(head, {
                  strong: true,
                  head: (
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setClosed((c) => ({ ...c, [b.key]: open }))}
                      className="flex items-center gap-1.5 font-semibold text-left"
                    >
                      {open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                      {b.title}
                    </button>
                  ),
                })}
                {open &&
                  b.rows.map((r) => {
                    const rowKey = `${b.key}:${r.key}`;
                    const hasChildren = Boolean(r.children?.length);
                    const rowOpen = Boolean(openRows[rowKey]);
                    return (
                      <Fragment key={rowKey}>
                        {renderRow(r, {
                          indent: "category",
                          rowKey,
                          ...(hasChildren
                            ? {
                                head: (
                                  <button
                                    type="button"
                                    aria-expanded={rowOpen}
                                    onClick={() => setOpenRows((o) => ({ ...o, [rowKey]: !rowOpen }))}
                                    className="flex items-center gap-1.5 text-left hover:text-foreground"
                                  >
                                    {rowOpen ? (
                                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                    ) : (
                                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                    )}
                                    <span>{r.label}</span>
                                  </button>
                                ),
                              }
                            : {}),
                        })}
                        {hasChildren &&
                          rowOpen &&
                          r.children?.map((c) => renderRow(c, { indent: "sub", rowKey: `${rowKey}:${c.key}` }))}
                      </Fragment>
                    );
                  })}
                {open && b.rows.length === 0 && (
                  <tr>
                    <td colSpan={14 + extraHeads.length} className="px-3 py-2 pl-9 text-muted-foreground">
                      {b.note ?? "Ingen poster"}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
