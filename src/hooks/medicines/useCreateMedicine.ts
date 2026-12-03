"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";
import type { CreateMedicinePayload } from "@/types";

export function useCreateMedicine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateMedicinePayload) => medicineService.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["medicines"] });
    },
  });
}
