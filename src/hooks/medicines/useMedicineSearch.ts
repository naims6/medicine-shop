"use client";

import { useQuery } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";
import type { MedicineSearchQuery } from "@/types";

export function useMedicineSearch(query: MedicineSearchQuery, enabled = true) {
  return useQuery({
    queryKey: ["medicines", "search", query],
    queryFn: () => medicineService.search(query),
    enabled: enabled && (query.q?.trim().length ?? 0) >= 2,
    staleTime: 15 * 1000,
    placeholderData: (prev) => prev,
  });
}
