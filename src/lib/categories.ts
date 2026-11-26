import { prisma } from "@/lib/prisma";

// Server-side rules for the two-level category tree (main category → sub-categories).

/** A rule the admin broke (not a server fault) — routes turn this into a readable 4xx. */
export class CategoryRuleError extends Error {
  constructor(
    message: string,
    public status: number = 400
  ) {
    super(message);
  }
}

/** Postgres unique-constraint violation, e.g. a slug that's already taken. */
export function isUniqueViolation(err: unknown): boolean {
  return (err as { code?: string } | null)?.code === "P2002";
}

/**
 * Checks that `parentId` is a valid parent for a category.
 * `selfId` is the category being edited (omit when creating).
 */
export async function assertValidParent(parentId: string, selfId?: string) {
  if (selfId && parentId === selfId) {
    throw new CategoryRuleError("A category can't be its own parent");
  }

  const parent = await prisma.category.findUnique({
    where: { id: parentId },
    select: { parentId: true },
  });
  if (!parent) {
    throw new CategoryRuleError("The selected parent category no longer exists", 404);
  }
  if (parent.parentId) {
    throw new CategoryRuleError(
      "Sub-categories can't have their own sub-categories — choose a main category as the parent"
    );
  }

  if (selfId) {
    const childCount = await prisma.category.count({ where: { parentId: selfId } });
    if (childCount > 0) {
      throw new CategoryRuleError(
        "This category has sub-categories, so it can't become a sub-category itself. Move or delete them first"
      );
    }
  }
}

/**
 * The category ids a product filter should match: the category itself plus, for a main
 * category, all of its sub-categories. So filtering "Jackets" also shows "Leather Jackets".
 */
export async function getCategoryScopeIds(categoryId: string): Promise<string[]> {
  const children = await prisma.category.findMany({
    where: { parentId: categoryId },
    select: { id: true },
  });
  return [categoryId, ...children.map((c) => c.id)];
}
