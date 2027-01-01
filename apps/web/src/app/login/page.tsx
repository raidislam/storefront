import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in · StoreFlow AI" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-10">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">StoreFlow AI</h1>
        <p className="text-sm text-muted-foreground">Sign in to manage your stores.</p>
      </div>
      <LoginForm />
    </main>
  );
}
