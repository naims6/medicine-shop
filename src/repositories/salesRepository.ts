import { Sale, DashboardMetrics, PaymentMethod, ExpiringBatchAlert, DosageForm } from "@/types";
import { initialSales } from "@/data/mockSales";
import { medicineRepository } from "./medicineRepository";

const SALES_STORAGE_KEY = "pharmacare_sales_v2";

function getStoredSales(): Sale[] {
  if (typeof window === "undefined") {
    return initialSales;
  }
  try {
    const raw = localStorage.getItem(SALES_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(SALES_STORAGE_KEY, JSON.stringify(initialSales));
      return initialSales;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(SALES_STORAGE_KEY, JSON.stringify(initialSales));
      return initialSales;
    }
    return parsed.map((s: Sale) => {
      const isOwing = s.paymentMethod === "Owing";
      const due =
        typeof s.dueAmount === "number"
          ? s.dueAmount
          : isOwing
          ? Math.max(0, Number((s.totalAmount - (s.amountReceived || 0)).toFixed(2)))
          : 0;

      return {
        ...s,
        dueAmount: due,
        dueStatus:
          s.dueStatus ||
          (isOwing
            ? due === 0
              ? "cleared"
              : (s.amountReceived || 0) > 0
              ? "partially_paid"
              : "unpaid"
            : "cleared"),
      };
    });
  } catch (err) {
    console.error("Failed to load sales from localStorage:", err);
    return initialSales;
  }
}

function saveStoredSales(sales: Sale[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SALES_STORAGE_KEY, JSON.stringify(sales));
  } catch (err) {
    console.error("Failed to save sales to localStorage:", err);
  }
}

function generateInvoiceNumber(salesCount: number): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const seq = String(salesCount + 1).padStart(4, "0");
  return `INV-${year}${month}${day}-${seq}`;
}

export interface ISalesRepository {
  getAll(): Promise<Sale[]>;
  getById(id: string): Promise<Sale | null>;
  getByInvoiceNumber(invoiceNumber: string): Promise<Sale | null>;
  create(saleInput: Omit<Sale, "id" | "invoiceNumber" | "createdAt">): Promise<Sale>;
  collectDue(saleId: string, paymentAmount: number, notes?: string): Promise<Sale>;
  search(filters: {
    query?: string;
    paymentMethod?: PaymentMethod | "All";
    startDate?: string;
    endDate?: string;
  }): Promise<Sale[]>;
  getDashboardMetrics(): Promise<DashboardMetrics>;
  resetToDefault(): Promise<void>;
}

export const salesRepository: ISalesRepository = {
  async getAll(): Promise<Sale[]> {
    const sales = getStoredSales();
    return [...sales].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getById(id: string): Promise<Sale | null> {
    const sales = getStoredSales();
    const found = sales.find((s) => s.id === id);
    return found || null;
  },

  async getByInvoiceNumber(invoiceNumber: string): Promise<Sale | null> {
    const sales = getStoredSales();
    const found = sales.find((s) => s.invoiceNumber.toLowerCase() === invoiceNumber.toLowerCase());
    return found || null;
  },

  async create(saleInput: Omit<Sale, "id" | "invoiceNumber" | "createdAt">): Promise<Sale> {
    const sales = getStoredSales();
    const id = `sale-${Date.now()}`;
    const invoiceNumber = generateInvoiceNumber(sales.length);
    const createdAt = new Date().toISOString();

    const newSale: Sale = {
      ...saleInput,
      id,
      invoiceNumber,
      createdAt,
      status: "completed",
    };

    const updated = [newSale, ...sales];
    saveStoredSales(updated);
    return newSale;
  },

  async collectDue(saleId: string, paymentAmount: number, notes?: string): Promise<Sale> {
    const sales = getStoredSales();
    const saleIndex = sales.findIndex((s) => s.id === saleId);
    if (saleIndex === -1) {
      throw new Error(`Sale with ID ${saleId} not found`);
    }

    const sale = sales[saleIndex];
    const currentReceived = Number(sale.amountReceived || 0);
    const payAmount = Math.max(0, Number(paymentAmount));
    const newAmountReceived = Number((currentReceived + payAmount).toFixed(2));
    const newDueAmount = Math.max(0, Number((sale.totalAmount - newAmountReceived).toFixed(2)));

    const isFullyPaid = newDueAmount <= 0;
    const paymentTimestamp = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

    const paymentLog = isFullyPaid
      ? `[Due settled: ৳${payAmount.toFixed(2)} paid on ${paymentTimestamp}. Fully cleared]`
      : `[Partial payment: ৳${payAmount.toFixed(2)} paid on ${paymentTimestamp}. Remaining due: ৳${newDueAmount.toFixed(2)}]`;

    const updatedNotes = sale.notes ? `${sale.notes} | ${paymentLog}` : paymentLog;

    const updatedSale: Sale = {
      ...sale,
      amountReceived: isFullyPaid ? sale.totalAmount : newAmountReceived,
      dueAmount: isFullyPaid ? 0 : newDueAmount,
      dueStatus: isFullyPaid ? "cleared" : "partially_paid",
      // When all money is paid, permanently convert to Cash / main sale so it is removed from owing!
      paymentMethod: isFullyPaid ? "Cash" : "Owing",
      notes: notes ? `${updatedNotes} (${notes})` : updatedNotes,
    };

    sales[saleIndex] = updatedSale;
    saveStoredSales(sales);
    return updatedSale;
  },

  async search(filters: {
    query?: string;
    paymentMethod?: PaymentMethod | "All";
    startDate?: string;
    endDate?: string;
  }): Promise<Sale[]> {
    const sales = await this.getAll();
    const q = filters.query?.trim().toLowerCase();

    return sales.filter((s) => {
      if (filters.paymentMethod && filters.paymentMethod !== "All" && s.paymentMethod !== filters.paymentMethod) {
        return false;
      }
      if (filters.startDate) {
        const saleDate = new Date(s.createdAt).setHours(0, 0, 0, 0);
        const start = new Date(filters.startDate).setHours(0, 0, 0, 0);
        if (saleDate < start) return false;
      }
      if (filters.endDate) {
        const saleDate = new Date(s.createdAt).setHours(23, 59, 59, 999);
        const end = new Date(filters.endDate).setHours(23, 59, 59, 999);
        if (saleDate > end) return false;
      }
      if (!q) return true;

      return (
        s.invoiceNumber.toLowerCase().includes(q) ||
        s.cashierName.toLowerCase().includes(q) ||
        (s.customerName && s.customerName.toLowerCase().includes(q)) ||
        (s.customerPhone && s.customerPhone.toLowerCase().includes(q)) ||
        s.items.some((item) => item.name.toLowerCase().includes(q) || item.genericName.toLowerCase().includes(q))
      );
    });
  },

  async getDashboardMetrics(): Promise<DashboardMetrics> {
    const allSales = await this.getAll();
    const now = new Date();
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth();
    const todayDate = now.getDate();

    let todaySalesAmount = 0;
    let todayTransactionsCount = 0;

    let weeklySalesAmount = 0;
    let weeklyTransactionsCount = 0;

    let monthlySalesAmount = 0;
    let monthlyTransactionsCount = 0;

    let totalOwingAmount = 0;
    let owingTransactionsCount = 0;

    allSales.forEach((sale) => {
      const due =
        typeof sale.dueAmount === "number"
          ? sale.dueAmount
          : sale.paymentMethod === "Owing"
          ? Math.max(0, sale.totalAmount - (sale.amountReceived || 0))
          : 0;

      if (due > 0) {
        totalOwingAmount += due;
        owingTransactionsCount += 1;
      }
    });

    allSales.forEach((sale) => {
      const sDate = new Date(sale.createdAt);
      const isToday =
        sDate.getFullYear() === todayYear &&
        sDate.getMonth() === todayMonth &&
        sDate.getDate() === todayDate;

      if (isToday) {
        todaySalesAmount += sale.totalAmount;
        todayTransactionsCount += 1;
      }

      const diffDays = (now.getTime() - sDate.getTime()) / (1000 * 3600 * 24);

      if (diffDays >= 0 && diffDays <= 7) {
        weeklySalesAmount += sale.totalAmount;
        weeklyTransactionsCount += 1;
      }

      if (diffDays >= 0 && diffDays <= 30) {
        monthlySalesAmount += sale.totalAmount;
        monthlyTransactionsCount += 1;
      }
    });

    const totalTransactions = allSales.length;
    const totalRevenue = allSales.reduce((acc, s) => acc + s.totalAmount, 0);
    const averageTransactionValue = totalTransactions > 0 ? totalRevenue / totalTransactions : 0;
    const totalMedicinesSold = allSales.reduce((acc, s) => acc + s.totalItems, 0);

    // Top selling medicines aggregated
    const medicineSalesMap = new Map<
      string,
      {
        medicineId: string;
        name: string;
        genericName: string;
        strength: string;
        dosageForm: string;
        totalQuantity: number;
        totalRevenue: number;
      }
    >();

    allSales.forEach((sale) => {
      sale.items.forEach((item) => {
        const existing = medicineSalesMap.get(item.medicineId);
        if (existing) {
          existing.totalQuantity += item.quantity;
          existing.totalRevenue += item.subtotal;
        } else {
          medicineSalesMap.set(item.medicineId, {
            medicineId: item.medicineId,
            name: item.name,
            genericName: item.genericName,
            strength: item.strength,
            dosageForm: item.dosageForm,
            totalQuantity: item.quantity,
            totalRevenue: item.subtotal,
          });
        }
      });
    });

    const topSellingMedicines = Array.from(medicineSalesMap.values())
      .sort((a, b) => b.totalQuantity - a.totalQuantity)
      .slice(0, 5);

    // Weekly Sales: last 7 days daily trend
    const daysMap = new Map<string, { amount: number; count: number; date: string }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayKey = d.toLocaleDateString("en-US", { weekday: "short" });
      const dateKey = d.toISOString().split("T")[0];
      daysMap.set(dateKey, { amount: 0, count: 0, date: dayKey });
    }

    allSales.forEach((sale) => {
      const dateKey = sale.createdAt.split("T")[0];
      if (daysMap.has(dateKey)) {
        const entry = daysMap.get(dateKey)!;
        entry.amount += sale.totalAmount;
        entry.count += 1;
      }
    });

    const weeklySales = Array.from(daysMap.entries()).map(([_, val]) => ({
      day: val.date,
      date: _,
      amount: Math.round(val.amount),
      count: val.count,
    }));

    // Monthly Sales: last 6 months trend
    const monthsMap = new Map<string, { amount: number; count: number }>();
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const monthKey = d.toLocaleDateString("en-US", { month: "short" });
      monthsMap.set(monthKey, { amount: 0, count: 0 });
    }

    allSales.forEach((sale) => {
      const d = new Date(sale.createdAt);
      const monthKey = d.toLocaleDateString("en-US", { month: "short" });
      if (monthsMap.has(monthKey)) {
        const entry = monthsMap.get(monthKey)!;
        entry.amount += sale.totalAmount;
        entry.count += 1;
      }
    });

    const monthlySales = Array.from(monthsMap.entries()).map(([month, val]) => ({
      month,
      amount: Math.round(val.amount),
      count: val.count,
    }));

    const recentTransactions = allSales.slice(0, 6);
    const lowStockMedicines = await medicineRepository.getLowStockMedicines();
    const lowStockCount = lowStockMedicines.length;

    // Fetch batch expiry alerts (<= 90 days)
    const expiringBatchesRaw = await medicineRepository.getExpiringBatches(90);
    const expiringAlerts: ExpiringBatchAlert[] = expiringBatchesRaw.map((item) => {
      let status: "expired" | "critical" | "warning" = "warning";
      if (item.daysRemaining < 0) {
        status = "expired";
      } else if (item.daysRemaining <= 30) {
        status = "critical";
      }

      return {
        medicineId: item.medicine.id,
        medicineName: item.medicine.name,
        strength: item.medicine.strength,
        dosageForm: item.medicine.dosageForm as DosageForm,
        batchNumber: item.batch.batchNumber,
        expiryDate: item.batch.expiryDate,
        stock: item.batch.stock,
        daysRemaining: item.daysRemaining,
        status,
      };
    });

    const expiredCount = expiringAlerts.filter((a) => a.status === "expired").length;
    const expiringCount = expiringAlerts.filter((a) => a.status !== "expired").length;

    return {
      todaySalesAmount,
      todayTransactionsCount,
      weeklySalesAmount,
      weeklyTransactionsCount,
      monthlySalesAmount,
      monthlyTransactionsCount,
      totalRevenue,
      totalTransactions,
      totalOwingAmount: Number(totalOwingAmount.toFixed(2)),
      owingTransactionsCount,
      averageTransactionValue,
      totalMedicinesSold,
      weeklySales,
      monthlySales,
      topSellingMedicines,
      recentTransactions,
      lowStockCount,
      lowStockMedicines,
      expiringCount,
      expiredCount,
      expiringAlerts,
    };
  },

  async resetToDefault(): Promise<void> {
    if (typeof window !== "undefined") {
      localStorage.setItem(SALES_STORAGE_KEY, JSON.stringify(initialSales));
    }
  },
};
