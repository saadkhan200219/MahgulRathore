"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api/client";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Warehouse } from "@/lib/types/warehouse";

const emptyForm = {
  name: "",
  code: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "US",
  isActive: true,
  isDefault: false,
};

export default function WarehousesPage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [settingUp, setSettingUp] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Warehouse | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const fetchWarehouses = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<Warehouse[]>("/admin/warehouses");
      setWarehouses(res.data);
    } catch {
      toast.error("Failed to load warehouses");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWarehouses();
  }, []);

  const runSetup = async () => {
    setSettingUp(true);
    try {
      const res = await apiClient.post("/admin/inventory/setup");
      toast.success(
        `Set up 2 warehouses and moved existing stock over (${res.data.variantsBackfilled} variant${res.data.variantsBackfilled === 1 ? "" : "s"})`
      );
      fetchWarehouses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Setup failed");
    } finally {
      setSettingUp(false);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEdit = (w: Warehouse) => {
    setEditing(w);
    setForm({
      name: w.name,
      code: w.code,
      addressLine1: w.addressLine1 || "",
      addressLine2: w.addressLine2 || "",
      city: w.city || "",
      state: w.state || "",
      postalCode: w.postalCode || "",
      country: w.country,
      isActive: w.isActive,
      isDefault: w.isDefault,
    });
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.code.trim()) {
      toast.error("Name and code are required");
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      addressLine1: form.addressLine1 || undefined,
      addressLine2: form.addressLine2 || undefined,
      city: form.city || undefined,
      state: form.state || undefined,
      postalCode: form.postalCode || undefined,
    };
    try {
      if (editing) {
        await apiClient.put(`/admin/warehouses/${editing.id}`, payload);
        toast.success("Warehouse updated");
      } else {
        await apiClient.post("/admin/warehouses", payload);
        toast.success("Warehouse created");
      }
      setFormOpen(false);
      fetchWarehouses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiClient.delete(`/admin/warehouses/${deleteTarget.id}`);
      toast.success("Warehouse deleted");
      setDeleteTarget(null);
      fetchWarehouses();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to delete warehouse");
    }
  };

  const addressLine = (w: Warehouse) => {
    const parts = [w.city, w.state].filter(Boolean);
    return parts.length > 0 ? parts.join(", ") : "Address not added yet";
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-heading text-3xl">Warehouses</h1>
          <p className="mt-1 text-sm text-text-muted">
            Stock is tracked separately for each warehouse. Street addresses can be added later —
            city and state are enough for now.
          </p>
        </div>
        {warehouses.length > 0 && <Button onClick={openCreate}>+ Add Warehouse</Button>}
      </div>

      {loading ? (
        <p className="text-text-muted">Loading...</p>
      ) : warehouses.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-border p-8 text-center">
          <h2 className="font-heading text-xl mb-2">Set up per-warehouse inventory</h2>
          <p className="mx-auto mb-6 max-w-md text-sm text-text-muted">
            This creates the two known warehouses (San Francisco, and a second California
            warehouse) and moves each product&apos;s current stock count into San Francisco. This
            only needs to run once.
          </p>
          <Button onClick={runSetup} disabled={settingUp}>
            {settingUp ? "Setting up..." : "Set up warehouses"}
          </Button>
        </div>
      ) : (
        <div className="rounded-[var(--radius-lg)] border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {warehouses.map((w) => (
                <TableRow key={w.id}>
                  <TableCell className="font-semibold">
                    {w.name}
                    {w.isDefault && (
                      <Badge variant="outline" className="ml-2">
                        Default
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-text-muted">{w.code}</TableCell>
                  <TableCell className="text-text-muted">{addressLine(w)}</TableCell>
                  <TableCell>
                    <Badge variant={w.isActive ? "success" : "outline"}>
                      {w.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(w)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[var(--color-error)]"
                      onClick={() => setDeleteTarget(w)}
                    >
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Warehouse" : "New Warehouse"}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="w-name" required className="mb-2">Name</Label>
                <Input
                  id="w-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. San Francisco Warehouse"
                />
              </div>
              <div>
                <Label htmlFor="w-code" required className="mb-2">Code</Label>
                <Input
                  id="w-code"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                  placeholder="e.g. SF-1"
                />
              </div>
            </div>

            <p className="text-sm text-text-muted">
              Street address isn&apos;t needed yet — fill in what you know now, add the rest later.
            </p>

            <div>
              <Label htmlFor="w-line1" className="mb-2">Address Line 1 (optional)</Label>
              <Input
                id="w-line1"
                value={form.addressLine1}
                onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="w-line2" className="mb-2">Address Line 2 (optional)</Label>
              <Input
                id="w-line2"
                value={form.addressLine2}
                onChange={(e) => setForm({ ...form, addressLine2: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label htmlFor="w-city" className="mb-2">City</Label>
                <Input id="w-city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="w-state" className="mb-2">State</Label>
                <Input id="w-state" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="w-postal" className="mb-2">Postal Code</Label>
                <Input
                  id="w-postal"
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                />
              </div>
            </div>

            <div className="flex gap-8">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="w-4 h-4 cursor-pointer"
                />
                <span className="text-sm font-semibold">Active</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                  className="w-4 h-4 cursor-pointer"
                />
                <span className="text-sm font-semibold">Default warehouse</span>
              </label>
            </div>
            {!form.isActive && (
              <p className="text-sm text-text-muted">
                Its stock stays in the system but stops counting toward what customers can buy.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete &quot;{deleteTarget?.name}&quot;?</DialogTitle>
          </DialogHeader>
          <p className="text-text-muted">
            This only works if the warehouse has never held stock. If it has, deactivate it
            instead by editing it and unchecking Active.
          </p>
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
    </div>
  );
}
