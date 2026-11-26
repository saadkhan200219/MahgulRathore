"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import { useAuthStore } from "@/store/authStore";
import { AccountShell } from "@/components/store/account/AccountShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const setAuth = useAuthStore((s) => s.setAuth);
  const accessToken = useAuthStore((s) => s.accessToken);

  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) setName(user.name);
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter your name");
      return;
    }
    if (newPassword && newPassword.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    if (newPassword && !currentPassword) {
      toast.error("Enter your current password to set a new one");
      return;
    }

    setSaving(true);
    try {
      await apiClient.put("/users/me", {
        name,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      });
      // Keep the header greeting in sync with the new name.
      if (user && accessToken) setAuth({ ...user, name }, accessToken);
      toast.success("Profile updated");
      setCurrentPassword("");
      setNewPassword("");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AccountShell title="My Account" description="Manage your details and password.">
      <form onSubmit={handleSave} className="max-w-xl">
        <section className="border border-border p-6 md:p-8">
          <h2 className="font-heading text-2xl">Personal Details</h2>
          <div className="mt-6 flex flex-col gap-5">
            <div>
              <Label htmlFor="email" className="mb-2">Email</Label>
              <Input id="email" value={user?.email ?? ""} disabled className="h-11 rounded-none" />
              <p className="mt-1.5 text-xs text-text-muted">Your email is your login and can&apos;t be changed here.</p>
            </div>
            <div>
              <Label htmlFor="name" required className="mb-2">Full Name</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="h-11 rounded-none" />
            </div>
          </div>
        </section>

        <section className="mt-6 border border-border p-6 md:p-8">
          <h2 className="font-heading text-2xl">Change Password</h2>
          <p className="mt-1 text-sm text-text-muted">Optional — leave blank to keep your current password.</p>
          <div className="mt-6 flex flex-col gap-5">
            <div>
              <Label htmlFor="current-password" className="mb-2">Current Password</Label>
              <PasswordInput
                id="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <div>
              <Label htmlFor="new-password" className="mb-2">New Password</Label>
              <PasswordInput
                id="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
              <p className="mt-1.5 text-xs text-text-muted">At least 6 characters.</p>
            </div>
          </div>
        </section>

        <Button type="submit" variant="default" size="xl" disabled={saving} className="mt-8 w-full sm:w-auto">
          {saving ? "Saving…" : "Save Changes"}
        </Button>
      </form>
    </AccountShell>
  );
}
