
export enum StockStatus {
  CRITICAL_LOW = 'CRITICAL LOW',
  LOW = 'LOW',
  NORMAL = 'NORMAL',
  OVERSTOCKED = 'OVERSTOCKED'
}

export interface InventoryRecord {
  date: string;
  location: string;
  driver: string;
  credit: number;
  totalShelf: number;
  targetPar: number;
  stockVsPar: number;
  estConsumption: number;
  daysUntilStockout: number;
  stockStatus: StockStatus;
  needsReorder: boolean;
  unitsNeeded: number;
}

export interface DashboardStats {
  totalLocations: number;
  criticalAlerts: number;
  totalUnitsNeeded: number;
  averageStockHealth: number;
  statusCounts: Record<StockStatus, number>;
  locationGroups: Record<string, InventoryRecord[]>;
}
