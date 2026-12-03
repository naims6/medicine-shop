"use client";

import React from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Layers,
  MapPin,
  Package,
  Pill,
  RefreshCw,
  Tag,
  XCircle,
} from "lucide-react";

import { useGetMedicineById } from "@/hooks/medicines";
import type { MedicineDetail } from "@/types";
import { Modal } from "@/components/shared/Modal";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn, formatCurrency } from "@/lib/utils";
import { formatExpiryDate, getBatchAnalysis } from "@/lib/expiryUtils";
import { isApiError } from "@/lib/apiErrors";

interface MedicineDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  medicineId: string | null;
  onEdit?: (medicine: MedicineDetail) => void;
  onManageBatches?: (medicine: MedicineDetail) => void;
}

interface SpecCardProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}

function SpecCard({ icon, label, value, mono }: SpecCardProps) {
  return (
    <Card className="p-3 space-y-1">
      <div className="flex items-center gap-1.5 text-slate-400 font-medium">
        {icon}
        <span>{label}</span>
      </div>
      <p
        className={cn(
          "font-semibold text-slate-900",
          mono ? "font-mono" : "text-xs",
        )}
      >
        {value}
      </p>
    </Card>
  );
}

export function MedicineDetailModal({
  isOpen,
  onClose,
  medicineId,
  onEdit,
  onManageBatches,
}: MedicineDetailModalProps) {
  const {
    data: medicine,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetMedicineById(isOpen ? medicineId : null);

  if (!isOpen || !medicineId) return null;

  const errorMessage = error
    ? isApiError(error)
      ? error.message
      : "Failed to load medicine details."
    : "";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Medicine Specifications"
      description={medicine ? `System ID: ${medicine.id}` : "Medicine record"}
      maxWidth="max-w-2xl"
    >
      {isLoading ? (
        <LoadingSpinner centered label="Loading medicine details…" />
      ) : errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>{errorMessage}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void refetch()}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : medicine ? (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  {medicine.name}
                </h3>
                <Badge variant="secondary">{medicine.dosageForm}</Badge>
                {isFetching && <LoadingSpinner size="w-3 h-3" />}
              </div>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                {medicine.genericName}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <span className="text-lg font-bold font-mono text-emerald-700">
                {formatCurrency(medicine.sellingPrice)}
              </span>
              <span className="block text-[10px] text-slate-400">
                per {medicine.unit}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <SpecCard
              icon={<Tag className="w-3.5 h-3.5" />}
              label="Strength"
              value={medicine.strength}
            />
            <SpecCard
              icon={<Pill className="w-3.5 h-3.5" />}
              label="Category"
              value={medicine.category}
            />
            <SpecCard
              icon={<Building2 className="w-3.5 h-3.5" />}
              label="Manufacturer"
              value={medicine.manufacturer}
            />
            <SpecCard
              icon={<MapPin className="w-3.5 h-3.5" />}
              label="Shelf Location"
              value={medicine.shelfLocation || "Unassigned"}
            />
            <SpecCard
              icon={<Package className="w-3.5 h-3.5" />}
              label="Current Stock"
              value={`${medicine.currentStock} ${medicine.unit}s`}
              mono
            />
            <SpecCard
              icon={<AlertCircle className="w-3.5 h-3.5" />}
              label="Alert Threshold"
              value={`${medicine.minStockAlert} ${medicine.unit}s`}
              mono
            />
          </div>

          <Card className="p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                Batches & Expiry Breakdown
              </div>
              <span className="font-mono text-[10px] text-slate-500">
                {medicine.batches.length} batch
                {medicine.batches.length === 1 ? "" : "es"}
              </span>
            </div>

            {medicine.batches.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Batch Number</TableHead>
                    <TableHead>Expiry Date</TableHead>
                    <TableHead className="text-center">In Stock</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {medicine.batches.map((batch) => {
                    const analysis = getBatchAnalysis(batch.expiryDate);
                    return (
                      <TableRow key={batch.id}>
                        <TableCell className="font-mono font-bold text-slate-800">
                          {batch.batchNumber}
                        </TableCell>
                        <TableCell className="text-slate-600">
                          <span className="font-mono">{batch.expiryDate}</span>
                          <span className="ml-1.5 text-[10px] text-slate-400">
                            ({formatExpiryDate(batch.expiryDate)})
                          </span>
                        </TableCell>
                        <TableCell className="text-center font-mono font-bold">
                          {batch.stock}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant="outline"
                            className={cn("text-[10px]", analysis.badgeClass)}
                          >
                            {analysis.label}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            ) : (
              <p className="py-3 text-center text-xs italic text-slate-400">
                No batch records registered.
              </p>
            )}
          </Card>

          <div
            className={cn(
              "flex items-center gap-2 rounded-lg border p-3 text-xs",
              medicine.isActive
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-slate-200 bg-slate-100 text-slate-600",
            )}
          >
            {medicine.isActive ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <XCircle className="w-4 h-4 text-slate-500" />
            )}
            <span className="font-medium">
              {medicine.isActive
                ? "Active: available for sale in the POS terminal"
                : "Inactive: hidden from cashier search"}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
            {onManageBatches && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  onClose();
                  onManageBatches(medicine);
                }}
              >
                <Layers className="w-3.5 h-3.5" />
                Manage Batches
              </Button>
            )}
            {onEdit && (
              <Button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(medicine);
                }}
              >
                Edit Details
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
