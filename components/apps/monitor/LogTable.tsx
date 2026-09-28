"use client";

import type { ReactNode } from "react";
import { monitor } from "@/lib/content";
import { cn } from "@/lib/cn";
import { interpolate } from "@/lib/format";

export interface Column<T> {
  header: string;
  className?: string;
  cell: (row: T) => ReactNode;
}

interface LogTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  loading: boolean;
  error: string | null;
  page: number;
  pageCount: number;
  total: number;
  onPage: (page: number) => void;
  /** Makes rows clickable (e.g. open a chat session in its own window). */
  onOpen?: (row: T, el: HTMLElement) => void;
  openLabel?: string;
  /** Row to highlight as currently open. */
  activeKey?: string | number | null;
}

/** Log table with a sticky header, optionally openable rows, and numbered pages. */
export function LogTable<T>({ columns, rows, rowKey, loading, error, page, pageCount, total, onPage, onOpen, openLabel, activeKey }: LogTableProps<T>) {
  return (
    <div className="flex flex-col gap-3">
      {error && <p className="text-[12px] font-semibold text-alert">{error}</p>}
      <div className={cn("overflow-x-auto rounded-xl border border-white/70 bg-white/40 transition-opacity", loading && "opacity-60")}>
        <table className="w-full min-w-[720px] border-collapse text-left text-[12px]">
          <thead className="mono sticky top-0 bg-white/80 text-[10px] text-ink-muted uppercase backdrop-blur">
            <tr>
              {columns.map((c) => (
                <th key={c.header} scope="col" className={cn("px-3 py-2 font-medium", c.className)}>
                  {c.header}
                </th>
              ))}
              {onOpen && <th scope="col" className="w-8" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const key = rowKey(row);
              return (
                <tr
                  key={key}
                  tabIndex={onOpen ? 0 : undefined}
                  title={onOpen ? openLabel : undefined}
                  onClick={onOpen ? (e) => onOpen(row, e.currentTarget) : undefined}
                  onKeyDown={
                    onOpen
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onOpen(row, e.currentTarget);
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    "border-t border-white/70 align-top odd:bg-white/25",
                    onOpen && "cursor-pointer outline-none hover:bg-white/60 focus-visible:bg-white/60",
                    activeKey === key && "bg-sky/60 odd:bg-sky/60",
                  )}
                >
                  {columns.map((c) => (
                    <td key={c.header} className={cn("px-3 py-2", c.className)}>
                      {c.cell(row)}
                    </td>
                  ))}
                  {onOpen && (
                    <td className="mono px-2 py-2 text-center text-[12px] text-ink-muted" aria-hidden>
                      ↗
                    </td>
                  )}
                </tr>
              );
            })}
            {!rows.length && !loading && (
              <tr>
                <td colSpan={columns.length + (onOpen ? 1 : 0)} className="mono px-3 py-6 text-center text-ink-muted">
                  {monitor.empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager page={page} pageCount={pageCount} total={total} loading={loading} onPage={onPage} />
    </div>
  );
}

function Pager({ page, pageCount, total, loading, onPage }: { page: number; pageCount: number; total: number; loading: boolean; onPage: (p: number) => void }) {
  const button =
    "mono cursor-pointer rounded-md border border-ink/15 bg-white/70 px-2.5 py-1 text-[11px] hover:bg-white disabled:cursor-default disabled:opacity-40";
  return (
    <nav className="flex items-center justify-between gap-3" aria-label="Pagination">
      <button type="button" className={button} disabled={page <= 1 || loading} onClick={() => onPage(page - 1)}>
        {monitor.pager.prev}
      </button>
      <span className="mono text-[11px] text-ink-muted tabular-nums">
        {loading
          ? monitor.actions.loading
          : interpolate(monitor.pager.status, { page: String(page), pages: String(pageCount), total: String(total) })}
      </span>
      <button type="button" className={button} disabled={page >= pageCount || loading} onClick={() => onPage(page + 1)}>
        {monitor.pager.next}
      </button>
    </nav>
  );
}
