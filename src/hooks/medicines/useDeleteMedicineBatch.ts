"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";

export function useDeleteMedicineBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, batchId }: { id: string; batchId: string }) =>
      medicineService.deleteBatch(id, batchId),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["medicines", variables.id, "batches"] });
      qc.invalidateQueries({ queryKey: ["medicines"] });
    },
  });
}
