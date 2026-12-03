"use client";

import { useQuery } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";

export function useMedicineKpis() {
  return useQuery({
    queryKey: ["medicines", "kpis"],
    queryFn: () => medicineService.getKpis(),
    staleTime: 30 * 1000,
  });
}
