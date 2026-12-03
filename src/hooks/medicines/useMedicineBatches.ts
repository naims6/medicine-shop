"use client";

import { useQuery } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";
import type { MedicineBatchesQuery } from "@/types";

export function useMedicineBatches(
  medicineId: string | null,
  query: MedicineBatchesQuery = {},
) {
  return useQuery({
    queryKey: ["medicines", medicineId, "batches", query],
    queryFn: () => medicineService.getBatches(medicineId!, query),
    enabled: Boolean(medicineId),
    staleTime: 30 * 1000,
    placeholderData: (prev) => prev,
  });
}
