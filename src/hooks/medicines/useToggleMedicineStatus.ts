"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";

export function useToggleMedicineStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => medicineService.toggleStatus(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["medicines"] });
    },
  });
}
