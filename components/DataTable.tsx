"use client";

export default function DataTable({ rows, columns, sort, dir, onSort, firstIsPlayer }: {
  rows: Record<string, any>[]; columns: string[]; sort?: string; dir?: "asc" | "desc"; onSort?: (c: string) => void; firstIsPlayer?: boolean;
}) {
  const fmt = (v: any) => (typeof v === "number" ? (Number.isInteger(v) ? v : Math.round(v * 100) / 100) : String(v ?? ""));
  return (
    <div className="tablewrap">
      <table>
        <thead><tr>{columns.map((c, i) => (
          <th key={c} className={(i === 0 ? "l " : "") + (sort === c ? "sorted" : "")} onClick={() => onSort?.(c)}>{c.replace(/_/g, " ")}{sort === c ? (dir === "asc" ? " ▲" : " ▼") : ""}</th>
        ))}</tr></thead>
        <tbody>{rows.map((r, ri) => (
          <tr key={ri}>{columns.map((c, i) => (
            <td key={c} className={i === 0 ? "l" : ""}>
              {i === 0 && firstIsPlayer && r.headshot_url ? <img className="av" src={String(r.headshot_url)} alt="" loading="lazy" /> : null}
              {fmt(r[c])}
            </td>
          ))}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}
