"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Store, UpdateKillSwitchRequest } from "contracts";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";

const switches = [
  { key: "isActive", label: "Automation", hint: "Messages and alerts for this store" },
  { key: "aiEnabled", label: "AI replies", hint: "Let the assistant answer customers" },
] as const;

export function StoreList() {
  const stores = useQuery({ queryKey: ["stores"], queryFn: api.stores });

  if (stores.isPending) return <Skeleton className="h-32 w-full" />;
  if (stores.isError) {
    return (
      <div role="alert" className="space-y-3">
        <p className="text-sm text-destructive">{stores.error.message}</p>
        <Button variant="outline" className="h-11" onClick={() => stores.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (stores.data.length === 0) {
    return <p className="text-sm text-muted-foreground">No stores yet.</p>;
  }
  return (
    <ul className="space-y-3">
      {stores.data.map((store) => (
        <li key={store.id}>
          <StoreCard store={store} />
        </li>
      ))}
    </ul>
  );
}

function StoreCard({ store }: { store: Store }) {
  const client = useQueryClient();
  // The switch moves only after the server confirms the change.
  const update = useMutation({
    mutationFn: (changes: UpdateKillSwitchRequest) => api.updateKillSwitch(store.id, changes),
    onSuccess: (saved) =>
      client.setQueryData<Store[]>(["stores"], (list) =>
        list?.map((item) => (item.id === saved.id ? saved : item)),
      ),
    onError: (error) => toast.error(`${store.name}: ${error.message}`),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{store.name}</CardTitle>
        <CardAction>
          <Badge variant="outline">{store.platform === "SHOPIFY" ? "Shopify" : "WooCommerce"}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-1">
        {switches.map(({ key, label, hint }) => (
          <label key={key} className="flex min-h-11 items-center justify-between gap-4">
            <span>
              <span className="block font-medium">{label}</span>
              <span className="block text-xs text-muted-foreground">{hint}</span>
            </span>
            <Switch
              checked={store[key]}
              disabled={update.isPending}
              onCheckedChange={(checked) => update.mutate({ [key]: checked })}
            />
          </label>
        ))}
      </CardContent>
    </Card>
  );
}
