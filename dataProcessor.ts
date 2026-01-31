
import { InventoryRecord, StockStatus, DashboardStats } from './types';
import { RAW_CSV_DATA } from './constants';

export function calculateStats(records: InventoryRecord[]): DashboardStats {
  const locationGroups: Record<string, InventoryRecord[]> = {};
  records.forEach(r => {
    if (!locationGroups[r.location]) locationGroups[r.location] = [];
    locationGroups[r.location].push(r);
  });

  const latestByLocation = Object.entries(locationGroups).map(([loc, recs]) => {
    return recs[recs.length - 1];
  });

  return {
    totalLocations: Object.keys(locationGroups).length,
    criticalAlerts: latestByLocation.filter(r => r.stockStatus === StockStatus.CRITICAL_LOW).length,
    totalUnitsNeeded: latestByLocation.reduce((acc, r) => acc + (r.needsReorder ? r.unitsNeeded : 0), 0),
    averageStockHealth: Math.round(latestByLocation.reduce((acc, r) => acc + r.stockVsPar, 0) / latestByLocation.length) || 0,
    statusCounts: {
      [StockStatus.CRITICAL_LOW]: latestByLocation.filter(r => r.stockStatus === StockStatus.CRITICAL_LOW).length,
      [StockStatus.LOW]: latestByLocation.filter(r => r.stockStatus === StockStatus.LOW).length,
      [StockStatus.NORMAL]: latestByLocation.filter(r => r.stockStatus === StockStatus.NORMAL).length,
      [StockStatus.OVERSTOCKED]: latestByLocation.filter(r => r.stockStatus === StockStatus.OVERSTOCKED).length,
    },
    locationGroups
  };
}

export function parseRawCsv(): InventoryRecord[] {
  const lines = RAW_CSV_DATA.split('\n');
  return lines.slice(1)
    .filter(line => line.trim().length > 0)
    .map(line => {
      const parts = line.split(',');
      return {
        date: parts[0],
        location: parts[1],
        driver: parts[2],
        credit: parseInt(parts[3]) || 0,
        totalShelf: parseInt(parts[4]) || 0,
        targetPar: parseInt(parts[5]) || 0,
        stockVsPar: parseInt(parts[6]) || 0,
        estConsumption: parseInt(parts[7]) || 0,
        daysUntilStockout: parseInt(parts[8]) || 0,
        stockStatus: parts[9] as StockStatus,
        needsReorder: parts[11] === 'TRUE',
        unitsNeeded: parseInt(parts[15]) || 0,
      };
    });
}

export function processInventoryData(): { records: InventoryRecord[], stats: DashboardStats } {
  const records = parseRawCsv();
  const stats = calculateStats(records);
  return { records, stats };
}
