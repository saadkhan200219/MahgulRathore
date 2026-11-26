export interface Warehouse {
  id: string;
  name: string;
  code: string;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  country: string;
  isActive: boolean;
  isDefault: boolean;
}
