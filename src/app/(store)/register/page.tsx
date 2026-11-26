"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/store/authStore";
import { toast } from "sonner";
import { routes } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { AuthSplit, FieldError, safeRedirect } from "@/components/store/account/AuthSplit";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Field = "name" | "email" | "password";

export default function RegisterPage() {
  return (
    <Suspense fallback={<AuthSplit eyebrow="Join Us" title="Create Account" description="Join MahgulRathore to start shopping." image="/stories/layers.jpg">{null}</AuthSplit>}>
      <RegisterPageContent />
    </Suspense>
  );
}

function RegisterPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);
  const redirect = safeRedirect(searchParams.get("redirect"));

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [loading, setLoading] = useState(false);

  const clearError = (field: Field) => {
    if (errors[field]) setErrors((x) => ({ ...x, [field]: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<Field, string>> = {};
    if (!name.trim()) nextErrors.name = "Enter your full name";
    if (!email.trim()) nextErrors.email = "Enter your email address";
    else if (!EMAIL_RE.test(email.trim())) nextErrors.email = "Enter a valid email address";
    if (password.length < 6) nextErrors.password = "Password must be at least 6 characters";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      await apiClient.post("/auth/register", { name, email, password });

      // Auto-login right after registering, so the user isn't asked to log in twice
      const loginRes = await apiClient.post("/auth/login", { email, password });
      setAuth(loginRes.data.user, loginRes.data.accessToken);

      toast.success("Account created");
      router.push(redirect ?? "/");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  const loginHref = redirect ? `${routes.login}?redirect=${encodeURIComponent(redirect)}` : routes.login;

  return (
    <AuthSplit
      eyebrow="Join Us"
      title="Create Account"
      description={redirect === routes.checkout ? "Create an account to complete your checkout." : "Join MahgulRathore to start shopping."}
      image="/stories/layers.jpg"
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <div>
          <Label htmlFor="name" required className="mb-2">Full Name</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              clearError("name");
            }}
            autoComplete="name"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "name-error" : undefined}
            className="h-11 rounded-none"
          />
          <FieldError id="name-error" message={errors.name} />
        </div>

        <div>
          <Label htmlFor="email" required className="mb-2">Email</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearError("email");
            }}
            autoComplete="email"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "email-error" : undefined}
            className="h-11 rounded-none"
          />
          <FieldError id="email-error" message={errors.email} />
        </div>

        <div>
          <Label htmlFor="password" required className="mb-2">Password</Label>
          <PasswordInput
            id="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearError("password");
            }}
            autoComplete="new-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "password-error" : "password-hint"}
            className="h-11 rounded-none"
          />
          {errors.password ? (
            <FieldError id="password-error" message={errors.password} />
          ) : (
            <p id="password-hint" className="mt-1.5 text-xs text-text-muted">At least 6 characters</p>
          )}
        </div>

        <Button type="submit" variant="default" size="xl" disabled={loading} className="mt-3 w-full">
          {loading ? "Creating account…" : "Create Account"}
        </Button>
      </form>

      <div className="mt-10 border-t border-border pt-8">
        <p className="text-sm text-text-muted">Already have an account?</p>
        <Button variant="outline-strong" size="xl" className="mt-4 w-full" render={<Link href={loginHref} />}>
          Log In
        </Button>
      </div>
    </AuthSplit>
  );
}
