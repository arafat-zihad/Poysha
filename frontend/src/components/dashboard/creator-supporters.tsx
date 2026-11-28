"use client";

import { Check, Copy, Heart } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { getCreatorSupporters, type CreatorSupportersPage } from "@/src/lib/api";

const dateFormat = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeZone: "Asia/Dhaka" });
const timeFormat = new Intl.DateTimeFormat("en-BD", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" });
const amountFormat = new Intl.NumberFormat("en-BD", {
  style: "currency",
  currency: "BDT",
  currencyDisplay: "narrowSymbol",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const columns = ["Serial", "Name", "Amount", "Time", "Date", "Comment"];

function SupporterComment({ comment }: { comment: string | null }) {
  const [expanded, setExpanded] = useState(false);
  const message = comment?.trim();
  if (!message) return <span className="text-neutral-500">Empty</span>;

  const words = message.split(/\s+/);
  const teaser = Array.from(words.slice(0, 7).join(" ")).slice(0, 75).join("");
  const shortened = words.length > 7 || teaser !== words.join(" ");

  return (
    <div className="whitespace-pre-wrap break-words">
      <span>{shortened && !expanded ? `${teaser.trimEnd()}…` : message}</span>
      {shortened && (
        <Button type="button" variant="link" aria-expanded={expanded} className="ml-1.5 inline h-auto p-0 text-sm font-semibold underline"
          onClick={() => setExpanded((value) => !value)}>
          {expanded ? "See less" : "see more"}
        </Button>
      )}
    </div>
  );
}

export function CreatorSupporters({ isCopied, onCopy }: { isCopied: boolean; onCopy: () => void }) {
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<CreatorSupportersPage>();
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;

    async function refresh() {
      if (inFlight) return;
      inFlight = true;
      try {
        const { data } = await getCreatorSupporters(page, controller.signal);
        if (!controller.signal.aborted) {
          setData(data);
          setUnavailable(false);
        }
      } catch {
        if (!controller.signal.aborted) setUnavailable(true);
      } finally {
        inFlight = false;
      }
    }

    void refresh();
    window.addEventListener("focus", refresh);
    const timer = page === 1 ? window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 15_000) : undefined;

    return () => {
      controller.abort();
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [page, attempt]);

  function selectPage(nextPage: number) {
    setData(undefined);
    setUnavailable(false);
    setPage(nextPage);
  }

  const initialEmpty = !unavailable && data?.rows.length === 0 && page === 1;
  return (
    <Card className="gap-0 rounded-3xl border border-neutral-200/80 bg-white py-0 shadow-sm ring-0">
      {initialEmpty ? (
        <CardContent className="flex min-h-[260px] flex-col items-center justify-center px-6 py-10 text-center sm:min-h-[300px]">
          <span className="grid size-16 place-items-center rounded-full bg-neutral-100 text-neutral-400">
            <Heart aria-hidden="true" className="size-5" strokeWidth={1.7} />
          </span>
          <h2 className="mt-5 text-lg font-bold tracking-tight">No supporters yet</h2>
          <p className="mt-2 max-w-sm text-sm leading-6 text-neutral-500">
            Your supporters will appear here when someone backs your work.
          </p>
          <Button type="button" variant="outline" className="mt-4 gap-2 rounded-full border-neutral-200 px-4" onClick={onCopy}>
            {isCopied ? <Check /> : <Copy />}
            {isCopied ? "Page link copied" : "Copy page link"}
          </Button>
        </CardContent>
      ) : (
        <>
          <CardHeader className="px-5 py-5 sm:px-8 sm:py-6">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Supporters</h2>
          </CardHeader>
          {unavailable && (
            <div role="alert" className="flex flex-wrap items-center gap-3 border-t border-neutral-200 px-5 py-4 text-sm text-neutral-600 sm:px-8">
              Could not load your latest supporters.
              <Button type="button" variant="outline" size="sm" onClick={() => setAttempt((value) => value + 1)}>Retry</Button>
            </div>
          )}
          {!data && !unavailable && (
            <p role="status" className="border-t border-neutral-200 px-5 py-6 text-sm text-neutral-500 sm:px-8">Loading supporters…</p>
          )}
          {data && (
            <>
              <div role="region" aria-label="Supporter history" tabIndex={0} className="overflow-x-auto border-t border-neutral-200">
                <table aria-label="Supporters" className="w-full min-w-[650px] text-left text-sm">
                  <thead className="bg-neutral-50 text-xs font-semibold text-neutral-600">
                    <tr>
                      {columns.map((column, index) => (
                        <th key={column} scope="col" title={column === "Amount" ? "Amount sent before fees" : undefined}
                          className={`whitespace-nowrap px-3 py-3 first:pl-5 last:pr-5 sm:first:pl-8 sm:last:pr-8 ${index === 2 ? "text-right" : ""}`}>
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 border-t border-neutral-200">
                    {data.rows.map((row, index) => {
                      const completed = row.completedAt ? new Date(row.completedAt) : null;
                      return (
                        <tr key={row.id} className="align-top">
                          <td className="px-3 py-3.5 pl-5 tabular-nums text-neutral-500 sm:pl-8">{data.offset + index + 1}</td>
                          <th scope="row" className="min-w-28 max-w-48 break-words px-3 py-3.5 font-semibold text-neutral-950">{row.name?.trim() || "Unknown"}</th>
                          <td className="whitespace-nowrap px-3 py-3.5 text-right font-semibold tabular-nums">{amountFormat.format(row.amount as `${number}`)}</td>
                          <td className="whitespace-nowrap px-3 py-3.5 tabular-nums text-neutral-600">{completed ? <time dateTime={row.completedAt ?? undefined} title="Bangladesh time">{timeFormat.format(completed)}</time> : "—"}</td>
                          <td className="whitespace-nowrap px-3 py-3.5 tabular-nums text-neutral-600">{completed ? <time dateTime={row.completedAt ?? undefined} title="Bangladesh time">{dateFormat.format(completed)}</time> : "—"}</td>
                          <td className="w-2/5 min-w-44 px-3 py-3.5 pr-5 text-neutral-700 sm:pr-8"><SupporterComment comment={row.comment} /></td>
                        </tr>
                      );
                    })}
                    {data.rows.length === 0 && <tr><td colSpan={columns.length} className="px-5 py-4 text-neutral-500 sm:px-8">No supporters on this page.</td></tr>}
                  </tbody>
                </table>
              </div>
              {(page > 1 || data.hasNext) && (
                <div className="flex items-center justify-end gap-2 border-t border-neutral-200 px-5 py-4 sm:px-8">
                  <Button type="button" variant="outline" size="sm" disabled={page === 1} onClick={() => selectPage(page - 1)}>Previous</Button>
                  <Button type="button" variant="outline" size="sm" disabled={!data.hasNext} onClick={() => selectPage(page + 1)}>Next</Button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </Card>
  );
}
