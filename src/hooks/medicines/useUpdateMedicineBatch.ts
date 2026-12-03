"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";
import type { UpdateMedicineBatchPayload } from "@/types";

export function useUpdateMedicineBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      batchId,
      payload,
    }: {
      id: string;
      batchId: string;
      payload: UpdateMedicineBatchPayload;
    }) => medicineService.updateBatch(id, batchId, payload),
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ["medicines", variables.id, "batches"] });
      qc.invalidateQueries({ queryKey: ["medicines"] });
    },
  });
}
