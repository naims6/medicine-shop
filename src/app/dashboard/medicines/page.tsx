"use client";

import React, { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Clock,
  Eye,
  Filter,
  Layers,
  PackagePlus,
  PackageX,
  Pencil,
  Pill,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import {
  useCreateMedicine,
  useDeleteMedicine,
  useGetMedicines,
  useMedicineKpis,
  useMedicineMeta,
  useRestockMedicine,
  useToggleMedicineStatus,
  useUpdateMedicine,
} from "@/hooks/medicines";
import { BatchManagementModal } from "@/components/medicines/BatchManagementModal";
import { BulkRestockModal } from "@/components/medicines/BulkRestockModal";
import { BulkUploadModal } from "@/components/medicines/BulkUploadModal";
import { MedicineDetailModal } from "@/components/medicines/MedicineDetailModal";
import { MedicineModal, type MedicineFormData } from "@/components/medicines/MedicineModal";
import { DataTable } from "@/components/shared/DataTable";
import { DeleteConfirmModal } from "@/components/shared/DeleteConfirmModal";
import { FormField } from "@/components/shared/FormField";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Pagination } from "@/components/shared/Pagination";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableCell, TableRow } from "@/components/ui/table";
import type {
  Medicine,
  MedicineDetail,
  MedicineListItem,
  MedicinesQuery,
} from "@/types";
import { isApiError } from "@/lib/apiErrors";
import { getBatchAnalysis } from "@/lib/expiryUtils";
import { cn, formatCurrency } from "@/lib/utils";

const PAGE_SIZE = 10;

type StockFilter = NonNullable<MedicinesQuery["stockFilter"]>;

const STOCK_OPTIONS: { value: StockFilter; label: string }[] = [
  { value: "all", label: "All Medicines" },
  { value: "low", label: "Low Stock Only" },
  { value: "expiring", label: "Expiring Soon (<90d)" },
  { value: "expired", label: "Expired Batches Only" },
  { value: "out", label: "Out of Stock Only" },
];

const KPI_TONES = {
  slate: "border-emerald-500 ring-2 ring-emerald-500/10",
  amber: "border-amber-500 ring-2 ring-amber-500/10",
  orange: "border-orange-500 ring-2 ring-orange-500/10",
  red: "border-red-500 ring-2 ring-red-500/10",
  rose: "border-rose-500 ring-2 ring-rose-500/10",
} as const;

const COLUMNS = [
  { key: "medicine", label: "Medicine & Strength" },
  { key: "generic", label: "Generic Name" },
  { key: "form", label: "Form" },
  { key: "expiry", label: "Earliest Expiry" },
  { key: "manufacturer", label: "Manufacturer" },
  { key: "price", label: "Selling Price", className: "text-right" },
  { key: "stock", label: "Stock Level", className: "text-center" },
  { key: "status", label: "Status", className: "text-center" },
  { key: "actions", label: "Actions", className: "text-right" },
];

const restockSchema = z.object({
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
  batchNumber: z.string().trim().min(1, "Batch number is required"),
  expiryDate: z.string().min(1, "Expiry date is required"),
  mfgDate: z.string().optional(),
});

type RestockFormData = z.infer<typeof restockSchema>;

function resolveError(error: unknown, fallback: string): string {
  return isApiError(error) ? error.message : fallback;
}

function generateBatchNumber(manufacturer: string): string {
  const name = manufacturer.toLowerCase();
  const prefix = name.includes("beximco")
    ? "BX"
    : name.includes("square")
      ? "SQ"
      : name.includes("renata")
        ? "REN"
        : "BT";
  const year = new Date().getFullYear().toString().slice(-2);
  const suffix = Math.floor(100 + Math.random() * 900);
  return `${prefix}-${year}${suffix}`;
}

function defaultExpiryDate(): string {
  const date = new Date();
  date.setFullYear(date.getFullYear() + 2);
  return date.toISOString().split("T")[0];
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function toMedicine(detail: MedicineDetail): Medicine {
  const batches = [...detail.batches].sort(
    (a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime(),
  );

  return {
    ...detail,
    earliestExpiryDate: batches[0]?.expiryDate ?? null,
    totalBatchesCount: detail.batches.length,
  };
}

interface KpiCardProps {
  label: string;
  value: number | string;
  hint: string;
  icon: React.ReactNode;
  active: boolean;
  tone: keyof typeof KPI_TONES;
  valueClassName: string;
  onClick: () => void;
}

function KpiCard({
  label,
  value,
  hint,
  icon,
  active,
  tone,
  valueClassName,
  onClick,
}: KpiCardProps) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} className="text-left">
      <Card
        className={cn(
          "p-3.5 transition-all hover:shadow-xs",
          active ? KPI_TONES[tone] : "border-slate-200 hover:border-slate-300",
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {label}
          </span>
          {icon}
        </div>
        <p className={cn("mt-1 font-mono text-2xl font-bold", valueClassName)}>
          {value}
        </p>
        <span className="text-[11px] text-slate-400">{hint}</span>
      </Card>
    </button>
  );
}

interface MedicineRowProps {
  medicine: MedicineListItem;
  isToggling: boolean;
  isDeleting: boolean;
  onView: (medicine: MedicineListItem) => void;
  onEdit: (medicine: MedicineListItem) => void;
  onRestock: (medicine: MedicineListItem) => void;
  onDelete: (medicine: MedicineListItem) => void;
  onToggleStatus: (medicine: MedicineListItem) => void;
}

function MedicineRow({
  medicine,
  isToggling,
  isDeleting,
  onView,
  onEdit,
  onRestock,
  onDelete,
  onToggleStatus,
}: MedicineRowProps) {
  const isOut = medicine.currentStock <= 0;
  const isLow =
    medicine.currentStock > 0 && medicine.currentStock <= medicine.minStockAlert;
  const analysis = medicine.earliestExpiryDate
    ? getBatchAnalysis(medicine.earliestExpiryDate)
    : null;

  return (
    <TableRow>
      <TableCell>
        <div className="font-bold text-slate-900">{medicine.name}</div>
        <div className="text-[11px] font-mono text-slate-500">
          {medicine.strength} • {medicine.shelfLocation || "Rack N/A"}
        </div>
      </TableCell>
      <TableCell className="max-w-[170px] truncate text-slate-600">
        {medicine.genericName}
      </TableCell>
      <TableCell>
        <Badge variant="secondary" className="text-[10px]">
          {medicine.dosageForm}
        </Badge>
      </TableCell>
      <TableCell>
        {analysis ? (
          <div className="space-y-1">
            <div className="font-mono text-[11px] text-slate-700">
              {formatDate(medicine.earliestExpiryDate)}
            </div>
            <Badge
              variant="outline"
              className={cn("text-[10px]", analysis.badgeClass)}
            >
              {analysis.label}
            </Badge>
            {medicine.totalBatchesCount > 1 && (
              <span className="block text-[9px] text-slate-500">
                +{medicine.totalBatchesCount - 1} more
              </span>
            )}
          </div>
        ) : (
          <span className="text-[11px] italic text-slate-400">No batch</span>
        )}
      </TableCell>
      <TableCell className="max-w-[150px] truncate text-slate-600">
        {medicine.manufacturer}
      </TableCell>
      <TableCell className="text-right font-mono font-bold text-slate-900">
        {formatCurrency(medicine.sellingPrice)}
        <span className="-mt-0.5 block text-[10px] font-sans font-normal text-slate-400">
          per {medicine.unit}
        </span>
      </TableCell>
      <TableCell className="text-center">
        <div className="inline-flex flex-col items-center gap-1">
          <Badge
            variant={isOut ? "destructive" : isLow ? "warning" : "success"}
            className="text-[10px]"
          >
            {isOut
              ? `0 ${medicine.unit}s (Out)`
              : isLow
                ? `${medicine.currentStock} ${medicine.unit}s (Low)`
                : `${medicine.currentStock} ${medicine.unit}s`}
          </Badge>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0 text-[10px]"
            onClick={() => onRestock(medicine)}
          >
            <PackagePlus className="w-3 h-3" />
            Restock
          </Button>
        </div>
      </TableCell>
      <TableCell className="text-center">
        <button
          type="button"
          disabled={isToggling}
          onClick={() => onToggleStatus(medicine)}
          className="inline-flex disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Badge
            variant={medicine.isActive ? "success" : "secondary"}
            className="gap-1.5"
          >
            {isToggling ? (
              <LoadingSpinner size="w-2.5 h-2.5" />
            ) : medicine.isActive ? (
              <Check className="w-3 h-3" />
            ) : (
              <X className="w-3 h-3" />
            )}
            {medicine.isActive ? "Active" : "Inactive"}
          </Badge>
        </button>
      </TableCell>
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-0.5">
          <Button
            variant="ghost"
            size="icon-sm"
            title="View specifications and batches"
            onClick={() => onView(medicine)}
          >
            <Eye className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Edit medicine"
            onClick={() => onEdit(medicine)}
          >
            <Pencil className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Delete medicine"
            disabled={isDeleting}
            onClick={() => onDelete(medicine)}
            className="hover:bg-rose-50 hover:text-rose-600 text-slate-400"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}

interface RestockFormProps {
  medicine: MedicineListItem;
  isPending: boolean;
  onSubmit: (data: RestockFormData) => Promise<void>;
  onCancel: () => void;
}

function RestockForm({
  medicine,
  isPending,
  onSubmit,
  onCancel,
}: RestockFormProps) {
  const [quantity, setQuantity] = useState<number | string>(50);
  const [expiryDate, setExpiryDate] = useState(defaultExpiryDate);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RestockFormData>({
    resolver: zodResolver(restockSchema),
    defaultValues: {
      quantity: 50,
      batchNumber: generateBatchNumber(medicine.manufacturer),
      expiryDate: expiryDate,
      mfgDate: "",
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-500">Medicine:</span>
          <span className="font-bold text-slate-900">
            {medicine.name} ({medicine.strength})
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Manufacturer:</span>
          <span className="text-slate-700">{medicine.manufacturer}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Current Stock:</span>
          <span className="font-mono font-bold text-slate-900">
            {medicine.currentStock} {medicine.unit}s
          </span>
        </div>
      </div>

      <FormField label={`Shipment Quantity (${medicine.unit}s)`} htmlFor="quantity" required error={errors.quantity?.message}>
        <Input
          id="quantity"
          type="number"
          min="1"
          {...register("quantity", {
            valueAsNumber: true,
            onChange: (event) => setQuantity(event.target.value),
          })}
        />
        <div className="flex items-center gap-1.5 pt-1">
          <span className="text-[11px] text-slate-400">Presets:</span>
          {[20, 50, 100, 200].map((preset) => (
            <Button
              key={preset}
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setValue("quantity", preset);
                setQuantity(preset);
              }}
            >
              +{preset}
            </Button>
          ))}
        </div>
      </FormField>

      <FormField label="Manufacturer Batch No." htmlFor="batchNumber" required error={errors.batchNumber?.message}>
        <div className="flex gap-2">
          <Input id="batchNumber" className="font-mono uppercase" {...register("batchNumber")} />
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setValue("batchNumber", generateBatchNumber(medicine.manufacturer))
            }
          >
            <Sparkles className="w-3.5 h-3.5" />
            Auto
          </Button>
        </div>
      </FormField>

      <FormField label="Batch Expiry Date" htmlFor="expiryDate" required error={errors.expiryDate?.message}>
        <Input
          id="expiryDate"
          type="date"
          {...register("expiryDate", {
            onChange: (event) => setExpiryDate(event.target.value),
          })}
        />
        {expiryDate && (
          <p className="text-[11px] text-slate-500">
            Expiry: {formatDate(expiryDate)}
          </p>
        )}
      </FormField>

      <FormField label="Mfg. Date (optional)" htmlFor="mfgDate" error={errors.mfgDate?.message}>
        <Input id="mfgDate" type="date" {...register("mfgDate")} />
      </FormField>

      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
        Updated total stock:{" "}
        <strong className="font-mono">
          {medicine.currentStock + (Number(quantity) || 0)} {medicine.unit}s
        </strong>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? <LoadingSpinner size="w-3.5 h-3.5" color="border-white/40 border-t-white" /> : null}
          Confirm Shipment
        </Button>
      </div>
    </form>
  );
}

export default function MedicinesPage() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedManufacturer, setSelectedManufacturer] = useState("All");
  const [selectedForm, setSelectedForm] = useState("All");
  const [statusFilter, setStatusFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [page, setPage] = useState(1);

  const [medicineModalOpen, setMedicineModalOpen] = useState(false);
  const [medicineToEdit, setMedicineToEdit] = useState<Medicine | null>(null);
  const [detailMedicineId, setDetailMedicineId] = useState<string | null>(null);
  const [batchMedicine, setBatchMedicine] = useState<Pick<MedicineDetail, "id" | "name"> | null>(null);
  const [restockTarget, setRestockTarget] = useState<MedicineListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MedicineListItem | null>(null);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [bulkRestockOpen, setBulkRestockOpen] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const listQuery = useMemo<MedicinesQuery>(
    () => ({
      page,
      limit: PAGE_SIZE,
      search: search || undefined,
      category: selectedCategory !== "All" ? selectedCategory : undefined,
      manufacturer: selectedManufacturer !== "All" ? selectedManufacturer : undefined,
      dosageForm: selectedForm !== "All" ? selectedForm : undefined,
      status: statusFilter !== "all" ? statusFilter : undefined,
      stockFilter: stockFilter !== "all" ? stockFilter : undefined,
    }),
    [page, search, selectedCategory, selectedManufacturer, selectedForm, statusFilter, stockFilter],
  );

  const {
    data,
    isLoading,
    isFetching,
    error: listError,
    refetch: refetchList,
  } = useGetMedicines(listQuery);
  const { data: kpis, isLoading: kpisLoading } = useMedicineKpis();
  const { data: meta } = useMedicineMeta();

  const createMedicine = useCreateMedicine();
  const updateMedicine = useUpdateMedicine();
  const toggleStatus = useToggleMedicineStatus();
  const restockMutation = useRestockMedicine();
  const deleteMedicine = useDeleteMedicine();

  const medicines = data?.data ?? [];
  const pagination = data?.meta;
  const categories = meta?.categories ?? [];
  const manufacturers = meta?.manufacturers ?? [];
  const dosageForms = meta?.dosageForms ?? [];

  const hasActiveFilters =
    Boolean(searchInput) ||
    selectedCategory !== "All" ||
    selectedManufacturer !== "All" ||
    selectedForm !== "All" ||
    statusFilter !== "all" ||
    stockFilter !== "all";

  const openCreate = () => {
    setMedicineToEdit(null);
    setMedicineModalOpen(true);
  };

  const openEdit = (medicine: Medicine) => {
    setMedicineToEdit(medicine);
    setMedicineModalOpen(true);
  };

  const openDetail = (medicine: MedicineListItem) => {
    setDetailMedicineId(medicine.id);
  };

  const openBatch = (medicine: MedicineDetail) => {
    setDetailMedicineId(null);
    setBatchMedicine({ id: medicine.id, name: medicine.name });
  };

  const closeBatch = () => {
    const id = batchMedicine?.id ?? null;
    setBatchMedicine(null);
    if (id) setDetailMedicineId(id);
  };

  const editFromDetail = (medicine: MedicineDetail) => {
    setDetailMedicineId(null);
    openEdit(toMedicine(medicine));
  };

  const handleFormSubmit = async (form: MedicineFormData) => {
    setActionError("");
    try {
      if (medicineToEdit) {
        await updateMedicine.mutateAsync({
          id: medicineToEdit.id,
          payload: {
            name: form.name,
            genericName: form.genericName,
            strength: form.strength,
            dosageForm: form.dosageForm,
            manufacturer: form.manufacturer,
            category: form.category,
            sellingPrice: form.sellingPrice,
            unit: form.unit,
            shelfLocation: form.shelfLocation?.trim() || undefined,
            minStockAlert: form.minStockAlert,
            isActive: form.isActive,
          },
        });
        return;
      }

      await createMedicine.mutateAsync({
        name: form.name,
        genericName: form.genericName,
        strength: form.strength,
        dosageForm: form.dosageForm,
        manufacturer: form.manufacturer,
        category: form.category,
        sellingPrice: form.sellingPrice,
        unit: form.unit,
        shelfLocation: form.shelfLocation?.trim() || undefined,
        minStockAlert: form.minStockAlert,
        isActive: form.isActive,
        initialStock: form.currentStock,
        batchNumber: generateBatchNumber(form.manufacturer),
        expiryDate: defaultExpiryDate(),
      });
    } catch (error) {
      setActionError(resolveError(error, "Failed to save medicine."));
      throw error;
    }
  };

  const handleToggleStatus = async (medicine: MedicineListItem) => {
    setActionError("");
    try {
      await toggleStatus.mutateAsync(medicine.id);
    } catch (error) {
      setActionError(resolveError(error, "Failed to update medicine status."));
    }
  };

  const handleRestockSubmit = async (form: RestockFormData) => {
    if (!restockTarget) return;
    setActionError("");
    try {
      await restockMutation.mutateAsync({
        id: restockTarget.id,
        payload: {
          batchNumber: form.batchNumber,
          expiryDate: form.expiryDate,
          quantity: form.quantity,
          ...(form.mfgDate ? { mfgDate: form.mfgDate } : {}),
        },
      });
      setRestockTarget(null);
    } catch (error) {
      setActionError(resolveError(error, "Failed to restock medicine."));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setActionError("");
    try {
      await deleteMedicine.mutateAsync(deleteTarget.id);
      if (medicines.length === 1 && page > 1) setPage((current) => current - 1);
      setDeleteTarget(null);
    } catch (error) {
      setDeleteTarget(null);
      setActionError(resolveError(error, "Failed to delete medicine."));
    }
  };

  const resetFilters = () => {
    setSearchInput("");
    setSearch("");
    setSelectedCategory("All");
    setSelectedManufacturer("All");
    setSelectedForm("All");
    setStatusFilter("all");
    setStockFilter("all");
    setPage(1);
  };

  const kpiValue = (value: number | undefined) =>
    kpisLoading ? "…" : (value ?? 0);

  return (
    <div className="max-w-7xl space-y-5">
      <PageHeader
        title="Medicines"
        description="Manage the pharmacy catalogue, batch expiry, and stock levels."
        icon={<Pill className="w-5 h-5 text-emerald-600" />}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setBulkImportOpen(true)}>
              <Upload className="w-3.5 h-3.5" />
              Bulk Import
            </Button>
            <Button variant="outline" onClick={() => setBulkRestockOpen(true)}>
              <PackagePlus className="w-3.5 h-3.5" />
              Bulk Restock
            </Button>
            <Button onClick={openCreate}>
              <Plus className="w-3.5 h-3.5" />
              Add Medicine
            </Button>
          </div>
        }
      />

      {listError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{resolveError(listError, "Failed to load medicines.")}</span>
            <Button variant="outline" size="sm" onClick={() => void refetchList()}>
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {actionError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{actionError}</span>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Dismiss error"
              onClick={() => setActionError("")}
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-5">
        <KpiCard
          label="Total Catalogue"
          value={kpiValue(kpis?.totalCatalogue)}
          hint="Total registered brands"
          icon={<Layers className="w-3.5 h-3.5 text-slate-500" />}
          active={stockFilter === "all"}
          tone="slate"
          valueClassName="text-slate-900"
          onClick={() => { setStockFilter("all"); setPage(1); }}
        />
        <KpiCard
          label="Low Stock"
          value={kpiValue(kpis?.lowStockCount)}
          hint="Below threshold limit"
          icon={<AlertTriangle className="w-3.5 h-3.5 text-amber-600" />}
          active={stockFilter === "low"}
          tone="amber"
          valueClassName="text-amber-700"
          onClick={() => { setStockFilter("low"); setPage(1); }}
        />
        <KpiCard
          label="Expiring Soon"
          value={kpiValue(kpis?.expiringSoonCount)}
          hint="Requires clearance"
          icon={<Clock className="w-3.5 h-3.5 text-orange-600" />}
          active={stockFilter === "expiring"}
          tone="orange"
          valueClassName="text-orange-700"
          onClick={() => { setStockFilter("expiring"); setPage(1); }}
        />
        <KpiCard
          label="Expired Stock"
          value={kpiValue(kpis?.expiredCount)}
          hint="Do not sell • Blocked"
          icon={<Clock className="w-3.5 h-3.5 text-red-600" />}
          active={stockFilter === "expired"}
          tone="red"
          valueClassName="text-red-700"
          onClick={() => { setStockFilter("expired"); setPage(1); }}
        />
        <KpiCard
          label="Out of Stock"
          value={kpiValue(kpis?.outOfStockCount)}
          hint="Immediate supplier restock"
          icon={<PackageX className="w-3.5 h-3.5 text-rose-600" />}
          active={stockFilter === "out"}
          tone="rose"
          valueClassName="text-rose-700"
          onClick={() => { setStockFilter("out"); setPage(1); }}
        />
      </div>

      <Card className="p-3 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 w-4 h-4 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <Input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search brand, generic, batch #, manufacturer…"
            className="pl-9 pr-9"
          />
          {searchInput && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Clear search"
              className="absolute right-1 top-1/2 -translate-y-1/2"
              onClick={() => setSearchInput("")}
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <div className="mr-1 flex items-center gap-1 text-slate-500">
            <Filter className="w-3.5 h-3.5" />
            <span className="text-[11px] font-semibold uppercase tracking-wider">
              Filters:
            </span>
          </div>

          <Select
            value={stockFilter}
            onValueChange={(value) => { setStockFilter(value as StockFilter); setPage(1); }}
          >
            <SelectTrigger className="w-[170px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STOCK_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedForm}
            onValueChange={(value) => { setSelectedForm(value); setPage(1); }}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Forms</SelectItem>
              {dosageForms.map((form) => (
                <SelectItem key={form} value={form}>{form}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedCategory}
            onValueChange={(value) => { setSelectedCategory(value); setPage(1); }}
          >
            <SelectTrigger className="w-[170px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Categories</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category} value={category}>{category}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedManufacturer}
            onValueChange={(value) => { setSelectedManufacturer(value); setPage(1); }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Manufacturers</SelectItem>
              {manufacturers.map((manufacturer) => (
                <SelectItem key={manufacturer} value={manufacturer}>
                  {manufacturer}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(value) => { setStatusFilter(value); setPage(1); }}
          >
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="active">Active Only</SelectItem>
              <SelectItem value="inactive">Inactive Only</SelectItem>
            </SelectContent>
          </Select>

          {isFetching && !isLoading && (
            <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
              <LoadingSpinner size="w-3 h-3" />
              Updating…
            </span>
          )}

          {hasActiveFilters && (
            <Button
              type="button"
              variant="link"
              className="ml-auto h-auto p-0"
              onClick={resetFilters}
            >
              Reset Filters
            </Button>
          )}
        </div>
      </Card>

      <DataTable
        columns={COLUMNS}
        data={medicines}
        loading={isLoading}
        fetching={isFetching}
        emptyMessage={
          hasActiveFilters
            ? "No medicines match the current filters."
            : "No medicines found."
        }
        renderRow={(medicine) => (
          <MedicineRow
            key={medicine.id}
            medicine={medicine}
            isToggling={toggleStatus.isPending}
            isDeleting={deleteMedicine.isPending && deleteTarget?.id === medicine.id}
            onView={openDetail}
            onEdit={openEdit}
            onRestock={setRestockTarget}
            onDelete={setDeleteTarget}
            onToggleStatus={(item) => void handleToggleStatus(item)}
          />
        )}
        footer={
          pagination && (
            <Pagination
              meta={pagination}
              page={page}
              onPageChange={setPage}
              isFetching={isFetching}
              itemLabel="medicines"
            />
          )
        }
      />

      <MedicineModal
        isOpen={medicineModalOpen}
        onClose={() => setMedicineModalOpen(false)}
        onSubmit={handleFormSubmit}
        initialData={medicineToEdit}
        mode={medicineToEdit ? "edit" : "create"}
      />

      <MedicineDetailModal
        isOpen={Boolean(detailMedicineId)}
        onClose={() => setDetailMedicineId(null)}
        medicineId={detailMedicineId}
        onEdit={editFromDetail}
        onManageBatches={openBatch}
      />

      {batchMedicine && (
        <BatchManagementModal
          isOpen
          onClose={closeBatch}
          medicineId={batchMedicine.id}
          medicineName={batchMedicine.name}
        />
      )}

      <BulkUploadModal
        isOpen={bulkImportOpen}
        onClose={() => setBulkImportOpen(false)}
      />

      <BulkRestockModal
        isOpen={bulkRestockOpen}
        onClose={() => setBulkRestockOpen(false)}
      />

      <Modal
        isOpen={Boolean(restockTarget)}
        onClose={() => setRestockTarget(null)}
        title="Restock Batch Shipment"
        description={`Record newly received stock for ${restockTarget?.name ?? ""}`}
        maxWidth="max-w-md"
      >
        {restockTarget && (
          <RestockForm
            key={restockTarget.id}
            medicine={restockTarget}
            isPending={restockMutation.isPending}
            onSubmit={handleRestockSubmit}
            onCancel={() => setRestockTarget(null)}
          />
        )}
      </Modal>

      {deleteTarget && (
        <DeleteConfirmModal
          isOpen
          title="Delete Medicine"
          description={
            <p>
              Delete <strong>{deleteTarget.name}</strong> and all its batch
              records? This action cannot be undone.
            </p>
          }
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => void handleDelete()}
          isDeleting={deleteMedicine.isPending}
        />
      )}
    </div>
  );
}
