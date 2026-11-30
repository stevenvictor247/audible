"use client";
import { useState } from "react";

export interface ChartSpec {
  type: "bar" | "hbar" | "line" | "scatter";
  title: string;
  subtitle?: string;
  x: string;
  series: string[];
  label_key?: string;
  x_label?: string;
  y_label?: string;
  data: Record<string, any>[];
}

const COLORS = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)"];
const fmt = (n: number) => (Math.abs(n) >= 1000 ? n.toLocaleString(undefined, { maximumFractionDigits: 0 }) : Number.isInteger(n) ? String(n) : n.toFixed(Math.abs(n) < 10 ? 2 : 1));

function niceTicks(min: number, max: number, n = 5) {
  if (min === max) { max = min + 1; }
  const span = max - min, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? step0;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(10));
  return out;
}

export default function Chart({ spec, onSave }: { spec: ChartSpec; onSave?: () => void }) {
  const [tip, setTip] = useState<string | null>(null);
  const series = (spec.series ?? []).slice(0, 4);
  const data = (spec.data ?? []).slice(0, 60);
  const W = 720, H = spec.type === "hbar" ? Math.max(260, 30 * data.length + 60) : 340;
  const m = { l: spec.type === "hbar" ? 130 : 56, r: 16, t: 12, b: spec.type === "hbar" ? 34 : 60 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;

  let body: React.ReactNode = null;
  const hasNums = data.some((d) => series.some((s) => Number.isFinite(Number(d[s]))));
  if (!data.length || !series.length || !hasNums) body = <text x={W / 2} y={H / 2} fill="var(--muted)" textAnchor="middle">No data</text>;
  else if (spec.type === "scatter") {
    const xs = data.map((d) => Number(d[spec.x])), ys = data.map((d) => Number(d[series[0]]));
    const xt = niceTicks(Math.min(...xs), Math.max(...xs)), yt = niceTicks(Math.min(...ys), Math.max(...ys));
    const sx = (v: number) => m.l + ((v - xt[0]) / (xt[xt.length - 1] - xt[0])) * iw;
    const sy = (v: number) => m.t + ih - ((v - yt[0]) / (yt[yt.length - 1] - yt[0])) * ih;
    body = (<>
      {yt.map((t) => <g key={"y" + t}><line x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} stroke="var(--line)" /><text x={m.l - 6} y={sy(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{fmt(t)}</text></g>)}
      {xt.map((t) => <text key={"x" + t} x={sx(t)} y={H - m.b + 16} textAnchor="middle" fontSize="11" fill="var(--muted)">{fmt(t)}</text>)}
      {data.map((d, i) => {
        const lab = spec.label_key ? String(d[spec.label_key] ?? "") : "";
        const cx = sx(Number(d[spec.x])), cy = sy(Number(d[series[0]]));
        return <g key={i} onMouseEnter={() => setTip(`${lab} (${fmt(Number(d[spec.x]))}, ${fmt(Number(d[series[0]]))})`)} onMouseLeave={() => setTip(null)}>
          <circle cx={cx} cy={cy} r="5" fill={COLORS[0]} fillOpacity=".85" />
          {data.length <= 25 && lab && <text x={cx + 7} y={cy + 4} fontSize="10" fill="var(--text)">{lab}</text>}
        </g>;
      })}
    </>);
  } else if (spec.type === "line") {
    const allY = data.flatMap((d) => series.map((s) => Number(d[s]))).filter((v) => !isNaN(v));
    const yt = niceTicks(Math.min(0, ...allY), Math.max(...allY));
    const sx = (i: number) => m.l + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
    const sy = (v: number) => m.t + ih - ((v - yt[0]) / (yt[yt.length - 1] - yt[0])) * ih;
    body = (<>
      {yt.map((t) => <g key={t}><line x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} stroke="var(--line)" /><text x={m.l - 6} y={sy(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{fmt(t)}</text></g>)}
      {data.map((d, i) => (i % Math.ceil(data.length / 14) === 0) && <text key={i} x={sx(i)} y={H - m.b + 16} textAnchor="middle" fontSize="11" fill="var(--muted)">{String(d[spec.x]).slice(0, 10)}</text>)}
      {series.map((s, si) => (<g key={s}>
        <polyline fill="none" stroke={COLORS[si]} strokeWidth="2.5" points={data.map((d, i) => `${sx(i)},${sy(Number(d[s]))}`).join(" ")} />
        {data.map((d, i) => <circle key={i} cx={sx(i)} cy={sy(Number(d[s]))} r="3.5" fill={COLORS[si]} onMouseEnter={() => setTip(`${d[spec.x]} · ${s}: ${fmt(Number(d[s]))}`)} onMouseLeave={() => setTip(null)} />)}
      </g>))}
    </>);
  } else if (spec.type === "hbar") {
    const allY = data.flatMap((d) => series.map((s) => Number(d[s]))).filter((v) => !isNaN(v));
    const xt = niceTicks(Math.min(0, ...allY), Math.max(...allY));
    const sx = (v: number) => m.l + ((v - xt[0]) / (xt[xt.length - 1] - xt[0])) * iw;
    const rowH = ih / data.length, bh = Math.min(22, (rowH * 0.8) / series.length);
    body = (<>
      {xt.map((t) => <g key={t}><line x1={sx(t)} x2={sx(t)} y1={m.t} y2={m.t + ih} stroke="var(--line)" /><text x={sx(t)} y={H - m.b + 16} textAnchor="middle" fontSize="11" fill="var(--muted)">{fmt(t)}</text></g>)}
      {data.map((d, i) => (<g key={i}>
        <text x={m.l - 8} y={m.t + i * rowH + rowH / 2 + 4} textAnchor="end" fontSize="12" fill="var(--text)">{String(d[spec.x]).slice(0, 20)}</text>
        {series.map((s, si) => { const v = Number(d[s]); const y = m.t + i * rowH + rowH / 2 - (bh * series.length) / 2 + si * bh;
          return <g key={s} onMouseEnter={() => setTip(`${d[spec.x]} · ${s}: ${fmt(v)}`)} onMouseLeave={() => setTip(null)}>
            <rect x={Math.min(sx(0), sx(v))} y={y} width={Math.abs(sx(v) - sx(0))} height={bh - 2} rx="3" fill={COLORS[si]} />
            <text x={sx(v) + (v >= 0 ? 5 : -5)} y={y + bh / 2 + 2} textAnchor={v >= 0 ? "start" : "end"} fontSize="11" fill="var(--muted)">{fmt(v)}</text>
          </g>; })}
      </g>))}
    </>);
  } else {
    const allY = data.flatMap((d) => series.map((s) => Number(d[s]))).filter((v) => !isNaN(v));
    const yt = niceTicks(Math.min(0, ...allY), Math.max(...allY));
    const sy = (v: number) => m.t + ih - ((v - yt[0]) / (yt[yt.length - 1] - yt[0])) * ih;
    const gw = iw / data.length, bw = Math.min(46, (gw * 0.78) / series.length);
    body = (<>
      {yt.map((t) => <g key={t}><line x1={m.l} x2={W - m.r} y1={sy(t)} y2={sy(t)} stroke="var(--line)" /><text x={m.l - 6} y={sy(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{fmt(t)}</text></g>)}
      {data.map((d, i) => {
        const cx = m.l + i * gw + gw / 2;
        return <g key={i}>
          {series.map((s, si) => { const v = Number(d[s]); const x = cx - (bw * series.length) / 2 + si * bw;
            return <rect key={s} x={x} y={Math.min(sy(v), sy(0))} width={bw - 2} height={Math.abs(sy(v) - sy(0))} rx="3" fill={COLORS[si]} onMouseEnter={() => setTip(`${d[spec.x]} · ${s}: ${fmt(v)}`)} onMouseLeave={() => setTip(null)} />; })}
          <text transform={`translate(${cx},${H - m.b + 14}) rotate(${data.length > 8 ? -35 : 0})`} textAnchor={data.length > 8 ? "end" : "middle"} fontSize="11" fill="var(--text)">{String(d[spec.x]).slice(0, 16)}</text>
        </g>;
      })}
    </>);
  }

  return (
    <div className="card chart">
      <h4>{spec.title}</h4>
      {spec.subtitle && <div className="sub">{spec.subtitle}</div>}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={spec.title}>
        {body}
        {spec.y_label && <text transform={`translate(12,${m.t + ih / 2}) rotate(-90)`} textAnchor="middle" fontSize="11" fill="var(--muted)">{spec.y_label}</text>}
        {spec.x_label && <text x={m.l + iw / 2} y={H - 4} textAnchor="middle" fontSize="11" fill="var(--muted)">{spec.x_label}</text>}
      </svg>
      <div className="legend">
        {spec.type !== "scatter" && series.length > 1 && series.map((s, i) => <span key={s}><i style={{ background: COLORS[i] }} />{s}</span>)}
        <span style={{ marginLeft: "auto", minHeight: 18 }}>{tip}</span>
      </div>
      {onSave && <div className="actions"><button className="btn ghost sm" onClick={onSave}>★ Save to Library</button></div>}
    </div>
  );
}
