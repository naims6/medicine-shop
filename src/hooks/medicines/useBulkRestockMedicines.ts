"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { medicineService } from "@/services/medicine.service";
import type { BulkRestockPayload } from "@/types";

export function useBulkRestockMedicines() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: BulkRestockPayload) => medicineService.bulkRestock(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["medicines"] });
    },
  });
}
