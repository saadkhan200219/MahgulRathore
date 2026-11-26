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

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthSplit eyebrow="Account" title="Welcome Back" description="Log in to continue to MahgulRathore." image="/stories/hero.jpg">{null}</AuthSplit>}>
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);
  const redirect = safeRedirect(searchParams.get("redirect"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof errors = {};
    if (!email.trim()) nextErrors.email = "Enter your email address";
    else if (!EMAIL_RE.test(email.trim())) nextErrors.email = "Enter a valid email address";
    if (!password) nextErrors.password = "Enter your password";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const res = await apiClient.post("/auth/login", { email, password });
      setAuth(res.data.user, res.data.accessToken);
      toast.success(`Welcome back, ${res.data.user.name.split(" ")[0]}`);

      if (redirect) {
        router.push(redirect);
      } else if (res.data.user.role === "ADMIN") {
        router.push("/admin/dashboard");
      } else {
        router.push("/");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const registerHref = redirect ? `${routes.register}?redirect=${encodeURIComponent(redirect)}` : routes.register;

  return (
    <AuthSplit
      eyebrow="Account"
      title="Welcome Back"
      description={redirect === routes.checkout ? "Log in to complete your checkout." : "Log in to continue to MahgulRathore."}
      image="/stories/hero.jpg"
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <div>
          <Label htmlFor="email" required className="mb-2">Email</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((x) => ({ ...x, email: undefined }));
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
              if (errors.password) setErrors((x) => ({ ...x, password: undefined }));
            }}
            autoComplete="current-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "password-error" : undefined}
            className="h-11 rounded-none"
          />
          <FieldError id="password-error" message={errors.password} />
        </div>

        <Button type="submit" variant="default" size="xl" disabled={loading} className="mt-3 w-full">
          {loading ? "Logging in…" : "Log In"}
        </Button>
      </form>

      <div className="mt-10 border-t border-border pt-8">
        <p className="text-sm text-text-muted">New to MahgulRathore?</p>
        <Button variant="outline-strong" size="xl" className="mt-4 w-full" render={<Link href={registerHref} />}>
          Create an Account
        </Button>
      </div>
    </AuthSplit>
  );
}
