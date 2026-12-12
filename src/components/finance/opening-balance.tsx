import { useState } from "react";

import { formatDKK } from "@/lib/format";

export function OpeningBalance({
  value,
  onCommit,
}: {
  value: number;
  onCommit: (n: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const commit = () => {
    setEditing(false);
    const cleaned = text
      .replace(/\s|kr\.?/gi, "")
      .replace(/\./g, "")
      .replace(",", ".");
    const n = cleaned === "" || cleaned === "-" ? 0 : Number(cleaned);
    if (Number.isFinite(n) && Math.round(n) !== Math.round(value)) onCommit(Math.round(n));
  };
  if (editing) {
    return (
      <input
        autoFocus
        inputMode="decimal"
        className="w-32 text-right tabular-nums bg-background border border-[var(--brand-500)] rounded px-1.5 py-0.5 outline-none"
        value={text}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") setEditing(false);
        }}
      />
    );
  }
  return (
    <button
      type="button"
      title="Klik for at rette startbeløbet"
      className="text-right tabular-nums font-semibold rounded px-1.5 py-0.5 cursor-text hover:bg-muted hover:ring-1 hover:ring-border"
      onClick={() => {
        setText(String(Math.round(value)));
        setEditing(true);
      }}
    >
      {formatDKK(value)}
    </button>
  );
}
