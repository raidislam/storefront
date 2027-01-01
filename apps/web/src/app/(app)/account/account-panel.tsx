"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

export function AccountPanel() {
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => window.location.replace("/login"),
    onError: (error) => toast.error(error.message),
  });

  return (
    <div className="space-y-4">
      <p className="text-sm break-all text-muted-foreground">{me.data?.email}</p>
      <Button
        variant="outline"
        className="h-11 w-full"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      >
        Sign out
      </Button>
    </div>
  );
}
