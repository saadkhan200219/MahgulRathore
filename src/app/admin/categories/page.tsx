"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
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
import { Pagination } from "@/components/ui/pagination";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { XIcon } from "lucide-react";
import { shrinkImage } from "@/components/admin/ImageUploader";

interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string | null;
  isActive: boolean;
  parentId?: string | null;
  /** Only on main categories, as returned by the admin list. */
  children?: Category[];
}

interface ParentOption {
  id: string;
  name: string;
}

// Select value meaning "no parent" — this category is a main category.
const NONE = "none";

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [parents, setParents] = useState<ParentOption[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 40, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [parentId, setParentId] = useState(NONE);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/categories/admin", {
        params: { search: search || undefined, page },
      });
      setCategories(res.data.categories);
      setPagination(res.data.pagination);
    } catch {
      toast.error("Failed to load categories");
    } finally {
      setLoading(false);
    }
  };

  // Every main category, for the "Parent category" dropdown (the table above is paginated).
  const fetchParents = async () => {
    try {
      const res = await apiClient.get<{ categories: ParentOption[] }>("/categories/admin", {
        params: { parents: true },
      });
      setParents(res.data.categories);
    } catch {
      toast.error("Failed to load main categories");
    }
  };

  useEffect(() => {
    fetchCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  useEffect(() => {
    fetchParents();
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchCategories();
  };

  // Pass a main category to start a new sub-category under it.
  const openCreate = (parent?: Category) => {
    setEditing(null);
    setName("");
    setSlug("");
    setSlugTouched(false);
    setDescription("");
    setImageUrl("");
    setParentId(parent?.id ?? NONE);
    setFormOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setSlugTouched(true); // never rewrite an existing slug just because the name changed
    setDescription(cat.description || "");
    setImageUrl(cat.imageUrl || "");
    setParentId(cat.parentId ?? NONE);
    setFormOpen(true);
  };

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  };

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("file", await shrinkImage(file));
    try {
      const res = await apiClient.post<{ url: string }>("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setImageUrl(res.data.url);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to upload image");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!name.trim() || !slug.trim()) {
      toast.error("Name and slug are required");
      return;
    }
    setSaving(true);
    const parent = parentId === NONE ? null : parentId;
    try {
      if (editing) {
        await apiClient.put(`/categories/${editing.id}`, {
          name,
          slug,
          description,
          // null (not undefined) so removing the image actually clears it.
          imageUrl: imageUrl || null,
          parentId: parent,
        });
        toast.success("Category updated");
      } else {
        await apiClient.post("/categories", {
          name,
          slug,
          description,
          imageUrl: imageUrl || undefined,
          parentId: parent,
        });
        toast.success(parent ? "Sub-category created" : "Category created");
      }
      setFormOpen(false);
      fetchCategories();
      fetchParents();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiClient.delete(`/categories/${deleteTarget.id}`);
      toast.success("Category deleted");
      setDeleteTarget(null);
      fetchCategories();
      fetchParents();
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to delete category");
    }
  };

  // Each main category followed directly by its sub-categories.
  const rows = categories.flatMap((main) => [
    { cat: main, isSub: false },
    ...(main.children ?? []).map((child) => ({ cat: child, isSub: true })),
  ]);

  // A main category that has sub-categories has to stay a main category.
  const editingHasChildren = (editing?.children?.length ?? 0) > 0;
  const parentOptions = parents.filter((p) => p.id !== editing?.id);
  const isSubForm = parentId !== NONE;
  const deleteTargetChildCount = deleteTarget?.children?.length ?? 0;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-heading text-3xl">Categories</h1>
        <Button onClick={() => openCreate()}>+ Add Category</Button>
      </div>

      <form onSubmit={handleSearch} className="mb-4">
        <Input
          placeholder="Search categories..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-[300px]"
        />
      </form>

      {loading ? (
        <p className="text-text-muted">Loading...</p>
      ) : (
        <div className="rounded-[var(--radius-lg)] border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead></TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Slug</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-text-muted">
                    No categories found.
                  </TableCell>
                </TableRow>
              )}
              {rows.map(({ cat, isSub }) => (
                <TableRow key={cat.id}>
                  <TableCell>
                    {cat.imageUrl ? (
                      <Image
                        src={cat.imageUrl}
                        alt={cat.name}
                        width={40}
                        height={40}
                        className={`rounded-[var(--radius-sm)] object-cover ${isSub ? "ml-6" : ""}`}
                      />
                    ) : (
                      <div
                        className={`h-10 w-10 rounded-[var(--radius-sm)] bg-bg-muted ${isSub ? "ml-6" : ""}`}
                      />
                    )}
                  </TableCell>
                  <TableCell className={isSub ? "" : "font-semibold"}>
                    {isSub && <span className="mr-2 text-text-muted">↳</span>}
                    {cat.name}
                  </TableCell>
                  <TableCell className="text-text-muted">{cat.slug}</TableCell>
                  <TableCell className="text-text-muted">
                    {isSub
                      ? "Sub-category"
                      : `Main · ${cat.children?.length ?? 0} sub-categor${
                          (cat.children?.length ?? 0) === 1 ? "y" : "ies"
                        }`}
                  </TableCell>
                  <TableCell>{cat.isActive ? "Active" : "Inactive"}</TableCell>
                  <TableCell className="text-right">
                    {!isSub && (
                      <Button variant="ghost" size="sm" onClick={() => openCreate(cat)}>
                        + Sub-category
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => openEdit(cat)}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-[var(--color-error)]"
                      onClick={() => setDeleteTarget(cat)}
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

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        total={pagination.total}
        limit={pagination.limit}
        itemLabel="main categories"
        onPageChange={setPage}
        className="mt-6"
      />

      {/* Create/Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? isSubForm
                  ? "Edit Sub-category"
                  : "Edit Category"
                : isSubForm
                ? "New Sub-category"
                : "New Category"}
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-4">
            <div>
              <Label className="mb-2">Parent category</Label>
              <Select
                value={parentId}
                onValueChange={(v) => setParentId(v as string)}
                disabled={editingHasChildren}
              >
                <SelectTrigger>
                  <SelectValue>
                    {(v: string) =>
                      v === NONE || !v
                        ? "— None (this is a main category) —"
                        : parents.find((p) => p.id === v)?.name
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>— None (this is a main category) —</SelectItem>
                  {parentOptions.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-2 text-sm text-text-muted">
                {editingHasChildren
                  ? "This category has sub-categories, so it has to stay a main category."
                  : "Leave as None for a main category like Hoodies or Sweatshirts. Pick a main category to make this a sub-category, like Zip Hoodies under Hoodies."}
              </p>
            </div>
            <div>
              <Label htmlFor="cat-name" required className="mb-2">Name</Label>
              <Input id="cat-name" value={name} onChange={(e) => handleNameChange(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="cat-slug" required className="mb-2">Slug</Label>
              <Input
                id="cat-slug"
                placeholder="e.g. zip-hoodies"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setSlugTouched(true);
                }}
              />
              <p className="mt-2 text-sm text-text-muted">
                Must be unique across all categories, including sub-categories.
              </p>
            </div>
            <div>
              <Label htmlFor="cat-description" className="mb-2">Description (optional)</Label>
              <Textarea
                id="cat-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-[80px]"
              />
            </div>
            <div>
              <Label className="mb-2">Image (optional)</Label>
              <p className="mb-2 text-sm text-text-muted">
                Shown as the tile photo in the homepage &quot;Shop by Category&quot; section (main
                categories only). Use a <strong>3:4 portrait</strong> image (e.g. 900×1200px) so it
                fills the card without cropping oddly.
              </p>
              {imageUrl ? (
                <div className="relative inline-block">
                  <div className="relative h-24 w-24 overflow-hidden rounded-[var(--radius-md)] border border-border">
                    <Image src={imageUrl} alt="Category" fill className="object-cover" />
                  </div>
                  <button
                    type="button"
                    onClick={() => setImageUrl("")}
                    aria-label="Remove image"
                    className="absolute -top-2 -right-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-none bg-[var(--color-error)] text-white"
                  >
                    <XIcon className="size-3.5" />
                  </button>
                </div>
              ) : (
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={uploading}
                  onChange={(e) => handleImageUpload(e.target.files?.[0])}
                />
              )}
              {uploading && <p className="mt-2 text-sm text-text-muted">Uploading...</p>}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={saving || uploading}>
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
          {deleteTargetChildCount > 0 ? (
            <p className="text-text-muted">
              &quot;{deleteTarget?.name}&quot; still has {deleteTargetChildCount} sub-categor
              {deleteTargetChildCount === 1 ? "y" : "ies"}. Delete{" "}
              {deleteTargetChildCount === 1 ? "it" : "them"} first (or move{" "}
              {deleteTargetChildCount === 1 ? "it" : "them"} to another main category by editing
              {deleteTargetChildCount === 1 ? " it" : " each one"}), then delete this category.
            </p>
          ) : (
            <p className="text-text-muted">
              This cannot be undone. Products in this category will keep their data but lose the
              category link.
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleteTargetChildCount > 0}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
