"use client";

import { useQuery } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";

export function useGetMedicineById(id: string | null) {
  return useQuery({
    queryKey: ["medicines", id],
    queryFn: () => {
      if (!id) throw new Error("Medicine id is required");
      return medicineService.getById(id);
    },
    enabled: Boolean(id),
    staleTime: 0,
    refetchOnMount: "always",
  });
}
