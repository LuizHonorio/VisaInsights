import React, { useId } from "react";
import type { Summary, Row } from "./data";
export const count = (n: number) => n.toLocaleString("en-US");
export const money = (n: number) => "$" + count(Math.round(n));
export const profile = (name: string) =>
  "#Companies/" + encodeURIComponent(name);
export function Mark({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .map((x) => x[0])
    .join("")
    .slice(0, 2);
  const hue = [...name].reduce((a, b) => a + b.charCodeAt(0), 0) % 360;
  return (
    <span
      aria-hidden="true"
      className="mark"
      style={{ background: "hsl(" + hue + " 70% 24%)" }}
    >
      {initials}
    </span>
  );
}
function Spark({ points }: { points: number[] }) {
  const id = useId(),
    min = Math.min(...points),
    span = Math.max(...points) - min || 1;
  const line = points
    .map((v, i) => [i * 30, 41 - (35 * (v - min)) / span])
    .join(" ");
  return (
    <svg className="spark" viewBox="0 0 120 52" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="#86cbff" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
      </defs>
      <polygon points={"0,52 " + line + " 120,52"} fill={"url(#" + id + ")"} />
      <polyline
        points={line}
        fill="none"
        stroke="#006ed2"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function Metrics({
  rows,
  company,
  full,
}: {
  rows: Summary;
  company?: string;
  full: boolean;
}) {
  const byType = (name: string) =>
    count(rows.groups.category.find(([k]) => k === name)?.[1] || 0);
  const median = rows.median === null ? "—" : money(rows.median);
  const values = company
    ? [
        ["Total filings", count(rows.total)],
        ["Median annual offer", median],
        ["H-1B filings", byType("H-1B")],
        ["PERM filings", byType("PERM")],
      ]
    : [
        ["Total filings", count(rows.total)],
        ["Unique employers", count(rows.unique)],
        ["Median annual offer", median],
        ["Certified cases", count(rows.certified)],
        [
          "Certified share",
          ((100 * rows.certified) / rows.total).toFixed(1) + "%",
        ],
      ].slice(0, full ? 5 : 3);
  return (
    <>
      <section className="metrics">
        {values.map(([k, v], i) => (
          <div key={k}>
            <div>
              {k}
              <strong>{v}</strong>
            </div>
            {!full && rows.sparks && <Spark points={rows.sparks[i]} />}
          </div>
        ))}
      </section>
      {full && (
        <details className="metricHelp">
          <summary>How are these filing metrics calculated?</summary>
          <p>
            <b>Total filings</b> counts each matching case once, using its
            latest reported decision. <b>Certified cases</b> counts only cases
            whose status is exactly “Certified”. Expired and withdrawn
            certifications appear separately.
          </p>
          <p>
            <b>Certified share</b> is {count(rows.certified)} ÷{" "}
            {count(rows.total)} × 100 ={" "}
            {((100 * rows.certified) / rows.total).toFixed(1)}% for your current
            filters. This describes labor filings, not visa approvals.
          </p>
        </details>
      )}
    </>
  );
}
export function Bars({
  rows,
  field,
  label,
  onPick,
}: {
  rows: Summary;
  field: keyof Row;
  label: string;
  onPick?: (v: string) => void;
}) {
  const g = rows.groups[field];
  return (
    <section className="ranking">
      <h2>{label}</h2>
      {g.map(([name, n], i) => (
        <div key={name} className="bar">
          <span>{i + 1}.</span>
          {field === "company" ? (
            <a title={name} href={profile(name)}>
              {name}
            </a>
          ) : onPick ? (
            <button title={name} onClick={() => onPick(name)}>
              {name}
            </button>
          ) : (
            <span title={name}>{name}</span>
          )}
          <i style={{ width: (n / g[0][1]) * 100 + "%" }} />
          <b>{count(n)}</b>
        </div>
      ))}
    </section>
  );
}
export function Donut({
  rows,
  company,
  pick,
}: {
  rows: Summary;
  company?: string;
  pick: (k: string) => void;
}) {
  const colors = ["#006eb6", "#3899e7", "#75c1fa", "#bbdeff"];
  let angle = 0;
  const data = rows.groups.category;
  const bg = data
    .map(([, n], i) => {
      const start = angle;
      angle += (360 * n) / rows.total;
      return colors[i] + " " + start + "deg " + angle + "deg";
    })
    .join(",");
  return (
    <section>
      <h2>{company ? "Filing categories" : "Visa categories"}</h2>
      <div className="mix">
        <div
          className="ring"
          style={{ background: "conic-gradient(" + bg + ")" }}
        >
          <b>{count(rows.total)}</b>
        </div>
        <div>
          {data.map(([name, n], i) => (
            <button
              key={name}
              onClick={() => pick(name)}
              title={count(n) + " filings"}
            >
              <i style={{ background: colors[i] }} />
              {name}
              <b>
                {company
                  ? count(n)
                  : n / rows.total < 0.001
                    ? "<0.1%"
                    : ((100 * n) / rows.total).toFixed(1) + "%"}
              </b>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
export function Trend({
  rows,
  education,
}: {
  rows: Summary;
  education: boolean;
}) {
  const g = [...rows.groups.year].sort(),
    max = Math.max(...g.map((x) => x[1]));
  const target = max / 4;
  const unit = 10 ** Math.floor(Math.log10(target));
  const step = Math.max(
    1,
    Math.ceil(
      ([1, 2, 2.5, 5, 10].find((m) => m * unit >= target) ?? 10) * unit,
    ),
  );
  const ticks = Math.ceil(max / step);
  const yMax = ticks * step;
  const pts = g.map(([, n], i) => [
    g.length === 1 ? 270 : 99 + (i * 389) / (g.length - 1),
    190 - (156 * n) / yMax,
  ]);
  const compact = Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  });
  return (
    <section>
      <h2>Filings by year</h2>
      {education && (
        <p className="coverage">
          Education was reported on older PERM forms only. FY 2024 is partial.
          Missing years do not indicate zero filings.
        </p>
      )}
      <svg
        className="trend"
        viewBox="0 0 530 230"
        role="img"
        aria-label={g.map((x) => x.join(": ")).join(", ")}
      >
        <defs>
          <linearGradient id="shade" x2="0" y2="1">
            <stop stopColor="#70bafb" stopOpacity=".62" />
            <stop offset="1" stopColor="#eff8ff" />
          </linearGradient>
        </defs>
        {Array.from({ length: ticks + 1 }, (_, i) => i).map((i) => (
          <g key={i}>
            <path
              d={"M60 " + (190 - (i * 156) / ticks) + "h455"}
              stroke="#dfe9f4"
            />
            <text x="48" y={195 - (i * 156) / ticks} textAnchor="end">
              {compact.format(step * i)}
            </text>
          </g>
        ))}
        <polygon
          points={
            pts[0][0] +
            ",190 " +
            pts.join(" ") +
            " " +
            pts[pts.length - 1][0] +
            ",190"
          }
          fill="url(#shade)"
        />
        <polyline
          points={pts.join(" ")}
          stroke="#006cd8"
          strokeWidth="3.5"
          fill="none"
        />
        {pts.map(([x, y], i) => (
          <g key={i} textAnchor="middle">
            <circle
              cx={x}
              cy={y}
              r="6"
              fill="#006cd8"
              stroke="white"
              strokeWidth="2"
            >
              <title>{count(g[i][1])} filings</title>
            </circle>
            <text x={x} y={y - 12} fontWeight="600">
              {count(g[i][1])}
            </text>
            <text x={x} y="218">
              {g[i][0]}
            </text>
          </g>
        ))}
      </svg>
    </section>
  );
}
