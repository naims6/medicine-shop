"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";
import type { RestockMedicinePayload } from "@/types";

export function useRestockMedicine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: RestockMedicinePayload }) =>
      medicineService.restock(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["medicines"] });
    },
  });
}
