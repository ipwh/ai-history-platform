"use client";

import type { DbqSourceChart } from "@/lib/dbq-types";

const CHART_COLORS = [
  "#1d4ed8", // 藍
  "#d97706", // 琥珀
  "#059669", // 翠綠
  "#dc2626", // 紅
  "#7c3aed", // 紫
  "#0891b2", // 青
];

function formatTick(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 10_000) {
    const k = value / 1_000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(0)}K`;
  }
  if (Math.abs(value) >= 100) return String(Math.round(value));
  if (Number.isInteger(value)) return String(value);
  return value.toFixed(1);
}

function niceRoundStep(rawStep: number): number {
  if (rawStep <= 0) return 1;
  const exp = Math.floor(Math.log10(rawStep));
  const frac = rawStep / Math.pow(10, exp);
  const niceFrac = frac <= 1 ? 1 : frac <= 2 ? 2 : frac <= 2.5 ? 2.5 : frac <= 5 ? 5 : 10;
  return niceFrac * Math.pow(10, exp);
}

export function computeNiceAxisTicks(
  rawMin: number,
  rawMax: number,
  allValues: number[],
): { minVal: number; maxVal: number; tickValues: number[] } {
  const allIntegers = allValues.length > 0 && allValues.every((v) => Number.isInteger(v));
  if (allIntegers && rawMin >= 0 && rawMax <= 5) {
    const top = Math.max(2, Math.ceil(rawMax));
    const tickValues: number[] = [];
    for (let v = 0; v <= top; v += 1) {
      tickValues.push(v);
    }
    return { minVal: 0, maxVal: top, tickValues };
  }
  if (allIntegers && rawMin >= 0 && rawMax <= 20) {
    const step = rawMax <= 8 ? 2 : rawMax <= 12 ? 3 : 5;
    const top = Math.max(step * 2, Math.ceil(rawMax / step) * step);
    const tickValues: number[] = [];
    for (let v = 0; v <= top; v += step) {
      tickValues.push(v);
    }
    return { minVal: 0, maxVal: top, tickValues };
  }
  if (rawMin >= 0 && rawMax >= 100) {
    const step = niceRoundStep((rawMax * 1.1) / 4);
    const top = Math.ceil((rawMax * 1.08) / step) * step;
    const tickValues: number[] = [];
    for (let v = 0; v <= top + step * 0.001; v += step) {
      tickValues.push(Math.round(v));
    }
    return { minVal: 0, maxVal: top, tickValues };
  }
  const maxVal = rawMax === rawMin ? rawMax + 10 : rawMax * 1.15;
  const minVal = rawMin < 0 ? rawMin * 1.12 : 0;
  const range = Math.max(1e-6, maxVal - minVal);
  const tickValues = [0, 0.25, 0.5, 0.75, 1].map((ratio) => minVal + ratio * range);
  return { minVal, maxVal, tickValues };
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcSlice(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= 359.99) {
    return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`;
  }
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = sweep <= 180 ? "0" : "1";
  return [
    "M", cx, cy,
    "L", start.x.toFixed(2), start.y.toFixed(2),
    "A", r, r, 0, largeArcFlag, 0, end.x.toFixed(2), end.y.toFixed(2),
    "Z",
  ].join(" ");
}

function computePieSlices(categories: string[], values: number[], total: number) {
  const slices: {
    label: string;
    value: number;
    pct: string;
    color: string;
    path: string;
  }[] = [];
  let angleAcc = 0;
  for (let idx = 0; idx < categories.length; idx += 1) {
    const val = Math.max(0, values[idx] ?? 0);
    const angle = (val / total) * 360;
    slices.push({
      label: categories[idx],
      value: val,
      pct: ((val / total) * 100).toFixed(1),
      color: CHART_COLORS[idx % CHART_COLORS.length],
      path: describeArcSlice(120, 120, 88, angleAcc, angleAcc + angle),
    });
    angleAcc += angle;
  }
  return slices;
}

export function DbqSourceChartView({ chartData }: { chartData: DbqSourceChart }) {
  const { chartType, title, unit, categories, series } = chartData;

  if (categories.length === 0 || series.length === 0) {
    return null;
  }

  if (chartType === "pie") {
    const primary = series[0];
    const total = categories.reduce((acc, _, idx) => acc + Math.max(0, primary.values[idx] ?? 0), 0);
    if (total <= 0) return null;

    const slices = computePieSlices(categories, primary.values, total);

    return (
      <figure className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <figcaption className="text-xs font-bold text-slate-800">
            📊 {title || primary.name}
          </figcaption>
          {unit && <span className="text-[11px] text-slate-500">單位：{unit}</span>}
        </div>
        <div className="grid items-center gap-3 sm:grid-cols-[240px_1fr]">
          <svg
            viewBox="0 0 240 240"
            className="mx-auto h-48 w-48"
            role="img"
            aria-label={title || `${primary.name} 圓餅圖`}
          >
            <title>{title || primary.name}</title>
            {slices.map((slice, idx) => (
              <path
                key={idx}
                d={slice.path}
                fill={slice.color}
                stroke="#ffffff"
                strokeWidth="2"
              />
            ))}
          </svg>
          <ul className="space-y-1.5 text-xs">
            {slices.map((slice, idx) => (
              <li key={idx} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-slate-700">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: slice.color }}
                  />
                  {slice.label}
                </span>
                <span className="font-semibold text-slate-900">
                  {formatTick(slice.value)}（{slice.pct}%）
                </span>
              </li>
            ))}
          </ul>
        </div>
      </figure>
    );
  }

  if (chartType === "horizontal-bar") {
    const hWidth = 560;
    const hPadLeft = 116;
    const hPadRight = 54;
    const hPadTop = 20;
    const hPadBottom = 34;
    const rowH = Math.max(36, series.length * 16 + 14);
    const hHeight = hPadTop + hPadBottom + categories.length * rowH;
    const hPlotW = hWidth - hPadLeft - hPadRight;

    const hAllVals = series.flatMap((s) => categories.map((_, idx) => s.values[idx] ?? 0));
    const hRawMax = Math.max(0, ...hAllVals);
    const hRawMin = Math.min(0, ...hAllVals);
    const { minVal: hMin, maxVal: hMax, tickValues: hTickVals } = computeNiceAxisTicks(
      hRawMin,
      hRawMax,
      hAllVals,
    );
    const hRange = Math.max(1e-6, hMax - hMin);
    const xFor = (val: number) => hPadLeft + ((val - hMin) / hRange) * hPlotW;
    const zeroX = xFor(0);
    const hTicks = hTickVals.map((val) => ({ val, x: xFor(val) }));

    return (
      <figure className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <figcaption className="text-xs font-bold text-slate-800">
            📊 {title || "歷史統計圖表"}
          </figcaption>
          {unit && <span className="text-[11px] text-slate-500">單位：{unit}</span>}
        </div>
        <svg
          viewBox={`0 0 ${hWidth} ${hHeight}`}
          className="w-full"
          role="img"
          aria-label={title || "歷史橫向棒形圖"}
        >
          <title>{title || "歷史橫向棒形圖"}</title>
          {hTicks.map((t, idx) => (
            <g key={idx}>
              <line
                x1={t.x}
                y1={hPadTop}
                x2={t.x}
                y2={hHeight - hPadBottom}
                stroke="#e2e8f0"
                strokeWidth="1"
              />
              <text
                x={t.x}
                y={hHeight - 12}
                textAnchor="middle"
                fontSize="10"
                fill="#64748b"
              >
                {formatTick(t.val)}
              </text>
            </g>
          ))}
          <line
            x1={zeroX}
            y1={hPadTop}
            x2={zeroX}
            y2={hHeight - hPadBottom}
            stroke="#94a3b8"
            strokeWidth="1.2"
          />
          {categories.map((cat, cIdx) => {
            const rowTop = hPadTop + cIdx * rowH;
            const innerH = rowH - 10;
            const barH = Math.max(8, innerH / series.length - 2);
            const firstBarY = rowTop + (rowH - series.length * (barH + 2)) / 2;
            return (
              <g key={cIdx}>
                <text
                  x={hPadLeft - 8}
                  y={rowTop + rowH / 2 + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="#334155"
                >
                  {cat.length > 10 ? `${cat.slice(0, 9)}…` : cat}
                </text>
                {series.map((s, sIdx) => {
                  const val = s.values[cIdx] ?? 0;
                  const valX = xFor(val);
                  const rectX = Math.min(valX, zeroX);
                  const rectW = Math.max(2, Math.abs(zeroX - valX));
                  const y = firstBarY + sIdx * (barH + 2);
                  const color = CHART_COLORS[sIdx % CHART_COLORS.length];
                  return (
                    <g key={sIdx}>
                      <rect
                        x={rectX}
                        y={y}
                        width={rectW}
                        height={barH}
                        rx="2"
                        fill={color}
                      />
                      <text
                        x={val >= 0 ? rectX + rectW + 4 : rectX - 4}
                        y={y + barH / 2 + 3.5}
                        textAnchor={val >= 0 ? "start" : "end"}
                        fontSize="9.5"
                        fontWeight="600"
                        fill="#334155"
                      >
                        {formatTick(val)}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
        {series.length > 1 && (
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11px] text-slate-700">
            {series.map((s, idx) => (
              <span key={idx} className="flex items-center gap-1">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                />
                {s.name}
              </span>
            ))}
          </div>
        )}
      </figure>
    );
  }

  const hasNegative = series.some((s) => categories.some((_, cIdx) => (s.values[cIdx] ?? 0) < 0));
  const effectiveCartesianType =
    chartType === "stacked-bar" && hasNegative ? "bar" : chartType;

  const width = 560;
  const height = 260;
  const padLeft = 56;
  const padRight = 20;
  const padTop = 24;
  const padBottom = 46;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const colSums =
    effectiveCartesianType === "stacked-bar"
      ? categories.map((_, cIdx) =>
          series.reduce((sum, s) => sum + Math.max(0, s.values[cIdx] ?? 0), 0),
        )
      : [];
  const allValues =
    effectiveCartesianType === "stacked-bar"
      ? colSums
      : series.flatMap((s) => categories.map((_, idx) => s.values[idx] ?? 0));
  const rawMax = Math.max(0, ...allValues);
  const rawMin = effectiveCartesianType === "stacked-bar" ? 0 : Math.min(0, ...allValues);
  const { minVal, maxVal, tickValues } = computeNiceAxisTicks(rawMin, rawMax, allValues);
  const range = Math.max(1e-6, maxVal - minVal);

  const yFor = (val: number) => padTop + plotH - ((val - minVal) / range) * plotH;
  const ticks = tickValues.map((val) => ({ val, y: yFor(val) }));

  const stepW = plotW / categories.length;

  return (
    <figure className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-xs font-bold text-slate-800">
          📈 {title || "歷史統計圖表"}
        </figcaption>
        {unit && <span className="text-[11px] text-slate-500">單位：{unit}</span>}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full"
        role="img"
        aria-label={title || "歷史統計圖表"}
      >
        <title>{title || "歷史統計圖表"}</title>
        {/* 水平格線與 Y 軸刻度 */}
        {ticks.map((t, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={t.y}
              x2={width - padRight}
              y2={t.y}
              stroke="#e2e8f0"
              strokeWidth="1"
            />
            <text
              x={padLeft - 6}
              y={t.y + 4}
              textAnchor="end"
              fontSize="10"
              fill="#64748b"
            >
              {formatTick(t.val)}
            </text>
          </g>
        ))}

        {/* X 軸底線 */}
        <line
          x1={padLeft}
          y1={yFor(0)}
          x2={width - padRight}
          y2={yFor(0)}
          stroke="#94a3b8"
          strokeWidth="1.2"
        />

        {effectiveCartesianType === "stacked-bar" &&
          categories.map((cat, cIdx) => {
            const barW = Math.min(48, Math.max(16, stepW * 0.56));
            const x = padLeft + cIdx * stepW + (stepW - barW) / 2;
            const total = colSums[cIdx] ?? 0;
            let accVal = 0;
            return (
              <g key={cIdx}>
                {series.map((s, sIdx) => {
                  const val = Math.max(0, s.values[cIdx] ?? 0);
                  if (val === 0) return null;
                  const bottomY = yFor(accVal);
                  const topY = yFor(accVal + val);
                  accVal += val;
                  const rectH = Math.max(1, bottomY - topY);
                  const color = CHART_COLORS[sIdx % CHART_COLORS.length];
                  return (
                    <g key={sIdx}>
                      <rect
                        x={x}
                        y={topY}
                        width={barW}
                        height={rectH}
                        fill={color}
                        stroke="#ffffff"
                        strokeWidth="1"
                      />
                      {rectH >= 15 && (
                        <text
                          x={x + barW / 2}
                          y={topY + rectH / 2 + 3.5}
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="600"
                          fill="#ffffff"
                        >
                          {formatTick(val)}
                        </text>
                      )}
                    </g>
                  );
                })}
                <text
                  x={x + barW / 2}
                  y={yFor(total) - 5}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#1e293b"
                >
                  {formatTick(total)}
                </text>
                <text
                  x={padLeft + cIdx * stepW + stepW / 2}
                  y={height - 16}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#334155"
                >
                  {cat.length > 10 ? `${cat.slice(0, 9)}…` : cat}
                </text>
              </g>
            );
          })}

        {effectiveCartesianType === "bar" &&
          categories.map((cat, cIdx) => {
            const groupPad = Math.max(4, stepW * 0.16);
            const innerW = Math.max(8, stepW - groupPad * 2);
            const barW = Math.max(6, innerW / series.length - 2);
            const baseX = padLeft + cIdx * stepW + groupPad;
            const zeroY = yFor(0);
            return (
              <g key={cIdx}>
                {series.map((s, sIdx) => {
                  const val = s.values[cIdx] ?? 0;
                  const valY = yFor(val);
                  const rectY = Math.min(valY, zeroY);
                  const rectH = Math.max(2, Math.abs(zeroY - valY));
                  const x = baseX + sIdx * (barW + 2);
                  const color = CHART_COLORS[sIdx % CHART_COLORS.length];
                  return (
                    <g key={sIdx}>
                      <rect
                        x={x}
                        y={rectY}
                        width={barW}
                        height={rectH}
                        rx="2"
                        fill={color}
                      />
                      <text
                        x={x + barW / 2}
                        y={rectY - 4}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="600"
                        fill="#334155"
                      >
                        {formatTick(val)}
                      </text>
                    </g>
                  );
                })}
                <text
                  x={padLeft + cIdx * stepW + stepW / 2}
                  y={height - 16}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#334155"
                >
                  {cat.length > 10 ? `${cat.slice(0, 9)}…` : cat}
                </text>
              </g>
            );
          })}

        {chartType === "line" && (
          <>
            {categories.map((cat, cIdx) => (
              <text
                key={cIdx}
                x={padLeft + cIdx * stepW + stepW / 2}
                y={height - 16}
                textAnchor="middle"
                fontSize="10"
                fill="#334155"
              >
                {cat.length > 10 ? `${cat.slice(0, 9)}…` : cat}
              </text>
            ))}
            {series.map((s, sIdx) => {
              const color = CHART_COLORS[sIdx % CHART_COLORS.length];
              const points = categories.map((_, cIdx) => {
                const x = padLeft + cIdx * stepW + stepW / 2;
                const y = yFor(s.values[cIdx] ?? 0);
                return { x, y, val: s.values[cIdx] ?? 0 };
              });
              const polylinePts = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
              return (
                <g key={sIdx}>
                  <polyline
                    fill="none"
                    stroke={color}
                    strokeWidth="2.4"
                    points={polylinePts}
                  />
                  {points.map((pt, pIdx) => (
                    <g key={pIdx}>
                      <circle cx={pt.x} cy={pt.y} r="3.5" fill={color} stroke="#ffffff" strokeWidth="1.5" />
                      <text
                        x={pt.x}
                        y={pt.y - 7}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="600"
                        fill="#334155"
                      >
                        {formatTick(pt.val)}
                      </text>
                    </g>
                  ))}
                </g>
              );
            })}
          </>
        )}
      </svg>

      {series.length > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11px] text-slate-700">
          {series.map((s, idx) => (
            <span key={idx} className="flex items-center gap-1">
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
              />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </figure>
  );
}
