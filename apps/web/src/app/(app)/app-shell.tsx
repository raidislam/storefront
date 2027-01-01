"use client";

import { useQuery } from "@tanstack/react-query";
import { ScrollText, Store, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api, isUnauthorized } from "@/lib/api";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/", label: "Stores", icon: Store },
  { href: "/dashboard/logs", label: "Logs", icon: ScrollText },
  { href: "/account", label: "Account", icon: User },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  // The API enforces access; this only decides what to draw.
  const me = useQuery({ queryKey: ["me"], queryFn: api.me });

  return (
    <>
      <header className="sticky top-0 z-10 border-b bg-background pt-[env(safe-area-inset-top)]">
        <p className="mx-auto max-w-2xl px-4 py-3 font-semibold">StoreFlow AI</p>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-4 pb-[calc(5rem+env(safe-area-inset-bottom))]">
        {me.data ? (
          children
        ) : me.isError && !isUnauthorized(me.error) ? (
          <div role="alert" className="space-y-3">
            <p className="text-sm text-destructive">{me.error.message}</p>
            <Button variant="outline" className="h-11" onClick={() => me.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <Skeleton className="h-32 w-full" />
        )}
      </main>
      {/* The path of a log page is only known at run time. */}
      <Suspense fallback={<TabBar pathname="" />}>
        <CurrentTabBar />
      </Suspense>
    </>
  );
}

function CurrentTabBar() {
  return <TabBar pathname={usePathname()} />;
}

function TabBar({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-2xl">
        {tabs.map(({ href, label, icon: Icon }) => {
          // A tab stays selected on the pages under it; "/" only on itself.
          const active = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-14 flex-col items-center justify-center gap-1 text-xs",
                  active ? "font-medium text-foreground" : "text-muted-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
