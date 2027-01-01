import { Button } from "@/components/ui/button";

export function QueryError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert" className="space-y-3">
      <p className="text-sm text-destructive">{message}</p>
      <Button variant="outline" className="h-11" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}
