"use client";

import React, { useState } from "react";
import {
  useMedicineBatches,
  useUpdateMedicineBatch,
  useDeleteMedicineBatch,
} from "@/hooks/medicines";
import type { MedicineBatch, UpdateMedicineBatchPayload } from "@/types";
import { Modal } from "@/components/shared/Modal";
import { getBatchAnalysis } from "@/lib/expiryUtils";
import {
  Pencil,
  Trash2,
  Save,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Layers,
} from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  medicineId: string;
  medicineName: string;
}

const PAGE_SIZE = 8;

type EditState = {
  batchId: string;
  stock: string;
  expiryDate: string;
  mfgDate: string;
  batchNumber: string;
};

export function BatchManagementModal({ isOpen, onClose, medicineId, medicineName }: Props) {
  const [page, setPage] = useState(1);
  const [editState, setEditState] = useState<EditState | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const { data, isLoading, isFetching } = useMedicineBatches(medicineId, {
    page,
    limit: PAGE_SIZE,
    sortOrder: "asc",
  });

  const updateBatch = useUpdateMedicineBatch();
  const deleteBatch = useDeleteMedicineBatch();

  const batches = data?.data ?? [];
  const meta = data?.meta;
  const totalPages = meta?.totalPages ?? 1;
  const totalCount = meta?.total ?? 0;

  const startEdit = (batch: MedicineBatch) => {
    setEditState({
      batchId: batch.id,
      stock: String(batch.stock),
      expiryDate: batch.expiryDate
        ? new Date(batch.expiryDate).toISOString().split("T")[0]
        : "",
      mfgDate: batch.mfgDate
        ? new Date(batch.mfgDate).toISOString().split("T")[0]
        : "",
      batchNumber: batch.batchNumber,
    });
  };

  const cancelEdit = () => setEditState(null);

  const saveEdit = async () => {
    if (!editState) return;
    const payload: UpdateMedicineBatchPayload = {};
    const stock = parseInt(editState.stock, 10);
    if (!isNaN(stock)) payload.stock = stock;
    if (editState.expiryDate) payload.expiryDate = editState.expiryDate;
    if (editState.mfgDate) payload.mfgDate = editState.mfgDate;
    if (editState.batchNumber.trim()) payload.batchNumber = editState.batchNumber.trim();

    await updateBatch.mutateAsync({
      id: medicineId,
      batchId: editState.batchId,
      payload,
    });
    setEditState(null);
  };

  const confirmDelete = async (batchId: string) => {
    setDeletingId(batchId);
    try {
      await deleteBatch.mutateAsync({ id: medicineId, batchId });
      // If we deleted the last item on this page, go back one
      if (batches.length === 1 && page > 1) setPage((p) => p - 1);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => { setEditState(null); setConfirmDeleteId(null); onClose(); }}
      title="Batch Management"
      description={medicineName}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4">
        {/* Header strip */}
        <div className="flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-emerald-600" />
            <span className="font-semibold text-slate-700">{totalCount} batch{totalCount !== 1 ? "es" : ""} on record</span>
          </div>
          {isFetching && (
            <span className="flex items-center gap-1 text-emerald-600 font-medium">
              <Loader2 className="w-3 h-3 animate-spin" /> Updating…
            </span>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs border-collapse min-w-[560px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                <th className="py-2.5 px-3">Batch #</th>
                <th className="py-2.5 px-3">Expiry</th>
                <th className="py-2.5 px-3">Mfg. Date</th>
                <th className="py-2.5 px-3 text-center">Stock</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    {Array.from({ length: 6 }).map((__, j) => (
                      <td key={j} className="py-3 px-3"><div className="h-3 bg-slate-100 rounded w-3/4" /></td>
                    ))}
                  </tr>
                ))
              ) : batches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    <Layers className="w-7 h-7 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-600 text-xs">No batches found</p>
                  </td>
                </tr>
              ) : (
                batches.map((batch) => {
                  const isEditing = editState?.batchId === batch.id;
                  const isDeleting = deletingId === batch.id;
                  const isConfirmingDelete = confirmDeleteId === batch.id;
                  const analysis = getBatchAnalysis(batch.expiryDate);

                  if (isConfirmingDelete) {
                    return (
                      <tr key={batch.id} className="bg-rose-50">
                        <td colSpan={6} className="py-3 px-3">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs text-rose-800">
                              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                              <span>Delete batch <strong>{batch.batchNumber}</strong>? This cannot be undone.</span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button onClick={() => setConfirmDeleteId(null)} className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer">Cancel</button>
                              <button onClick={() => confirmDelete(batch.id)} disabled={isDeleting} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer disabled:opacity-60">
                                {isDeleting ? <><Loader2 className="w-3 h-3 animate-spin" /> Deleting…</> : <><Trash2 className="w-3 h-3" /> Confirm Delete</>}
                              </button>
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  if (isEditing && editState) {
                    return (
                      <tr key={batch.id} className="bg-emerald-50/60">
                        <td className="py-2 px-3">
                          <input
                            value={editState.batchNumber}
                            onChange={(e) => setEditState({ ...editState, batchNumber: e.target.value })}
                            className="w-full px-2 py-1 border border-emerald-300 rounded-md text-xs font-mono text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="date"
                            value={editState.expiryDate}
                            onChange={(e) => setEditState({ ...editState, expiryDate: e.target.value })}
                            className="w-full px-2 py-1 border border-emerald-300 rounded-md text-xs font-mono text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="date"
                            value={editState.mfgDate}
                            onChange={(e) => setEditState({ ...editState, mfgDate: e.target.value })}
                            className="w-full px-2 py-1 border border-emerald-300 rounded-md text-xs font-mono text-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min="0"
                            value={editState.stock}
                            onChange={(e) => setEditState({ ...editState, stock: e.target.value })}
                            className="w-20 px-2 py-1 border border-emerald-300 rounded-md text-xs font-mono font-bold text-slate-900 text-center focus:outline-none focus:ring-1 focus:ring-emerald-500 bg-white"
                          />
                        </td>
                        <td className="py-2 px-3 text-center">—</td>
                        <td className="py-2 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button onClick={cancelEdit} className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer" title="Cancel">
                              <X className="w-3.5 h-3.5" />
                            </button>
                            <button onClick={saveEdit} disabled={updateBatch.isPending} className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer">
                              {updateBatch.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                              <span>Save</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  const expiryStr = batch.expiryDate
                    ? new Date(batch.expiryDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
                    : "—";
                  const mfgStr = batch.mfgDate
                    ? new Date(batch.mfgDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
                    : "—";

                  return (
                    <tr key={batch.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-slate-800">{batch.batchNumber}</td>
                      <td className="py-3 px-3 font-mono text-slate-700 text-[11px]">{expiryStr}</td>
                      <td className="py-3 px-3 font-mono text-slate-500 text-[11px]">{mfgStr}</td>
                      <td className="py-3 px-3 text-center">
                        <span className={`font-mono font-bold text-xs ${batch.stock <= 0 ? "text-rose-600" : "text-slate-900"}`}>
                          {batch.stock}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${analysis.badgeClass}`}>
                          {analysis.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button onClick={() => startEdit(batch)} className="p-1.5 rounded-md text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer" title="Edit batch">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => setConfirmDeleteId(batch.id)} className="p-1.5 rounded-md text-slate-500 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer" title="Delete batch">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!isLoading && meta && totalPages > 1 && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Page {page} of {totalPages}</span>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-1 border-t border-slate-200">
          <button onClick={() => { setEditState(null); setConfirmDeleteId(null); onClose(); }} className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer">
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
