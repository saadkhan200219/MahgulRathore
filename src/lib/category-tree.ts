// Pure helpers for turning the flat category list from the API into the two-level tree.
// Safe to import from both client components and server code.

export interface CategoryLike {
  id: string;
  name: string;
  parentId?: string | null;
}

export type CategoryNode<T extends CategoryLike> = T & { children: T[] };

/** Main categories (alphabetical, as the API returns them), each with its sub-categories. */
export function buildCategoryTree<T extends CategoryLike>(categories: T[]): CategoryNode<T>[] {
  return categories
    .filter((c) => !c.parentId)
    .map((main) => ({
      ...main,
      children: categories.filter((c) => c.parentId === main.id),
    }));
}

export interface CategoryOption {
  id: string;
  /** Just this category's name. */
  name: string;
  /** Full path for display in a closed dropdown, e.g. "Jackets › Leather Jackets". */
  label: string;
  /** 0 = main category, 1 = sub-category. */
  depth: 0 | 1;
}

/** Flat, correctly-ordered list for dropdowns: each main category followed by its sub-categories. */
export function categoryOptions<T extends CategoryLike>(categories: T[]): CategoryOption[] {
  const options: CategoryOption[] = [];
  for (const main of buildCategoryTree(categories)) {
    options.push({ id: main.id, name: main.name, label: main.name, depth: 0 });
    for (const child of main.children) {
      options.push({
        id: child.id,
        name: child.name,
        label: `${main.name} › ${child.name}`,
        depth: 1,
      });
    }
  }
  return options;
}
