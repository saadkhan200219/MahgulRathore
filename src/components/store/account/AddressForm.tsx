"use client";

import { useState } from "react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import type { SavedAddress } from "@/lib/types/address";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { ZIP_FORMAT } from "@/lib/zip-check";

type Values = {
  label: string;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  isDefaultShipping: boolean;
};

// Required, matching the API (src/app/api/addresses): state + ZIP are mandatory because this
// store only ships within the US and EasyPost can't rate a shipment without them.
const REQUIRED: { key: keyof Values; message: string }[] = [
  { key: "fullName", message: "Enter the recipient's full name" },
  { key: "phone", message: "Enter a phone number" },
  { key: "addressLine1", message: "Enter the street address" },
  { key: "city", message: "Enter the city" },
  { key: "state", message: "Enter the state" },
  { key: "postalCode", message: "Enter the ZIP code" },
];

/**
 * Create/edit a shipping address. Shared by /addresses and the checkout's inline "add address"
 * drawer, so both always validate and save identically. Country is fixed to US (the store only
 * ships within the US). Calls `onSaved` with the saved address from the API.
 */
export function AddressForm({
  address,
  onSaved,
  onCancel,
  defaultShippingByDefault = false,
}: {
  address?: SavedAddress | null;
  onSaved: (address: SavedAddress) => void;
  onCancel?: () => void;
  /** Pre-tick "default shipping" (e.g. for a customer's very first address). */
  defaultShippingByDefault?: boolean;
}) {
  const [values, setValues] = useState<Values>({
    label: address?.label ?? "Home",
    fullName: address?.fullName ?? "",
    phone: address?.phone ?? "",
    addressLine1: address?.addressLine1 ?? "",
    addressLine2: address?.addressLine2 ?? "",
    city: address?.city ?? "",
    state: address?.state ?? "",
    postalCode: address?.postalCode ?? "",
    isDefaultShipping: address?.isDefaultShipping ?? defaultShippingByDefault,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof Values, string>>>({});
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Partial<Record<keyof Values, string>> = {};
    for (const { key, message } of REQUIRED) {
      if (!String(values[key]).trim()) nextErrors[key] = message;
    }
    if (!nextErrors.postalCode && !ZIP_FORMAT.test(values.postalCode.trim())) {
      nextErrors.postalCode = "Enter a valid 5-digit ZIP code (e.g. 90012)";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    const payload = {
      ...values,
      label: values.label.trim() || "Home",
      addressLine2: values.addressLine2.trim() || undefined,
      country: "US",
      isDefaultBilling: address?.isDefaultBilling ?? false,
    };
    try {
      const res = address
        ? await apiClient.put<SavedAddress>(`/addresses/${address.id}`, payload)
        : await apiClient.post<SavedAddress>("/addresses", payload);
      toast.success(address ? "Address updated" : "Address added");
      onSaved(res.data);
    } catch (err: any) {
      const data = err?.response?.data;
      // The server's ZIP check (real ZIP, matches the state) is shown on the ZIP field itself.
      if (data?.field === "postalCode" && typeof data.error === "string") {
        setErrors((e) => ({ ...e, postalCode: data.error }));
      } else {
        toast.error(data?.error || "Failed to save address");
      }
    } finally {
      setSaving(false);
    }
  };

  const field = (key: keyof Values, label: string, props: React.ComponentProps<typeof Input> = {}, optional = false) => (
    <div>
      <Label htmlFor={`addr-${key}`} required={REQUIRED.some((r) => r.key === key)} className="mb-2">
        {label}
        {optional && <span className="ml-1 font-normal text-text-muted">(optional)</span>}
      </Label>
      <Input
        id={`addr-${key}`}
        value={String(values[key])}
        onChange={(e) => set(key, e.target.value as never)}
        aria-invalid={errors[key] ? true : undefined}
        aria-describedby={errors[key] ? `addr-${key}-error` : undefined}
        className="h-11 rounded-none"
        {...props}
      />
      {errors[key] && (
        <p id={`addr-${key}-error`} className="mt-1.5 text-xs text-error">
          {errors[key]}
        </p>
      )}
    </div>
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {field("label", "Label", { placeholder: "e.g. Home, Work" })}
      {field("fullName", "Full Name", { autoComplete: "name" })}
      {field("phone", "Phone", { type: "tel", autoComplete: "tel" })}
      {field("addressLine1", "Street Address", { autoComplete: "address-line1" })}
      {field("addressLine2", "Apartment, suite, etc.", { autoComplete: "address-line2" }, true)}
      <div className="grid grid-cols-2 gap-4">
        {field("city", "City", { autoComplete: "address-level2" })}
        {field("state", "State", { autoComplete: "address-level1", placeholder: "e.g. CA" })}
      </div>
      <div className="grid grid-cols-2 gap-4">
        {field("postalCode", "ZIP Code", { autoComplete: "postal-code", inputMode: "numeric" })}
        <div>
          <Label htmlFor="addr-country" className="mb-2">Country</Label>
          {/* Fixed — this store only ships within the US. */}
          <Input id="addr-country" value="United States" disabled className="h-11 rounded-none" />
        </div>
      </div>

      <label className="mt-1 flex cursor-pointer items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={values.isDefaultShipping}
          onChange={(e) => set("isDefaultShipping", e.target.checked)}
          className="size-4 cursor-pointer accent-[var(--color-primary)]"
        />
        Use as my default shipping address
      </label>

      <div className={cn("mt-2 flex gap-3", onCancel ? "flex-row" : "flex-col")}>
        {onCancel && (
          <Button type="button" variant="outline-strong" size="xl" className="flex-1" onClick={onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="default" size="xl" className="flex-1" disabled={saving}>
          {saving ? "Saving…" : address ? "Save Address" : "Add Address"}
        </Button>
      </div>
    </form>
  );
}
