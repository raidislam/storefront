"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { type SupportLogStatus, supportLogStatusSchema } from "contracts";
import Link from "next/link";
import { useState } from "react";
import { QueryError } from "@/components/query-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatLogTime, statusLabels } from "@/lib/log-format";

const selectClass = "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm";

export function LogList() {
  const stores = useQuery({ queryKey: ["stores"], queryFn: api.stores });
  const [chosen, setStoreId] = useState("");
  const [status, setStatus] = useState<SupportLogStatus | "">("");

  if (stores.isPending) return <Skeleton className="h-32 w-full" />;
  if (stores.isError) {
    return <QueryError message={stores.error.message} retry={() => stores.refetch()} />;
  }
  if (stores.data.length === 0) {
    return <p className="text-sm text-muted-foreground">No stores yet.</p>;
  }
  const storeId = chosen || stores.data[0].id;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="Store"
          className={selectClass}
          value={storeId}
          onChange={(event) => setStoreId(event.target.value)}
        >
          {stores.data.map((store) => (
            <option key={store.id} value={store.id}>
              {store.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Status"
          className={selectClass}
          value={status}
          onChange={(event) => setStatus(event.target.value as SupportLogStatus | "")}
        >
          <option value="">All statuses</option>
          {supportLogStatusSchema.options.map((value) => (
            <option key={value} value={value}>
              {statusLabels[value]}
            </option>
          ))}
        </select>
      </div>
      <Logs storeId={storeId} status={status || undefined} />
    </div>
  );
}

function Logs({ storeId, status }: { storeId: string; status?: SupportLogStatus }) {
  const logs = useInfiniteQuery({
    queryKey: ["support-logs", storeId, status ?? "all"],
    queryFn: ({ pageParam }) => api.supportLogs({ storeId, status, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  });

  if (logs.isPending) return <Skeleton className="h-32 w-full" />;
  // A failed "Load more" keeps the rows that already arrived.
  if (!logs.data) return <QueryError message={logs.error.message} retry={() => logs.refetch()} />;

  const items = logs.data.pages.flatMap((page) => page.items);
  if (items.length === 0) {
    return <p className="text-sm text-muted-foreground">No logs found.</p>;
  }
  return (
    <>
      <ul className="space-y-2">
        {items.map((log) => (
          <li key={log.id}>
            <Link
              href={`/dashboard/logs/${log.id}`}
              className="block space-y-1 rounded-xl bg-card p-4 ring-1 ring-foreground/10"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0 font-medium break-words">{log.summary}</span>
                <Badge variant={log.status === "FAILED" ? "destructive" : "outline"}>
                  {statusLabels[log.status]}
                </Badge>
              </span>
              <span className="block text-xs text-muted-foreground">
                {formatLogTime(log.createdAt)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {logs.isError && (
        <p role="alert" className="text-sm text-destructive">
          {logs.error.message}
        </p>
      )}
      {logs.hasNextPage && (
        <Button
          variant="outline"
          className="h-11 w-full"
          disabled={logs.isFetchingNextPage}
          onClick={() => logs.fetchNextPage()}
        >
          {logs.isFetchingNextPage ? "Loading…" : "Load more"}
        </Button>
      )}
    </>
  );
}
