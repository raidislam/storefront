"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { type LoginRequest, loginRequestSchema } from "contracts";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { afterLoginPath } from "@/lib/return-path";

export function LoginForm() {
  const form = useForm<LoginRequest>({
    resolver: zodResolver(loginRequestSchema),
    defaultValues: { email: "", password: "" },
  });
  const login = useMutation({
    mutationFn: api.login,
    // A full navigation, so nothing from an earlier session stays in memory.
    onSuccess: () => window.location.replace(afterLoginPath(window.location.search)),
  });
  const { errors } = form.formState;
  const busy = login.isPending || login.isSuccess;

  return (
    // method="post" keeps the password out of the URL if the page has not hydrated yet.
    <form
      method="post"
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) => login.mutate(values))}
    >
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="username"
          className="h-11"
          aria-invalid={!!errors.email}
          {...form.register("email")}
        />
        {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          className="h-11"
          aria-invalid={!!errors.password}
          {...form.register("password")}
        />
        {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
      </div>
      {login.isError && (
        <p role="alert" className="text-sm text-destructive">
          {login.error.message}
        </p>
      )}
      <Button type="submit" className="h-11 w-full" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
