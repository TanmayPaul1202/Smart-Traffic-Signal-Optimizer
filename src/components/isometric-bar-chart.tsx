import { useId, useState } from "react";

export type IsometricChartPoint = {
  label: string;
  tickLabel?: string;
  value: number;
};

type IsometricBarChartProps = {
  data: IsometricChartPoint[];
  color?: "blue" | "green";
  ariaLabel: string;
  valueUnit?: string;
};

const chartWidth = 760;
const chartHeight = 300;
const plotLeft = 64;
const plotRight = 714;
const plotTop = 34;
const plotBottom = 232;
const depth = 9;

export function IsometricBarChart({
  data,
  color = "blue",
  ariaLabel,
  valueUnit = "observations",
}: IsometricBarChartProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const gradientPrefix = useId().replaceAll(":", "");
  const maximum = Math.max(1, ...data.map((point) => point.value));
  const tickStep = Math.max(1, Math.ceil(maximum / 4));
  const axisMaximum = tickStep * 4;
  const plotHeight = plotBottom - plotTop;
  const slotWidth = (plotRight - plotLeft) / Math.max(data.length, 1);
  const barWidth = Math.min(data.length > 18 ? 12 : 30, slotWidth * 0.58);
  const sideDepth = Math.min(depth, barWidth * 0.32);
  const active = activeIndex === null ? null : data[activeIndex];
  const frontGradient = `iso-front-${gradientPrefix}`;
  const topGradient = `iso-top-${gradientPrefix}`;
  const sideGradient = `iso-side-${gradientPrefix}`;
  const colors =
    color === "green"
      ? { front: "#16a67a", frontEnd: "#0c805e", top: "#8ae2bd", side: "#08704f" }
      : { front: "#2888f2", frontEnd: "#1760c4", top: "#91c7ff", side: "#154c9e" };
  const tickCount = 4;

  return (
    <svg
      viewBox={`0 0 ${chartWidth} ${chartHeight}`}
      className="h-full w-full overflow-visible"
      role="group"
      aria-label={ariaLabel}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id={frontGradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colors.front} />
          <stop offset="100%" stopColor={colors.frontEnd} />
        </linearGradient>
        <linearGradient id={topGradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={colors.top} />
          <stop offset="100%" stopColor={colors.front} />
        </linearGradient>
        <linearGradient id={sideGradient} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={colors.frontEnd} />
          <stop offset="100%" stopColor={colors.side} />
        </linearGradient>
      </defs>

      {/* Isometric floor plane and horizontal value grid. */}
      <polygon
        points={`${plotLeft},${plotBottom} ${plotRight},${plotBottom} ${plotRight + depth * 2},${plotBottom - depth} ${plotLeft + depth * 2},${plotBottom - depth}`}
        fill="var(--muted)"
        fillOpacity=".22"
        stroke="var(--border)"
      />
      {Array.from({ length: tickCount + 1 }, (_, index) => {
        const value = tickStep * index;
        const y = plotBottom - (value / axisMaximum) * plotHeight;
        return (
          <g key={value}>
            <line
              x1={plotLeft}
              y1={y}
              x2={plotRight}
              y2={y - depth}
              stroke="var(--border)"
              strokeDasharray={index === 0 ? undefined : "4 5"}
            />
            <text
              x={plotLeft - 12}
              y={y + 4}
              textAnchor="end"
              fill="var(--muted-foreground)"
              fontSize="11"
            >
              {value}
            </text>
          </g>
        );
      })}
      <line
        x1={plotLeft}
        y1={plotTop}
        x2={plotLeft}
        y2={plotBottom}
        stroke="var(--muted-foreground)"
        strokeOpacity=".6"
      />
      <line
        x1={plotLeft}
        y1={plotBottom}
        x2={plotRight + depth * 2}
        y2={plotBottom - depth}
        stroke="var(--muted-foreground)"
        strokeOpacity=".6"
      />

      {data.map((point, index) => {
        const x = plotLeft + slotWidth * index + (slotWidth - barWidth - sideDepth) / 2;
        const barHeight = (point.value / axisMaximum) * plotHeight;
        const topY = plotBottom - barHeight;
        const isActive = activeIndex === index;
        const showTick =
          data.length <= 10 ||
          index % Math.ceil(data.length / 8) === 0 ||
          index === data.length - 1;
        return (
          <g
            key={`${point.label}-${index}`}
            tabIndex={0}
            role="button"
            aria-label={`${point.label}: ${point.value} ${valueUnit}`}
            onMouseEnter={() => setActiveIndex(index)}
            onMouseLeave={() => setActiveIndex(null)}
            onFocus={() => setActiveIndex(index)}
            onBlur={() => setActiveIndex(null)}
            onClick={() => setActiveIndex(isActive ? null : index)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setActiveIndex(isActive ? null : index);
              }
            }}
            className="cursor-pointer outline-none focus-visible:opacity-80"
          >
            <title>{`${point.label}: ${point.value} ${valueUnit}`}</title>
            <polygon
              points={`${x + barWidth},${topY} ${x + barWidth + sideDepth},${topY - sideDepth} ${x + barWidth + sideDepth},${plotBottom - sideDepth} ${x + barWidth},${plotBottom}`}
              fill={`url(#${sideGradient})`}
            />
            <polygon
              points={`${x},${topY} ${x + barWidth},${topY} ${x + barWidth + sideDepth},${topY - sideDepth} ${x + sideDepth},${topY - sideDepth}`}
              fill={`url(#${topGradient})`}
            />
            <rect
              x={x}
              y={topY}
              width={barWidth}
              height={Math.max(barHeight, 0.5)}
              rx="1.5"
              fill={`url(#${frontGradient})`}
              stroke={isActive ? "var(--foreground)" : "none"}
              strokeWidth="1.5"
            />
            {showTick && (
              <text
                transform={`translate(${x + barWidth / 2},${plotBottom + 22}) rotate(-32)`}
                textAnchor="end"
                fill="var(--muted-foreground)"
                fontSize="10"
              >
                {point.tickLabel ?? point.label}
              </text>
            )}
          </g>
        );
      })}

      {active &&
        activeIndex !== null &&
        (() => {
          const x = plotLeft + slotWidth * activeIndex + slotWidth / 2;
          const y = plotBottom - (active.value / axisMaximum) * plotHeight - 22;
          const tooltipX = Math.max(plotLeft, Math.min(x - 70, plotRight - 144));
          const tooltipY = Math.max(4, y - 42);
          return (
            <g pointerEvents="none">
              <rect
                x={tooltipX}
                y={tooltipY}
                width="144"
                height="40"
                rx="8"
                fill="var(--popover)"
                stroke="var(--border)"
              />
              <text x={tooltipX + 9} y={tooltipY + 15} fill="var(--muted-foreground)" fontSize="10">
                {active.label}
              </text>
              <text
                x={tooltipX + 9}
                y={tooltipY + 31}
                fill="var(--popover-foreground)"
                fontWeight="700"
                fontSize="12"
              >
                {active.value} {valueUnit}
              </text>
            </g>
          );
        })()}

      <text
        x="14"
        y={(plotTop + plotBottom) / 2}
        transform={`rotate(-90 14 ${(plotTop + plotBottom) / 2})`}
        fill="var(--muted-foreground)"
        fontSize="10"
        textAnchor="middle"
      >
        Observations
      </text>
    </svg>
  );
}
