"use client";

import { useId, useState } from "react";
import { Card } from "@/components/ui/card";
import type { CreatorAnalytics } from "@/src/lib/api";

const numberFormat = new Intl.NumberFormat("en-BD");
const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "Asia/Dhaka",
});

export function ViewsChart({ points, days, className, emptyMessage = "No pageviews in this period." }: {
  points: CreatorAnalytics["series"] | undefined;
  days: number;
  className?: string;
  emptyMessage?: string;
}) {
  const gradientId = useId();
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const [focusedDay, setFocusedDay] = useState<number | null>(null);
  const [tappedDay, setTappedDay] = useState<number | null>(null);
  const container = className ?? "";
  if (points === undefined) {
    return <div aria-hidden="true" className={`h-[168px] animate-pulse rounded bg-slate-100 motion-reduce:animate-none sm:h-[216px] ${container}`} />;
  }
  if (points === null || points.every(({ views }) => views === 0)) {
    return <div className={`grid h-[168px] place-items-center sm:h-[216px] ${container}`}>
      <p className="px-5 py-4 text-sm text-slate-500">{points === null ? "This report is temporarily unavailable." : emptyMessage}</p>
    </div>;
  }

  const peak = Math.max(...points.map(({ views }) => views));
  const labels = points.map(({ start, views }, index) => ({
    start,
    x: points.length === 1 ? 50 : (index / (points.length - 1)) * 100,
    y: (1 - views / peak) * 100,
    date: dateFormat.format(start),
    views,
  }));
  const line = labels.map(({ x, y }) => `${x},${y}`).join(" ");
  const lastIndex = points.length - 1;
  const compactTicks = new Set([0, Math.round(lastIndex / 2), lastIndex]);
  const extraTicks = new Set([Math.round(lastIndex / 4), Math.round(lastIndex * 3 / 4)]);

  const activeDay = hoveredDay ?? focusedDay ?? tappedDay;
  const active = activeDay === null ? undefined : labels[activeDay];

  return (
    <figure aria-label="Daily pageviews" className={`@container ${container}`}>
      <figcaption className="sr-only">Daily page views over the last {days} days</figcaption>
      <div className="relative h-36 sm:h-48">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col justify-between">
          {Array.from({ length: 5 }, (_, index) => <div key={index} className="border-t border-dashed border-slate-100" />)}
        </div>
        <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id={gradientId} x2="0" y2="1">
              <stop stopColor="#52525b" stopOpacity=".16" />
              <stop offset="1" stopColor="#52525b" stopOpacity="0" />
            </linearGradient>
          </defs>
          {labels.length > 1 && <polygon points={`0,100 ${line} 100,100`} fill={`url(#${gradientId})`} />}
          <polyline points={line} fill="none" stroke="#52525b" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {active && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 border-l border-dashed border-zinc-600"
            style={{ left: `${active.x}%` }} />
        )}
        {labels.length <= 14 && labels.map(({ x, y, start }) => (
          <span key={start} aria-hidden="true"
            className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-500/70"
            style={{ left: `${x}%`, top: `${y}%` }} />
        ))}
        <div className="absolute inset-0 flex" onPointerLeave={() => setHoveredDay(null)}>
          {labels.map(({ start, date, views }, index) => (
            <button
              key={start}
              type="button"
              aria-label={`${date}, ${numberFormat.format(views)} ${views === 1 ? "view" : "views"}`}
              className="min-w-0 flex-1 appearance-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-400 first:flex-[0.5] last:flex-[0.5]"
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setHoveredDay(index);
              }}
              onClick={(event) => {
                if (event.detail === 0 || hoveredDay === null) {
                  setTappedDay((day) => day === index ? null : index);
                }
              }}
              onFocus={(event) => {
                if (event.currentTarget.matches(":focus-visible")) setFocusedDay(index);
              }}
              onBlur={() => setFocusedDay(null)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setHoveredDay(null);
                  setFocusedDay(null);
                  setTappedDay(null);
                }
              }}
            />
          ))}
        </div>
        {active && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <span className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-600 ring-2 ring-white"
              style={{ left: `${active.x}%`, top: `${active.y}%` }} />
            <Card className="absolute w-max max-w-full gap-0 rounded-xl border border-slate-100 bg-white px-3 pb-3 pt-2.5 shadow-lg ring-0"
              style={{
                left: active.x > 50 ? undefined : `calc(${active.x}% + 10px)`,
                right: active.x > 50 ? `calc(${100 - active.x}% + 10px)` : undefined,
                top: `clamp(0px, calc(${active.y}% - 90px), calc(100% - 74px))`,
              }}>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{active.date}</p>
              <p className="mt-2 text-sm font-extrabold text-slate-950">Views: {numberFormat.format(active.views)}</p>
            </Card>
          </div>
        )}
      </div>
      <div aria-hidden="true" className="relative mt-2 h-4 text-[10px] font-semibold text-slate-500 sm:text-xs">
        {labels.map(({ start, x, date }, index) => {
          const compact = compactTicks.has(index);
          if (!compact && !extraTicks.has(index)) return null;
          const align = x === 0 ? "" : x === 100 ? "-translate-x-full" : "-translate-x-1/2";
          return (
            <span key={start} className={`absolute whitespace-nowrap ${compact ? "" : "hidden @min-[440px]:block"} ${align}`}
              style={{ left: `${x}%` }}>{date}</span>
          );
        })}
      </div>
    </figure>
  );
}
