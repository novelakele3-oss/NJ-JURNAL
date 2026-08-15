import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  createChart,
  createSeriesMarkers,
  CandlestickSeries,
  HistogramSeries,
  ColorType,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  type ISeriesMarkersPluginApi,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { useTheme } from "@/lib/theme";
import { SectionHead } from "@/components/SectionHead";
import { cn } from "@/lib/utils";

/** One historical OHLCV bar. `time` accepts a unix second timestamp, an ISO string, or `YYYY-MM-DD`. */
export type OhlcvBar = {
  time: number | string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
};

/** A single trade execution to plot on the chart — an entry or an exit leg of a trade. */
export type TradeExecution = {
  /** Bar the execution happened on — same time format as `OhlcvBar["time"]`. */
  time: number | string;
  /** Whether this leg opened or closed the position. */
  kind: "entry" | "exit";
  /** Position direction the execution belongs to. */
  direction: "buy" | "sell";
  price?: number;
  /** Optional label shown in the marker tooltip, e.g. a trade id. */
  label?: string;
};

export type TradeReplayProps = {
  /** Historical candles, oldest to newest. */
  data: OhlcvBar[];
  /** Entry/exit executions to mark on the candles they occurred on. */
  trades: TradeExecution[];
  symbol?: string;
  /** Show a volume histogram beneath the candles. Defaults to true when any bar has volume. */
  showVolume?: boolean;
  height?: number;
  className?: string;
};

function toUtcTimestamp(t: number | string): UTCTimestamp {
  if (typeof t === "number") {
    // Accept both seconds and millisecond timestamps.
    return (t > 1e12 ? Math.floor(t / 1000) : Math.floor(t)) as UTCTimestamp;
  }
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(t) ? new Date(`${t}T00:00:00Z`).getTime() : new Date(t).getTime();
  return Math.floor(ms / 1000) as UTCTimestamp;
}

function readVar(name: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/** Same color as `readVar`, faded toward transparent. Uses color-mix so it works with the app's oklch tokens (a plain hex/rgba alpha suffix does not). */
function readVarFaded(name: string, fallback: string, opacityPct: number) {
  return `color-mix(in oklch, ${readVar(name, fallback)} ${opacityPct}%, transparent)`;
}

/**
 * Interactive candlestick replay of a trade's price action, with arrow markers on the
 * exact candles where entries and exits occurred. Pan/zoom to review timing after the fact.
 */
export function TradeReplay({ data, trades, symbol, showVolume, height = 420, className }: TradeReplayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const markersRef = useRef<ISeriesMarkersPluginApi<Time> | null>(null);
  const { theme } = useTheme();

  const bars = useMemo(
    () =>
      [...data]
        .map((b) => ({ ...b, t: toUtcTimestamp(b.time) }))
        .sort((a, b) => a.t - b.t),
    [data],
  );

  const includeVolume = showVolume ?? bars.some((b) => typeof b.volume === "number");

  // Create the chart once.
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = createChart(el, {
      autoSize: true,
      height,
      layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: readVar("--color-muted-foreground", "#9aa0aa") },
      grid: {
        vertLines: { color: readVar("--color-border", "#242832"), style: 1 },
        horzLines: { color: readVar("--color-border", "#242832"), style: 1 },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: readVar("--color-border", "#242832") },
      timeScale: { borderColor: readVar("--color-border", "#242832"), timeVisible: true, secondsVisible: false },
    });
    chartRef.current = chart;

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: readVar("--color-profit", "#22c55e"),
      downColor: readVar("--color-loss", "#ef4444"),
      borderVisible: false,
      wickUpColor: readVar("--color-profit", "#22c55e"),
      wickDownColor: readVar("--color-loss", "#ef4444"),
    });
    candleRef.current = candleSeries;
    markersRef.current = createSeriesMarkers(candleSeries, []);

    if (includeVolume) {
      const volumeSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "volume",
      });
      volumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      volumeRef.current = volumeSeries;
    }

    return () => {
      chart.remove();
      chartRef.current = null;
      candleRef.current = null;
      volumeRef.current = null;
      markersRef.current = null;
    };
    // Chart instance is recreated only when volume presence or height changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [includeVolume, height]);

  // Re-theme colors without tearing the chart down.
  useEffect(() => {
    const chart = chartRef.current;
    const candle = candleRef.current;
    if (!chart || !candle) return;
    chart.applyOptions({
      layout: { background: { type: ColorType.Solid, color: "transparent" }, textColor: readVar("--color-muted-foreground", "#9aa0aa") },
      grid: {
        vertLines: { color: readVar("--color-border", "#242832") },
        horzLines: { color: readVar("--color-border", "#242832") },
      },
      rightPriceScale: { borderColor: readVar("--color-border", "#242832") },
      timeScale: { borderColor: readVar("--color-border", "#242832") },
    });
    candle.applyOptions({
      upColor: readVar("--color-profit", "#22c55e"),
      downColor: readVar("--color-loss", "#ef4444"),
      wickUpColor: readVar("--color-profit", "#22c55e"),
      wickDownColor: readVar("--color-loss", "#ef4444"),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  // Push candle + volume data whenever the bars change.
  useEffect(() => {
    const candle = candleRef.current;
    if (!candle) return;
    candle.setData(bars.map((b) => ({ time: b.t, open: b.open, high: b.high, low: b.low, close: b.close })));

    if (volumeRef.current) {
      volumeRef.current.setData(
        bars.map((b) => ({
          time: b.t,
          value: b.volume ?? 0,
          color: b.close >= b.open ? readVarFaded("--color-profit", "#22c55e", 55) : readVarFaded("--color-loss", "#ef4444", 55),
        })),
      );
    }

    chartRef.current?.timeScale().fitContent();
  }, [bars]);

  // Plot entry/exit arrow markers.
  useEffect(() => {
    const plugin = markersRef.current;
    if (!plugin) return;

    const profit = readVar("--color-profit", "#22c55e");
    const loss = readVar("--color-loss", "#ef4444");

    const markers: SeriesMarker<Time>[] = trades
      .map((t): SeriesMarker<Time> | null => {
        const time = toUtcTimestamp(t.time);
        const isEntry = t.kind === "entry";
        const isBuy = t.direction === "buy";
        // Buys enter/exit from below with an up-arrow; sells enter/exit from above with a down-arrow.
        const position = isBuy ? "belowBar" : "aboveBar";
        const shape = isBuy ? "arrowUp" : "arrowDown";
        const color = isEntry ? (isBuy ? profit : loss) : readVar("--color-muted-foreground", "#9aa0aa");
        const text = `${isEntry ? "Entry" : "Exit"} ${isBuy ? "Buy" : "Sell"}${t.price != null ? ` @ ${t.price}` : ""}`;
        return { time, position, shape, color, text, size: isEntry ? 1.4 : 1.1, id: `${t.kind}-${t.direction}-${time}-${t.label ?? ""}` };
      })
      .filter((m): m is SeriesMarker<Time> => m !== null)
      .sort((a, b) => (a.time as number) - (b.time as number));

    plugin.setMarkers(markers);
  }, [trades]);

  const hasData = bars.length > 0;

  return (
    <div className={cn("rounded-2xl border border-border/70 bg-surface-2/50 p-4", className)}>
      <SectionHead title={symbol ? `${symbol} — Trade Replay` : "Trade Replay"} hint={hasData ? `${bars.length} candles · ${trades.length} executions` : undefined} />
      <div ref={containerRef} style={{ height }} className="w-full overflow-hidden rounded-xl">
        {!hasData && (
          <div className="grid h-full place-items-center text-xs text-muted-foreground">No price history available for this trade.</div>
        )}
      </div>
    </div>
  );
}

/** Convenience: build the two-execution marker array for a single journaled trade. */
export function markersFromTrade(trade: {
  direction: "buy" | "sell";
  openTime: string;
  closeTime: string;
  openPrice: number;
  closePrice: number;
  id?: string;
}): TradeExecution[] {
  return [
    { time: trade.openTime, kind: "entry", direction: trade.direction, price: trade.openPrice, label: trade.id },
    { time: trade.closeTime, kind: "exit", direction: trade.direction, price: trade.closePrice, label: trade.id },
  ];
}
