"use client";

import { useEffect, useState } from "react";
import { MapPinIcon, PlusIcon } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "@/lib/api/client";
import type { SavedAddress } from "@/lib/types/address";
import { AccountShell } from "@/components/store/account/AccountShell";
import { AddressForm } from "@/components/store/account/AddressForm";
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export default function AddressesPage() {
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SavedAddress | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedAddress | null>(null);

  const fetchAddresses = async () => {
    try {
      const res = await apiClient.get<SavedAddress[]>("/addresses");
      setAddresses(res.data);
    } catch {
      toast.error("Failed to load addresses");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAddresses();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (address: SavedAddress) => {
    setEditing(address);
    setFormOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiClient.delete(`/addresses/${deleteTarget.id}`);
      toast.success("Address deleted");
      setDeleteTarget(null);
      fetchAddresses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to delete address");
    }
  };

  const setDefaultShipping = async (address: SavedAddress) => {
    try {
      // The API expects missing optional fields to be absent, not null (as they come back from
      // the database) — sending null for addressLine2 would be rejected.
      await apiClient.put(`/addresses/${address.id}`, {
        label: address.label,
        fullName: address.fullName,
        phone: address.phone,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2 ?? undefined,
        city: address.city,
        state: address.state ?? undefined,
        postalCode: address.postalCode ?? undefined,
        country: address.country,
        isDefaultShipping: true,
        isDefaultBilling: address.isDefaultBilling,
      });
      toast.success("Default address updated");
      fetchAddresses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to update default address");
    }
  };

  return (
    <AccountShell title="My Addresses" description="Saved shipping addresses make checkout faster.">
      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2" aria-busy="true">
          <Skeleton className="h-48 w-full rounded-none" />
          <Skeleton className="h-48 w-full rounded-none" />
        </div>
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-5 p-0 md:grid-cols-2">
          {addresses.map((address) => (
            <li
              key={address.id}
              className="relative flex flex-col border border-border p-6 transition-shadow duration-300 hover:shadow-[var(--shadow-md)]"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-[11px] font-semibold tracking-[0.2em] uppercase">{address.label}</p>
                {address.isDefaultShipping && (
                  <span className="bg-primary px-2.5 py-1 text-[10px] font-semibold tracking-[0.16em] text-white uppercase">
                    Default
                  </span>
                )}
              </div>
              <div className="mt-4 text-sm leading-relaxed">
                <p className="font-medium">{address.fullName}</p>
                <p className="text-text-muted">
                  {address.addressLine1}
                  {address.addressLine2 ? `, ${address.addressLine2}` : ""}
                </p>
                <p className="text-text-muted">
                  {address.city}
                  {address.state ? `, ${address.state}` : ""} {address.postalCode ?? ""}
                </p>
                <p className="text-text-muted">{address.phone}</p>
              </div>
              <div className="mt-auto flex flex-wrap gap-x-5 gap-y-2 pt-6 text-xs tracking-[0.12em] uppercase">
                <button type="button" onClick={() => openEdit(address)} className="cursor-pointer border-none bg-transparent p-0 text-[var(--color-text)] underline-offset-4 hover:underline">
                  Edit
                </button>
                {!address.isDefaultShipping && (
                  <button
                    type="button"
                    onClick={() => setDefaultShipping(address)}
                    className="cursor-pointer border-none bg-transparent p-0 text-[var(--color-text)] underline-offset-4 hover:underline"
                  >
                    Set as default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDeleteTarget(address)}
                  className="cursor-pointer border-none bg-transparent p-0 text-error underline-offset-4 hover:underline"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}

          <li>
            <button
              type="button"
              onClick={openCreate}
              className="group flex h-full min-h-48 w-full cursor-pointer flex-col items-center justify-center gap-3 border border-dashed border-border-strong bg-transparent text-text-muted transition-colors duration-300 hover:border-primary hover:text-[var(--color-text)]"
            >
              <span className="flex size-12 items-center justify-center rounded-full border border-border-strong transition-all duration-300 group-hover:border-primary group-hover:bg-primary group-hover:text-white">
                {addresses.length === 0 ? <MapPinIcon className="size-5" strokeWidth={1.5} /> : <PlusIcon className="size-5" strokeWidth={1.5} />}
              </span>
              <span className="text-xs font-semibold tracking-[0.18em] uppercase">
                {addresses.length === 0 ? "Add your first address" : "Add new address"}
              </span>
            </button>
          </li>
        </ul>
      )}

      <Sheet open={formOpen} onOpenChange={setFormOpen}>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>{editing ? "Edit Address" : "New Address"}</SheetTitle>
          </SheetHeader>
          <SheetBody>
            {formOpen && (
              <AddressForm
                key={editing?.id ?? "new"}
                address={editing}
                defaultShippingByDefault={addresses.length === 0}
                onCancel={() => setFormOpen(false)}
                onSaved={() => {
                  setFormOpen(false);
                  fetchAddresses();
                }}
              />
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete &quot;{deleteTarget?.label}&quot;?</DialogTitle>
          </DialogHeader>
          <p className="text-text-muted">This cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AccountShell>
  );
}
