import { StoreList } from "./store-list";

export default function StoresPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Your stores</h1>
      <StoreList />
    </div>
  );
}
