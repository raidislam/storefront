"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { isUnauthorized } from "@/lib/api";
import { loginPath } from "@/lib/return-path";

function createQueryClient() {
  // A session can end at any time; a full navigation also drops all cached data.
  const onError = (error: unknown) => {
    if (isUnauthorized(error) && window.location.pathname !== "/login") {
      window.location.replace(loginPath(window.location.pathname));
    }
  };
  return new QueryClient({
    queryCache: new QueryCache({ onError }),
    mutationCache: new MutationCache({ onError }),
    defaultOptions: {
      queries: { retry: (count, error) => !isUnauthorized(error) && count < 1 },
    },
  });
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(createQueryClient);
  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}
