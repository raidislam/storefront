import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { LogDetail } from "./log-detail";

export default function LogPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<Skeleton className="h-32 w-full" />}>
      <LogDetail params={params} />
    </Suspense>
  );
}
