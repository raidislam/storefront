import { LogList } from "./log-list";

export default function LogsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Logs</h1>
      <LogList />
    </div>
  );
}
