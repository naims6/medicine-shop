"use client";

import { useQuery } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";
import type { MedicinesQuery } from "@/types";

export function useGetMedicines(query: MedicinesQuery = {}) {
  return useQuery({
    queryKey: ["medicines", query],
    queryFn: () => medicineService.getAll(query),
    staleTime: 30 * 1000,
    placeholderData: (prev) => prev,
  });
}
