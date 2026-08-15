import { useRef, useState, type ReactNode, type RefObject } from "react";
import { toast } from "sonner";
import { Download } from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  PolarAngleAxis, PolarGrid, Radar, RadarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { Bucket } from "@/lib/analytics";
import { money } from "@/lib/analytics";
import { downloadChartAsPng } from "@/lib/chart-export";
import { SectionHead } from "@/components/SectionHead";
import { cn } from "@/lib/utils";

const axis = {
  stroke: "var(--color-muted-foreground)",
  fontSize: 11,
  tickLine: false,
  axisLine: false,
};

const tooltipStyle = {
  background: "var(--color-surface-2)",
  border: "1px solid var(--color-border)",
  borderRadius: 12,
  fontSize: 12,
  fontWeight: 600,
  color: "var(--color-foreground)",
  boxShadow: "var(--shadow-elevate), 0 0 0 1px var(--color-border)",
  padding: "8px 12px",
};

const tooltipLabelStyle = {
  color: "var(--color-muted-foreground)",
  fontWeight: 500,
  marginBottom: 2,
};

const tooltipItemStyle = {
  color: "var(--color-foreground)",
};

const cursorStyle = { fill: "var(--color-foreground)", opacity: 0.08 };

export function ChartDownloadButton({
  targetRef,
  filename,
}: {
  targetRef: RefObject<HTMLElement | null>;
  filename: string;
}) {
  const [busy, setBusy] = useState(false);

  const onClick = async () => {
    if (!targetRef.current || busy) return;
    setBusy(true);
    try {
      await downloadChartAsPng(targetRef.current, filename);
    } catch {
      toast.error("Couldn't export this chart. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label="Download chart as PNG"
      title="Download chart as PNG"
      className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-border/70 text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
    >
      <Download className="h-3.5 w-3.5" />
    </button>
  );
}

export function ChartPanel({
  title,
  hint,
  filename,
  className,
  children,
}: {
  title: string;
  hint?: string;
  filename?: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className={cn("panel p-5", className)}>
      <SectionHead title={title} hint={hint} actions={filename ? <ChartDownloadButton targetRef={ref} filename={filename} /> : undefined} />
      <div ref={ref}>{children}</div>
    </div>
  );
}

export function EquityChart({
  data,
  height = 280,
}: {
  data: { index: number; equity: number; date: string }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="eq" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-chart-accent-1)" stopOpacity={0.4} />
            <stop offset="100%" stopColor="var(--color-chart-accent-1)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
        <XAxis dataKey="date" {...axis} minTickGap={40} />
        <YAxis {...axis} width={62} tickFormatter={(v) => `${Math.round(v / 1000)}k`} domain={["auto", "auto"]} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle} formatter={(v: number) => [money(v), "Equity"]} />
        <Area
          type="monotone"
          dataKey="equity"
          stroke="var(--color-chart-accent-1)"
          strokeWidth={2}
          fill="url(#eq)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function DrawdownChart({ data, height = 180 }: { data: { date: string; drawdown: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="dd" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-chart-accent-2)" stopOpacity={0.05} />
            <stop offset="100%" stopColor="var(--color-chart-accent-2)" stopOpacity={0.35} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
        <XAxis dataKey="date" {...axis} minTickGap={40} />
        <YAxis {...axis} width={48} tickFormatter={(v) => `${v}%`} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle} formatter={(v: number) => [`${v}%`, "Drawdown"]} />
        <Area type="monotone" dataKey="drawdown" stroke="var(--color-chart-accent-2)" strokeWidth={1.6} fill="url(#dd)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function DailyPnlChart({
  data,
  height = 240,
}: {
  data: { date: string; profit: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
        <XAxis dataKey="date" {...axis} minTickGap={30} />
        <YAxis {...axis} width={58} tickFormatter={(v) => `${v}`} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle} cursor={cursorStyle} formatter={(v: number) => [money(v), "P&L"]} />
        <Bar dataKey="profit" radius={[4, 4, 4, 4]}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.profit >= 0 ? "var(--color-chart-accent-1)" : "var(--color-chart-accent-2)"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function BucketChart({
  data,
  height = 240,
  horizontal = false,
}: {
  data: Bucket[];
  height?: number;
  horizontal?: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout={horizontal ? "vertical" : "horizontal"}
        margin={{ top: 10, right: 12, left: horizontal ? 8 : 0, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" {...axis} />
            <YAxis type="category" dataKey="key" {...axis} width={92} />
          </>
        ) : (
          <>
            <XAxis dataKey="key" {...axis} interval={0} angle={data.length > 8 ? -35 : 0} textAnchor={data.length > 8 ? "end" : "middle"} height={data.length > 8 ? 54 : 30} />
            <YAxis {...axis} width={58} />
          </>
        )}
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle} cursor={cursorStyle} formatter={(v: number) => [money(v), "Net P&L"]} />
        <Bar dataKey="profit" radius={4}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.profit >= 0 ? "var(--color-chart-accent-1)" : "var(--color-chart-accent-2)"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CountChart({ data, height = 220 }: { data: { key: string; count: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
        <XAxis dataKey="key" {...axis} interval={0} fontSize={10} />
        <YAxis {...axis} width={36} allowDecimals={false} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle} cursor={cursorStyle} />
        <Bar dataKey="count" radius={4} fill="var(--color-primary)" />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function WinRateLine({ data, height = 220 }: { data: { key: string; winRate: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 6" stroke="var(--color-border)" vertical={false} />
        <XAxis dataKey="key" {...axis} />
        <YAxis {...axis} width={44} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle} formatter={(v: number) => [`${v.toFixed(1)}%`, "Win rate"]} />
        <Line type="monotone" dataKey="winRate" stroke="var(--color-primary)" strokeWidth={2} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function WinLossDonut({
  wins,
  losses,
  height = 200,
}: {
  wins: number;
  losses: number;
  height?: number;
}) {
  const total = wins + losses;
  const data = [
    { key: "Wins", value: wins },
    { key: "Losses", value: losses },
  ];
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Tooltip
          contentStyle={tooltipStyle}
          labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle}
          formatter={(v: number, name: string) => [
            `${v} trades${total ? ` (${((v / total) * 100).toFixed(0)}%)` : ""}`,
            name,
          ]}
        />
        <Pie
          data={data}
          dataKey="value"
          nameKey="key"
          innerRadius="66%"
          outerRadius="100%"
          paddingAngle={total > 0 ? 4 : 0}
          startAngle={90}
          endAngle={-270}
          stroke="var(--color-surface)"
          strokeWidth={3}
          isAnimationActive
        >
          <Cell fill="var(--color-profit)" />
          <Cell fill="var(--color-loss)" />
        </Pie>
      </PieChart>
    </ResponsiveContainer>
  );
}

export function EdgeScoreRadar({
  data,
  height = 240,
}: {
  data: { label: string; score: number }[];
  height?: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke="var(--color-border)" />
        <PolarAngleAxis dataKey="label" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} />
        <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle}
          itemStyle={tooltipItemStyle} formatter={(v: number) => [`${v}/100`, "Score"]} />
        <Radar dataKey="score" stroke="var(--color-primary)" fill="var(--color-primary)" fillOpacity={0.28} strokeWidth={2} />
      </RadarChart>
    </ResponsiveContainer>
  );
}
