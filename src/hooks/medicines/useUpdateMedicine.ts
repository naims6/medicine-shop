"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";
import type { UpdateMedicinePayload } from "@/types";

export function useUpdateMedicine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateMedicinePayload }) =>
      medicineService.update(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["medicines"] });
    },
  });
}
