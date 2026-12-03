export type DosageForm =
  | "Tablet"
  | "Capsule"
  | "Syrup"
  | "Suspension"
  | "Injection"
  | "Eye Drops"
  | "Cream"
  | "Inhaler"
  | "Chewable Tablet"
  | "Suppository";

// ── Batch ──────────────────────────────────────────────────────────────────

export interface MedicineBatch {
  id: string;
  medicineId: string;
  batchNumber: string;
  expiryDate: string; // ISO string from backend
  mfgDate?: string | null;
  stock: number;
  createdAt: string;
  updatedAt: string;
}

/** Lightweight batch shape returned inside search results */
export interface MedicineBatchSummary {
  id: string;
  batchNumber: string;
  expiryDate: string;
  mfgDate?: string | null;
  stock: number;
}

// ── List / paginated shape ─────────────────────────────────────────────────

/** Returned by GET /medicines (paginated list) */
export interface MedicineListItem {
  id: string;
  name: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string;
  category: string;
  sellingPrice: number;
  unit: string;
  shelfLocation?: string | null;
  currentStock: number;
  minStockAlert: number;
  isActive: boolean;
  earliestExpiryDate?: string | null;
  totalBatchesCount: number;
  createdAt: string;
  updatedAt: string;
}

// ── Full medicine shapes ───────────────────────────────────────────────────

/**
 * Returned by POST /medicines, PATCH /medicines/:id,
 * POST /medicines/:id/restock, PATCH /medicines/:id/toggle-status
 */
export interface MedicineResponse {
  id: string;
  name: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string;
  category: string;
  sellingPrice: number;
  unit: string;
  shelfLocation?: string | null;
  currentStock: number;
  minStockAlert: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  batches: MedicineBatch[];
}

/** Returned by GET /medicines/:id */
export type MedicineDetail = MedicineResponse;

// ── Search result ──────────────────────────────────────────────────────────

/** Returned by GET /medicines/search */
export interface MedicineSearchResult {
  id: string;
  name: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string;
  category: string;
  sellingPrice: number;
  unit: string;
  shelfLocation?: string | null;
  currentStock: number;
  minStockAlert: number;
  isActive: boolean;
  earliestExpiryDate?: string | null;
  batches: MedicineBatchSummary[];
}

// ── KPIs & Meta ───────────────────────────────────────────────────────────

export interface MedicineKpis {
  totalCatalogue: number;
  lowStockCount: number;
  outOfStockCount: number;
  expiringSoonCount: number;
  expiredCount: number;
}

export interface MedicineMeta {
  categories: string[];
  manufacturers: string[];
  dosageForms: string[];
}

// ── Delete responses ───────────────────────────────────────────────────────

export interface DeleteMedicineResponse {
  message: string;
  id: string;
}

export interface DeleteMedicineBatchResponse {
  message: string;
  batchId: string;
  medicineId: string;
}

// ── Request payloads ───────────────────────────────────────────────────────

export interface CreateMedicinePayload {
  name: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string;
  category: string;
  sellingPrice: number;
  unit: string;
  shelfLocation?: string;
  minStockAlert?: number;
  isActive?: boolean;
  /** Stock for the first batch — maps to initialStock on the backend */
  initialStock?: number;
  batchNumber: string;
  expiryDate: string; // YYYY-MM-DD
  mfgDate?: string;   // YYYY-MM-DD
}

export interface UpdateMedicinePayload {
  name?: string;
  genericName?: string;
  strength?: string;
  dosageForm?: string;
  manufacturer?: string;
  category?: string;
  sellingPrice?: number;
  unit?: string;
  shelfLocation?: string;
  minStockAlert?: number;
  isActive?: boolean;
}

export interface RestockMedicinePayload {
  batchNumber: string;
  expiryDate: string; // YYYY-MM-DD
  mfgDate?: string;   // YYYY-MM-DD
  quantity: number;
}

export interface UpdateMedicineBatchPayload {
  stock?: number;
  expiryDate?: string;
  mfgDate?: string;
  batchNumber?: string;
}

// ── Query params ───────────────────────────────────────────────────────────

export interface MedicinesQuery {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  manufacturer?: string;
  dosageForm?: string;
  status?: string;
  stockFilter?: "all" | "low" | "out" | "expiring" | "expired";
  sortOrder?: "asc" | "desc";
}

export interface MedicineSearchQuery {
  q?: string;
  limit?: number;
  category?: string;
  manufacturer?: string;
  dosageForm?: string;
  inStockOnly?: boolean;
}

export interface MedicineBatchesQuery {
  page?: number;
  limit?: number;
  status?: "all" | "in_stock" | "out_of_stock" | "expiring" | "expired";
  sortOrder?: "asc" | "desc";
}

// ── Legacy aliases — keep existing POS / CartContext code working ──────────

export interface LegacyMedicineBatch {
  id: string;
  batchNumber: string;
  expiryDate: string;
  mfgDate?: string | null;
  stock: number;
  medicineId?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** @deprecated Use MedicineListItem for new code */
export interface Medicine {
  id: string;
  name: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string;
  category: string;
  sellingPrice: number;
  unit: string;
  shelfLocation?: string | null;
  currentStock: number;
  minStockAlert: number;
  isActive: boolean;
  earliestExpiryDate?: string | null;
  totalBatchesCount?: number;
  createdAt?: string;
  updatedAt?: string;
  batches?: LegacyMedicineBatch[];
}

export interface CartItem {
  medicineId: string;
  name: string;
  genericName: string;
  strength: string;
  dosageForm: DosageForm;
  unitPrice: number;
  unit: string;
  quantity: number;
  subtotal: number;
  currentStock: number;
  batchNumber?: string;
  expiryDate?: string;
}

export interface SaleItemSnapshot {
  medicineId: string;
  name: string;
  genericName: string;
  strength: string;
  dosageForm: DosageForm;
  unitPrice: number;
  unit: string;
  quantity: number;
  subtotal: number;
  batchNumber?: string;
  expiryDate?: string;
}

export interface ExpiringBatchAlert {
  medicineId: string;
  medicineName: string;
  strength: string;
  dosageForm: DosageForm;
  batchNumber: string;
  expiryDate: string;
  stock: number;
  daysRemaining: number;
  status: "expired" | "critical" | "warning";
}

// ── Bulk operations ───────────────────────────────────────────────────────

export interface BulkCreateMedicineItem {
  name: string;
  genericName: string;
  strength: string;
  dosageForm: string;
  manufacturer: string;
  category: string;
  sellingPrice: number;
  unit: string;
  shelfLocation?: string;
  minStockAlert?: number;
  isActive?: boolean;
  initialStock?: number;
  batchNumber: string;
  expiryDate: string;
  mfgDate?: string;
}

export interface BulkCreatePayload {
  medicines: BulkCreateMedicineItem[];
}

export interface BulkRestockItem {
  medicineIdentifier: string; // name or UUID
  batchNumber: string;
  expiryDate: string;
  quantity: number;
  mfgDate?: string;
}

export interface BulkRestockPayload {
  items: BulkRestockItem[];
}

export interface BulkRowError {
  row: number;
  identifier?: string;
  error: string;
}

export interface BulkRestockSummaryItem {
  medicineId: string;
  medicineName: string;
  batchNumber: string;
  quantityAdded: number;
  newBatchStock: number;
  totalMedicineStock: number;
}

export interface BulkCreateResult {
  totalRows: number;
  successCount: number;
  failedCount: number;
  successful: MedicineResponse[];
  errors: BulkRowError[];
}

export interface BulkRestockResult {
  totalRows: number;
  successCount: number;
  failedCount: number;
  successful: BulkRestockSummaryItem[];
  errors: BulkRowError[];
}
