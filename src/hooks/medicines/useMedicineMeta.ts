"use client";

import { useQuery } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";

export function useMedicineMeta() {
  return useQuery({
    queryKey: ["medicines", "meta"],
    queryFn: () => medicineService.getMeta(),
    staleTime: 5 * 60 * 1000, // meta (categories/manufacturers) changes infrequently
  });
}
