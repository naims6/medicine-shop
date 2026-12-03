"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";
import type { BulkCreatePayload } from "@/types";

export function useBulkCreateMedicines() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: BulkCreatePayload) => medicineService.bulkCreate(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["medicines"] });
    },
  });
}
