"use client";

import React, { useRef, useState, useCallback } from "react";
import { useBulkCreateMedicines } from "@/hooks/medicines";
import type { BulkCreateMedicineItem, BulkCreateResult } from "@/types";
import { Modal } from "@/components/shared/Modal";
import {
  Upload,
  Download,
  FileText,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";

// ── CSV template columns ─────────────────────────────────────────────────────
const CSV_HEADERS = [
  "name", "genericName", "strength", "dosageForm", "manufacturer",
  "category", "sellingPrice", "unit", "shelfLocation", "minStockAlert",
  "isActive", "initialStock", "batchNumber", "expiryDate", "mfgDate",
];

const CSV_EXAMPLE = [
  "Napa Extra", "Paracetamol + Caffeine", "500mg+65mg", "Tablet",
  "Beximco Pharmaceuticals Ltd", "Analgesic & Antipyretic", "3.50",
  "Piece", "Rack A-1", "20", "true", "100", "BX-2601", "2028-12-31", "2026-01-01",
];

function downloadTemplate() {
  const rows = [CSV_HEADERS.join(","), CSV_EXAMPLE.join(",")];
  const blob = new Blob([rows.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "bulk_medicines_template.csv";
  a.click();
  URL.revokeObjectURL(url);
}

function parseCSV(text: string): BulkCreateMedicineItem[] {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  return lines.slice(1).filter((l) => l.trim()).map((line) => {
    const values = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = values[i] ?? ""; });
    return {
      name: row.name ?? "",
      genericName: row.genericName ?? "",
      strength: row.strength ?? "",
      dosageForm: row.dosageForm ?? "",
      manufacturer: row.manufacturer ?? "",
      category: row.category ?? "",
      sellingPrice: parseFloat(row.sellingPrice) || 0,
      unit: row.unit ?? "",
      shelfLocation: row.shelfLocation || undefined,
      minStockAlert: row.minStockAlert ? parseInt(row.minStockAlert, 10) : 20,
      isActive: row.isActive !== "false",
      initialStock: row.initialStock ? parseInt(row.initialStock, 10) : 0,
      batchNumber: row.batchNumber ?? "",
      expiryDate: row.expiryDate ?? "",
      mfgDate: row.mfgDate || undefined,
    } as BulkCreateMedicineItem;
  });
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

type Step = "upload" | "preview" | "result";

export function BulkUploadModal({ isOpen, onClose }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("upload");
  const [rows, setRows] = useState<BulkCreateMedicineItem[]>([]);
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<BulkCreateResult | null>(null);
  const [fileError, setFileError] = useState("");

  const bulkCreate = useBulkCreateMedicines();

  const handleClose = () => {
    setStep("upload");
    setRows([]);
    setFileName("");
    setResult(null);
    setFileError("");
    onClose();
  };

  const handleFile = useCallback((file: File) => {
    if (!file.name.endsWith(".csv")) {
      setFileError("Please upload a .csv file.");
      return;
    }
    setFileError("");
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsed = parseCSV(text);
      if (parsed.length === 0) {
        setFileError("CSV is empty or has no data rows.");
        return;
      }
      setRows(parsed);
      setStep("preview");
    };
    reader.readAsText(file);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleSubmit = async () => {
    const res = await bulkCreate.mutateAsync({ medicines: rows });
    setResult(res);
    setStep("result");
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Bulk Import Medicines"
      description="Upload a CSV file to add multiple medicines at once"
      maxWidth="max-w-2xl"
    >
      {/* ── Step indicator ── */}
      <div className="flex items-center gap-2 mb-5">
        {(["upload", "preview", "result"] as Step[]).map((s, i) => (
          <React.Fragment key={s}>
            <div className={`flex items-center gap-1.5 text-xs font-semibold ${step === s ? "text-emerald-700" : i < ["upload","preview","result"].indexOf(step) ? "text-slate-400" : "text-slate-300"}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border ${step === s ? "bg-emerald-600 border-emerald-600 text-white" : i < ["upload","preview","result"].indexOf(step) ? "bg-slate-200 border-slate-200 text-slate-500" : "border-slate-200 text-slate-300"}`}>{i + 1}</span>
              <span className="hidden sm:inline capitalize">{s}</span>
            </div>
            {i < 2 && <div className="flex-1 h-px bg-slate-200" />}
          </React.Fragment>
        ))}
      </div>

      {/* ── Step 1: Upload ── */}
      {step === "upload" && (
        <div className="space-y-4">
          <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center cursor-pointer hover:border-emerald-400 hover:bg-emerald-50/30 transition-colors group"
          >
            <Upload className="w-8 h-8 mx-auto text-slate-300 group-hover:text-emerald-500 transition-colors mb-3" />
            <p className="text-sm font-semibold text-slate-700">Drop your CSV here, or click to browse</p>
            <p className="text-xs text-slate-400 mt-1">Only .csv files are accepted</p>
            <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }} />
          </div>
          {fileError && (
            <div className="flex items-center gap-2 text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-3">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{fileError}</span>
            </div>
          )}
          <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
            <div>
              <p className="text-xs font-semibold text-slate-700">Need a template?</p>
              <p className="text-[11px] text-slate-400 mt-0.5">Download our CSV template with all required columns and an example row</p>
            </div>
            <button onClick={downloadTemplate} className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:text-emerald-700 transition-colors shrink-0 cursor-pointer">
              <Download className="w-3.5 h-3.5" />
              Template
            </button>
          </div>
          <div className="text-[11px] text-slate-400 space-y-1 p-3 bg-slate-50 rounded-lg border border-slate-100">
            <p className="font-semibold text-slate-600">Required columns:</p>
            <p className="font-mono leading-relaxed">name, genericName, strength, dosageForm, manufacturer, category, sellingPrice, unit, batchNumber, expiryDate</p>
            <p className="font-semibold text-slate-600 pt-1">Optional:</p>
            <p className="font-mono">shelfLocation, minStockAlert, isActive, initialStock, mfgDate</p>
          </div>
        </div>
      )}

      {/* ── Step 2: Preview ── */}
      {step === "preview" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-600" />
              <span className="text-sm font-semibold text-slate-700">{fileName}</span>
              <span className="text-xs text-slate-500">— {rows.length} row{rows.length !== 1 ? "s" : ""} to import</span>
            </div>
            <button onClick={() => { setStep("upload"); setRows([]); setFileName(""); }} className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1 cursor-pointer">
              <X className="w-3.5 h-3.5" /> Change file
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-72">
            <table className="w-full text-left text-xs border-collapse min-w-[700px]">
              <thead className="bg-slate-50 sticky top-0 z-10">
                <tr className="border-b border-slate-200 text-[10px] text-slate-500 uppercase tracking-wider font-semibold">
                  <th className="py-2 px-3">#</th>
                  <th className="py-2 px-3">Name</th>
                  <th className="py-2 px-3">Strength</th>
                  <th className="py-2 px-3">Form</th>
                  <th className="py-2 px-3">Price</th>
                  <th className="py-2 px-3">Stock</th>
                  <th className="py-2 px-3">Batch</th>
                  <th className="py-2 px-3">Expiry</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => (
                  <tr key={i} className="hover:bg-slate-50/60">
                    <td className="py-2 px-3 text-slate-400 font-mono">{i + 1}</td>
                    <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap">{r.name || <span className="text-rose-500 italic">missing</span>}</td>
                    <td className="py-2 px-3 text-slate-600">{r.strength}</td>
                    <td className="py-2 px-3 text-slate-600">{r.dosageForm}</td>
                    <td className="py-2 px-3 font-mono text-slate-900">৳{r.sellingPrice}</td>
                    <td className="py-2 px-3 font-mono">{r.initialStock ?? 0}</td>
                    <td className="py-2 px-3 font-mono text-slate-700">{r.batchNumber || <span className="text-rose-500 italic">missing</span>}</td>
                    <td className="py-2 px-3 font-mono text-slate-700">{r.expiryDate || <span className="text-rose-500 italic">missing</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button onClick={() => setStep("upload")} className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer">Back</button>
            <button onClick={handleSubmit} disabled={bulkCreate.isPending} className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-60 cursor-pointer">
              {bulkCreate.isPending ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Importing…</> : <><Upload className="w-3.5 h-3.5" /> Import {rows.length} Medicines</>}
            </button>
          </div>
        </div>
      )}

      {/* ── Step 3: Result ── */}
      {step === "result" && result && (
        <div className="space-y-4">
          {/* Summary bar */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <p className="text-xl font-bold font-mono text-slate-900">{result.totalRows}</p>
              <p className="text-[11px] text-slate-500 font-medium">Total Rows</p>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
              <p className="text-xl font-bold font-mono text-emerald-700">{result.successCount}</p>
              <p className="text-[11px] text-emerald-600 font-medium">Imported</p>
            </div>
            <div className={`p-3 rounded-xl border text-center ${result.failedCount > 0 ? "bg-rose-50 border-rose-200" : "bg-slate-50 border-slate-200"}`}>
              <p className={`text-xl font-bold font-mono ${result.failedCount > 0 ? "text-rose-700" : "text-slate-400"}`}>{result.failedCount}</p>
              <p className={`text-[11px] font-medium ${result.failedCount > 0 ? "text-rose-600" : "text-slate-400"}`}>Failed</p>
            </div>
          </div>

          {result.successCount > 0 && (
            <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span className="font-medium">{result.successCount} medicine{result.successCount !== 1 ? "s" : ""} successfully added to catalogue.</span>
            </div>
          )}

          {result.errors.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-rose-700 flex items-center gap-1.5">
                <XCircle className="w-3.5 h-3.5" /> Failed rows — please fix and re-upload
              </p>
              <div className="rounded-xl border border-rose-200 overflow-hidden max-h-48 overflow-y-auto">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-rose-50 border-b border-rose-200 text-[10px] text-rose-700 uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="py-2 px-3">Row</th>
                      <th className="py-2 px-3">Medicine</th>
                      <th className="py-2 px-3">Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rose-100 bg-white">
                    {result.errors.map((e) => (
                      <tr key={e.row}>
                        <td className="py-2 px-3 font-mono font-bold text-rose-700">{e.row}</td>
                        <td className="py-2 px-3 text-slate-700">{e.identifier || "—"}</td>
                        <td className="py-2 px-3 text-rose-700">{e.error}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            {result.failedCount > 0 && (
              <button onClick={() => { setStep("upload"); setResult(null); setRows([]); setFileName(""); }} className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" /> Upload Again
              </button>
            )}
            <button onClick={handleClose} className="px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer">Done</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
