import { api } from "@/lib/apiClient";
import type {
  MedicineListItem,
  MedicineResponse,
  MedicineDetail,
  MedicineSearchResult,
  MedicineBatch,
  MedicineKpis,
  MedicineMeta,
  DeleteMedicineResponse,
  DeleteMedicineBatchResponse,
  CreateMedicinePayload,
  UpdateMedicinePayload,
  RestockMedicinePayload,
  UpdateMedicineBatchPayload,
  MedicinesQuery,
  MedicineSearchQuery,
  MedicineBatchesQuery,
  BulkCreatePayload,
  BulkRestockPayload,
  BulkCreateResult,
  BulkRestockResult,
  PaginationMeta,
} from "@/types";

export interface PaginatedMedicines {
  data: MedicineListItem[];
  meta: PaginationMeta;
}

export interface PaginatedMedicineBatches {
  data: MedicineBatch[];
  meta: PaginationMeta;
}

function buildMedicinesQs(query: MedicinesQuery): string {
  const p = new URLSearchParams();
  if (query.page !== undefined) p.set("page", String(query.page));
  if (query.limit !== undefined) p.set("limit", String(query.limit));
  if (query.search?.trim()) p.set("search", query.search.trim());
  if (query.category && query.category !== "All") p.set("category", query.category);
  if (query.manufacturer && query.manufacturer !== "All") p.set("manufacturer", query.manufacturer);
  if (query.dosageForm && query.dosageForm !== "All") p.set("dosageForm", query.dosageForm);
  if (query.status && query.status.toLowerCase() !== "all") p.set("status", query.status);
  if (query.stockFilter && query.stockFilter !== "all") p.set("stockFilter", query.stockFilter);
  if (query.sortOrder) p.set("sortOrder", query.sortOrder);
  const qs = p.toString();
  return qs ? `?${qs}` : "";
}

export const medicineService = {
  /** GET /medicines — paginated, filterable list */
  getAll(query: MedicinesQuery = {}): Promise<PaginatedMedicines> {
    return api.getPaginated<MedicineListItem>(
      `/medicines${buildMedicinesQs(query)}`,
    ) as unknown as Promise<PaginatedMedicines>;
  },

  /** GET /medicines/kpis */
  getKpis(): Promise<MedicineKpis> {
    return api.get<MedicineKpis>("/medicines/kpis");
  },

  /** GET /medicines/meta */
  getMeta(): Promise<MedicineMeta> {
    return api.get<MedicineMeta>("/medicines/meta");
  },

  /** GET /medicines/search */
  search(query: MedicineSearchQuery = {}): Promise<MedicineSearchResult[]> {
    const p = new URLSearchParams();
    if (query.q?.trim()) p.set("q", query.q.trim());
    if (query.limit !== undefined) p.set("limit", String(query.limit));
    if (query.category && query.category !== "All") p.set("category", query.category);
    if (query.manufacturer && query.manufacturer !== "All") p.set("manufacturer", query.manufacturer);
    if (query.dosageForm && query.dosageForm !== "All") p.set("dosageForm", query.dosageForm);
    if (query.inStockOnly) p.set("inStockOnly", "true");
    const qs = p.toString();
    return api.get<MedicineSearchResult[]>(`/medicines/search${qs ? `?${qs}` : ""}`);
  },

  /** GET /medicines/:id */
  getById(id: string): Promise<MedicineDetail> {
    return api.get<MedicineDetail>(`/medicines/${id}`);
  },

  /** POST /medicines */
  create(payload: CreateMedicinePayload): Promise<MedicineResponse> {
    return api.post<MedicineResponse>("/medicines", payload);
  },

  /** PATCH /medicines/:id */
  update(id: string, payload: UpdateMedicinePayload): Promise<MedicineResponse> {
    return api.patch<MedicineResponse>(`/medicines/${id}`, payload);
  },

  /** PATCH /medicines/:id/toggle-status */
  toggleStatus(id: string): Promise<MedicineResponse> {
    return api.patch<MedicineResponse>(`/medicines/${id}/toggle-status`);
  },

  /** POST /medicines/:id/restock */
  restock(id: string, payload: RestockMedicinePayload): Promise<MedicineResponse> {
    return api.post<MedicineResponse>(`/medicines/${id}/restock`, payload);
  },

  /** DELETE /medicines/:id */
  delete(id: string): Promise<DeleteMedicineResponse> {
    return api.delete<DeleteMedicineResponse>(`/medicines/${id}`);
  },

  /** GET /medicines/:id/batches */
  getBatches(id: string, query: MedicineBatchesQuery = {}): Promise<PaginatedMedicineBatches> {
    const p = new URLSearchParams();
    if (query.page !== undefined) p.set("page", String(query.page));
    if (query.limit !== undefined) p.set("limit", String(query.limit));
    if (query.status && query.status !== "all") p.set("status", query.status);
    if (query.sortOrder) p.set("sortOrder", query.sortOrder);
    const qs = p.toString();
    return api.getPaginated<MedicineBatch>(
      `/medicines/${id}/batches${qs ? `?${qs}` : ""}`,
    ) as unknown as Promise<PaginatedMedicineBatches>;
  },

  /** PATCH /medicines/:id/batches/:batchId */
  updateBatch(
    id: string,
    batchId: string,
    payload: UpdateMedicineBatchPayload,
  ): Promise<MedicineBatch> {
    return api.patch<MedicineBatch>(`/medicines/${id}/batches/${batchId}`, payload);
  },

  /** DELETE /medicines/:id/batches/:batchId */
  deleteBatch(id: string, batchId: string): Promise<DeleteMedicineBatchResponse> {
    return api.delete<DeleteMedicineBatchResponse>(
      `/medicines/${id}/batches/${batchId}`,
    );
  },

  /** POST /medicines/bulk — create multiple medicines from CSV rows */
  bulkCreate(payload: BulkCreatePayload): Promise<BulkCreateResult> {
    return api.post<BulkCreateResult>("/medicines/bulk", payload);
  },

  /** POST /medicines/bulk-restock — restock multiple medicines from CSV rows */
  bulkRestock(payload: BulkRestockPayload): Promise<BulkRestockResult> {
    return api.post<BulkRestockResult>("/medicines/bulk-restock", payload);
  },
};
