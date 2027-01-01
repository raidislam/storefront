"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { use } from "react";
import { QueryError } from "@/components/query-error";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import { formatLogTime, statusLabels } from "@/lib/log-format";

export function LogDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const log = useQuery({ queryKey: ["support-log", id], queryFn: () => api.supportLog(id) });

  return (
    <div className="space-y-4">
      <Link href="/dashboard/logs" className="inline-flex min-h-11 items-center text-sm underline">
        All logs
      </Link>
      {log.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : log.isError ? (
        <QueryError message={log.error.message} retry={() => log.refetch()} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              <h1 className="break-words">{log.data.summary}</h1>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant={log.data.status === "FAILED" ? "destructive" : "outline"}>
                {statusLabels[log.data.status]}
              </Badge>
              <span>{log.data.platform === "SHOPIFY" ? "Shopify" : "WooCommerce"}</span>
              <span>{formatLogTime(log.data.createdAt)}</span>
            </p>
            <dl className="space-y-3">
              <Field label="Customer message" value={log.data.customerMessage} />
              <Field label="AI reply" value={log.data.aiReply} />
              <Field label="Reason" value={log.data.reason} />
            </dl>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// Customer text is rendered as text only, never as HTML.
function Field({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="break-words whitespace-pre-wrap">{value}</dd>
    </div>
  );
}
