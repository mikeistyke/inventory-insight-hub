
import React, { useState, useEffect, useMemo } from 'react';
import { processInventoryData, calculateStats } from './dataProcessor';
import { InventoryRecord, StockStatus, DashboardStats } from './types';
import { Icons } from './constants';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';

const StatusCard: React.FC<{
  title: string;
  value: string | number;
  icon: React.ReactNode;
  bgColor: string;
  textColor: string;
  description?: string;
}> = ({ title, value, icon, bgColor, textColor, description }) => (
  <div className={`${bgColor} ${textColor} p-8 rounded-[2.5rem] flex flex-col justify-between shadow-sm transition-transform hover:scale-[1.02] cursor-default h-64`}>
    <div className="flex justify-between items-start">
      <div className="p-3 bg-white/20 rounded-2xl">
        {icon}
      </div>
    </div>
    <div>
      <h3 className="text-lg font-medium opacity-80 mb-1">{title}</h3>
      <div className="text-5xl font-bold tracking-tight">{value}</div>
      {description && <p className="mt-2 text-sm opacity-70 font-medium">{description}</p>}
    </div>
  </div>
);

const LocationSquare: React.FC<{
  record: InventoryRecord;
}> = ({ record }) => {
  const statusColors = {
    [StockStatus.CRITICAL_LOW]: 'bg-rose-100 text-rose-700 border-rose-200',
    [StockStatus.LOW]: 'bg-amber-100 text-amber-700 border-amber-200',
    [StockStatus.NORMAL]: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    [StockStatus.OVERSTOCKED]: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  };

  return (
    <div className={`${statusColors[record.stockStatus] || 'bg-slate-100'} p-6 rounded-[2rem] border-2 flex flex-col justify-between h-56 transition-all hover:shadow-md`}>
      <div className="flex justify-between items-start">
        <span className="text-xs font-bold uppercase tracking-wider opacity-60">Status: {record.stockStatus}</span>
        {record.needsReorder && <span className="bg-rose-500 text-white text-[10px] px-2 py-0.5 rounded-full animate-pulse">REORDER</span>}
      </div>
      <div>
        <h4 className="text-xl font-bold leading-tight truncate">{record.location}</h4>
        <p className="text-sm opacity-75">Driver: {record.driver}</p>
      </div>
      <div className="mt-4 flex items-end justify-between">
        <div>
          <span className="text-3xl font-black">{record.stockVsPar}%</span>
          <span className="text-xs ml-1 opacity-60">of PAR</span>
        </div>
        <div className="text-right">
          <p className="text-[10px] uppercase font-bold opacity-50">Shelf / Par</p>
          <p className="font-bold font-mono">{record.totalShelf} / {record.targetPar}</p>
        </div>
      </div>
    </div>
  );
};

type ReportType = 'last10' | 'datePicker' | 'countEntries' | 'critical' | 'allGood';

const DELIVERY_LOCATIONS = [
  { city: 'Alexandria', address: '7940 Richmond Highway, Alexandria, VA 22306', miles: '108 mi', time: '1h 55m' },
  { city: 'Arlington', address: '1200 South Fern Street, Arlington, VA 22202', miles: '114 mi', time: '2h 05m' },
  { city: 'Charlottesville', address: '3171 District Avenue, Charlottesville, VA 22902', miles: '3.1 mi', time: '8m' },
  { city: 'Chesterfield', address: '1401 Mall Drive, Richmond, VA 23235', miles: '74 mi', time: '1h 12m' },
  { city: 'Fairfax', address: '4725 West Ox Road, Fairfax, VA 22030', miles: '102 mi', time: '1h 45m' },
  { city: 'Fredericksburg', address: '3102 Plank Road #600, Fredericksburg, VA 22407', miles: '68 mi', time: '1h 15m' },
  { city: 'Glen Allen', address: '9650 West Broad Street, Glen Allen, VA 23060', miles: '64 mi', time: '1h 05m' },
  { city: 'Harrisonburg', address: '1830 Reservoir Road, Harrisonburg, VA 22801', miles: '38 mi', time: '48m' },
  { city: 'Leesburg', address: '1300 Edwards Ferry Road, Leesburg, VA 20176', miles: '104 mi', time: '1h 50m' },
  { city: 'Manassas', address: '10701 Sudley Manor Drive, Manassas, VA 20109', miles: '89 mi', time: '1h 32m' },
  { city: 'Newport News', address: '12121 Jefferson Avenue, Newport News, VA 23602', miles: '148 mi', time: '2h 20m' },
  { city: 'Norfolk', address: '850 Glenrock Road, Norfolk, VA 23502', miles: '162 mi', time: '2h 40m' },
  { city: 'Springfield', address: '7373 Boston Boulevard, Springfield, VA 22153', miles: '104 mi', time: '1h 42m' },
  { city: 'Sterling', address: '21398 Price Cascades Plaza, Sterling, VA 20164', miles: '109 mi', time: '1h 58m' },
  { city: 'Winchester', address: '251 Front Royal Pike, Winchester, VA 22602', miles: '92 mi', time: '1h 40m' },
  { city: 'Woodbridge', address: '2700 Potomac Mills Circle Suite 200, Woodbridge, VA 22192', miles: '94 mi', time: '1h 35m' },
].sort((a, b) => a.city.localeCompare(b.city));

export default function App() {
  const [data, setData] = useState<{ records: InventoryRecord[], stats: DashboardStats } | null>(null);
  const [isReportsOpen, setIsReportsOpen] = useState(false);
  const [isEntryOpen, setIsEntryOpen] = useState(false);
  const [isStatusCheckOpen, setIsStatusCheckOpen] = useState(false);
  const [isDeliveryLocsOpen, setIsDeliveryLocsOpen] = useState(false);
  const [statusDialogTarget, setStatusDialogTarget] = useState<StockStatus | null>(null);
  const [reportType, setReportType] = useState<ReportType>('last10');
  const [selectedLocation, setSelectedLocation] = useState<string>('');
  const [startDate, setStartDate] = useState('2025-06-01');
  const [endDate, setEndDate] = useState('2025-09-30');

  // Entry Form State
  const [entryForm, setEntryForm] = useState({
    date: new Date().toISOString().split('T')[0],
    location: '',
    driver: '',
    credit: 0,
    totalShelf: 0,
    targetPar: 0
  });

  useEffect(() => {
    const processed = processInventoryData();
    setData(processed);
    if (processed.stats.totalLocations > 0) {
      const firstLoc = Object.keys(processed.stats.locationGroups)[0];
      setSelectedLocation(firstLoc);
      setEntryForm(prev => ({ ...prev, location: firstLoc }));
    }
  }, []);

  // Update targetPar in form when location changes
  useEffect(() => {
    if (data && entryForm.location) {
      const locRecords = data.stats.locationGroups[entryForm.location];
      if (locRecords && locRecords.length > 0) {
        setEntryForm(prev => ({ ...prev, targetPar: locRecords[locRecords.length - 1].targetPar }));
      }
    }
  }, [entryForm.location, data]);

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;

    const stockVsPar = Math.round((entryForm.totalShelf / (entryForm.targetPar || 1)) * 100);
    let stockStatus = StockStatus.NORMAL;
    if (stockVsPar < 20) stockStatus = StockStatus.CRITICAL_LOW;
    else if (stockVsPar < 50) stockStatus = StockStatus.LOW;
    else if (stockVsPar > 120) stockStatus = StockStatus.OVERSTOCKED;

    const newRecord: InventoryRecord = {
      ...entryForm,
      stockVsPar,
      stockStatus,
      estConsumption: 35, 
      daysUntilStockout: Math.floor(entryForm.totalShelf / 35),
      needsReorder: stockVsPar < 50,
      unitsNeeded: Math.max(0, entryForm.targetPar - entryForm.totalShelf)
    };

    const updatedRecords = [...data.records, newRecord];
    const updatedStats = calculateStats(updatedRecords);
    
    setData({
      records: updatedRecords,
      stats: updatedStats
    });
    setIsEntryOpen(false);
    setEntryForm(prev => ({ ...prev, credit: 0, totalShelf: 0 }));
  };

  const todayEntries = useMemo(() => {
    if (!data) return [];
    const today = new Date().toISOString().split('T')[0];
    const todayAlt = new Date().toLocaleDateString('en-US'); 
    const entries = data.records.filter(r => r.date === today || r.date === todayAlt);
    const uniqueLocs = Array.from(new Set(entries.map(e => e.location))).sort();
    return uniqueLocs;
  }, [data]);

  const chartData = useMemo(() => {
    if (!data) return [];
    const byDate: Record<string, { total: number, count: number }> = {};
    data.records.forEach(r => {
      if (!r.date) return;
      if (!byDate[r.date]) byDate[r.date] = { total: 0, count: 0 };
      byDate[r.date].total += r.stockVsPar;
      byDate[r.date].count += 1;
    });
    return Object.entries(byDate).sort().map(([date, val]) => ({
      date,
      avg: Math.round(val.total / val.count)
    }));
  }, [data]);

  const barChartData = useMemo(() => {
    if (!data) return [];
    // Important: we must map the counts in the specific order requested:
    // Red (Critical Low), Green (Low), Blue (Normal), Yellow (Overstocked)
    return [
      { name: StockStatus.CRITICAL_LOW, value: data.stats.statusCounts[StockStatus.CRITICAL_LOW] },
      { name: StockStatus.LOW, value: data.stats.statusCounts[StockStatus.LOW] },
      { name: StockStatus.NORMAL, value: data.stats.statusCounts[StockStatus.NORMAL] },
      { name: StockStatus.OVERSTOCKED, value: data.stats.statusCounts[StockStatus.OVERSTOCKED] },
    ];
  }, [data]);

  const statusSpecificRecords = useMemo(() => {
    if (!data || !statusDialogTarget) return [];
    // Return the latest record for each location that matches this status
    return Object.values(data.stats.locationGroups)
      .map(recs => recs[recs.length - 1])
      .filter(r => r.stockStatus === statusDialogTarget);
  }, [data, statusDialogTarget]);

  const filteredReportData = useMemo(() => {
    if (!data || !selectedLocation) return [];
    const locRecords = data.stats.locationGroups[selectedLocation] || [];
    switch (reportType) {
      case 'last10': return locRecords.slice(-10).reverse();
      case 'datePicker': return locRecords.filter(r => {
        const d = new Date(r.date);
        return d >= new Date(startDate) && d <= new Date(endDate);
      }).reverse();
      case 'critical': return locRecords.filter(r => r.stockStatus === StockStatus.CRITICAL_LOW).reverse();
      case 'allGood': return locRecords.filter(r => r.stockStatus === StockStatus.NORMAL || r.stockStatus === StockStatus.OVERSTOCKED).reverse();
      case 'countEntries': return locRecords.reverse();
      default: return locRecords.reverse();
    }
  }, [data, selectedLocation, reportType, startDate, endDate]);

  const countSummary = useMemo(() => {
    if (!data || !selectedLocation) return null;
    const locRecords = data.stats.locationGroups[selectedLocation] || [];
    const counts = { [StockStatus.CRITICAL_LOW]: 0, [StockStatus.LOW]: 0, [StockStatus.NORMAL]: 0, [StockStatus.OVERSTOCKED]: 0 };
    locRecords.forEach(r => { if (r.stockStatus) counts[r.stockStatus]++; });
    return counts;
  }, [data, selectedLocation]);

  if (!data) return <div className="p-10 font-bold text-center text-slate-400">Loading Inventory Hub...</div>;

  return (
    <div className="min-h-screen p-6 md:p-12 lg:p-16 max-w-[1600px] mx-auto space-y-12 text-slate-900">
      {/* Header */}
      <header className="flex flex-col justify-between md:flex-row md:items-center gap-6">
        <div>
          <h1 className="text-5xl font-black tracking-tighter text-slate-900">Inventory Pulse</h1>
          <p className="mt-2 text-lg font-medium text-slate-500">Logistics Synthesized Overview & Health Checks</p>
        </div>
        <div className="flex flex-wrap gap-2">
           <div className="hidden px-6 py-3 font-bold bg-white border border-slate-200 rounded-2xl shadow-sm text-slate-700 lg:flex items-center gap-2">
             <span>Start Here</span>
             <svg className="w-4 h-4 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14 5l7 7m0 0l-7 7m7-7H3" />
             </svg>
           </div>
           <button 
             onClick={() => setIsEntryOpen(true)}
             className="px-6 py-3 font-bold text-white transition-all shadow-lg bg-rose-600 rounded-2xl hover:bg-rose-700 active:scale-95"
           >
             Update Inventory
           </button>
           <button 
             onClick={() => setIsDeliveryLocsOpen(true)}
             className="px-6 py-3 font-bold text-white transition-all shadow-lg bg-emerald-500 rounded-2xl hover:bg-emerald-600 active:scale-95"
           >
             Delivery Locations
           </button>
           <button 
             onClick={() => setIsReportsOpen(true)}
             className="px-6 py-3 font-bold text-white transition-all shadow-lg bg-indigo-600 rounded-2xl hover:bg-indigo-700 active:scale-95"
           >
             Reports
           </button>
           <button 
             onClick={() => setIsStatusCheckOpen(true)}
             className="px-6 py-3 font-bold transition-all shadow-lg bg-amber-400 text-slate-900 rounded-2xl hover:bg-amber-500 active:scale-95"
           >
             Daily Check
           </button>
        </div>
      </header>

      {/* Hero Stats */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatusCard 
          title="Critical Alerts" 
          value={data.stats.criticalAlerts} 
          icon={<Icons.Alert />} 
          bgColor="bg-rose-500" 
          textColor="text-white"
          description="Immediate action required"
        />
        <StatusCard 
          title="Active Locations" 
          value={data.stats.totalLocations} 
          icon={<Icons.Check />} 
          bgColor="bg-emerald-500" 
          textColor="text-white"
          description="Monitoring active depots"
        />
        <StatusCard 
          title="Avg Stock Health" 
          value={`${data.stats.averageStockHealth}%`} 
          icon={<Icons.TrendUp />} 
          bgColor="bg-indigo-600" 
          textColor="text-white"
          description="Global PAR utilization"
        />
        <StatusCard 
          title="Units to Reorder" 
          value={data.stats.totalUnitsNeeded} 
          icon={<Icons.Box />} 
          bgColor="bg-amber-400" 
          textColor="text-slate-900"
          description="Estimated delivery load"
        />
      </section>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-[3rem] border border-slate-100 shadow-xl shadow-slate-200/50">
          <div className="flex items-center justify-between mb-10">
            <h2 className="text-2xl font-black tracking-tight text-slate-900">System-Wide Health Trend</h2>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-indigo-500"></div>
              <span className="text-sm font-bold tracking-widest text-slate-500 uppercase">Avg Stock %</span>
            </div>
          </div>
          <div className="w-full h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 600}} dy={10} />
                <YAxis hide={true} domain={[0, 150]} />
                <Tooltip contentStyle={{borderRadius: '1rem', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}} />
                <Line type="monotone" dataKey="avg" stroke="#4f46e5" strokeWidth={5} dot={{r: 4, fill: '#4f46e5', strokeWidth: 2, stroke: '#fff'}} activeDot={{r: 6}} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-900 p-8 rounded-[3rem] text-white flex flex-col justify-between shadow-2xl">
          <div>
            <h2 className="mb-6 text-2xl font-black tracking-tight text-indigo-300">Composition</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barChartData} layout="vertical">
                  <XAxis type="number" hide />
                  <YAxis dataKey="name" type="category" hide />
                  <Tooltip cursor={{fill: 'transparent'}} />
                  <Bar dataKey="value" radius={[0, 10, 10, 0]} barSize={24}>
                    {barChartData.map((entry, index) => {
                      const colors = ['#f43f5e', '#10b981', '#6366f1', '#fbbf24'];
                      return <Cell 
                        key={`cell-${index}`} 
                        fill={colors[index % colors.length]} 
                        className="cursor-pointer hover:opacity-80 transition-opacity"
                        onClick={() => setStatusDialogTarget(entry.name as StockStatus)}
                      />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="space-y-4">
            {barChartData.map((entry, index) => {
              const bgColors = ['bg-rose-500', 'bg-emerald-500', 'bg-indigo-500', 'bg-amber-400'];
              const borderColors = ['border-rose-400/30', 'border-emerald-400/30', 'border-indigo-400/30', 'border-amber-400/30'];
              return (
                <button 
                  key={entry.name} 
                  onClick={() => setStatusDialogTarget(entry.name as StockStatus)}
                  className={`w-full flex items-center justify-between p-4 bg-white/5 rounded-2xl border ${borderColors[index]} hover:bg-white/10 transition-all active:scale-[0.98]`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-3 h-3 rounded-full ${bgColors[index % bgColors.length]}`}></div>
                    <span className="text-sm font-bold tracking-wide uppercase text-slate-300">{entry.name}</span>
                  </div>
                  <span className="text-xl font-black text-white">{entry.value}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Status Specific Dialog */}
      {statusDialogTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={() => setStatusDialogTarget(null)}></div>
          <div className="bg-white w-full max-w-4xl max-h-[80vh] rounded-[3.5rem] shadow-2xl relative z-10 overflow-hidden flex flex-col">
            <div className={`p-8 text-white flex justify-between items-center ${
              statusDialogTarget === StockStatus.CRITICAL_LOW ? 'bg-rose-600' :
              statusDialogTarget === StockStatus.LOW ? 'bg-emerald-500' :
              statusDialogTarget === StockStatus.NORMAL ? 'bg-indigo-600' : 'bg-amber-400 text-slate-900'
            }`}>
              <div>
                <h2 className="text-3xl font-black tracking-tight">{statusDialogTarget} Locations</h2>
                <p className={`mt-1 font-medium ${statusDialogTarget === StockStatus.OVERSTOCKED ? 'text-slate-700' : 'opacity-80'}`}>
                  Overview of current depots in this health category
                </p>
              </div>
              <button onClick={() => setStatusDialogTarget(null)} className="p-2 transition-colors bg-white/20 hover:bg-white/30 rounded-xl">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="flex-1 p-8 overflow-auto">
              {statusSpecificRecords.length === 0 ? (
                <div className="py-20 text-center text-slate-400 font-bold text-xl italic">
                  No locations currently match this status.
                </div>
              ) : (
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-xs font-black tracking-widest uppercase border-b-2 border-slate-100 text-slate-400">
                      <th className="px-6 py-4">Location</th>
                      <th className="px-6 py-4">Driver</th>
                      <th className="px-6 py-4">Stock %</th>
                      <th className="px-6 py-4 text-right">Inventory</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {statusSpecificRecords.map((r, i) => (
                      <tr key={i} className="transition-colors hover:bg-slate-50">
                        <td className="px-6 py-5 font-bold text-slate-900">{r.location}</td>
                        <td className="px-6 py-5 font-medium text-slate-500">{r.driver}</td>
                        <td className="px-6 py-5">
                          <span className={`px-3 py-1 text-xs font-black rounded-full ${
                            statusDialogTarget === StockStatus.CRITICAL_LOW ? 'bg-rose-100 text-rose-600' :
                            statusDialogTarget === StockStatus.LOW ? 'bg-emerald-100 text-emerald-600' :
                            statusDialogTarget === StockStatus.NORMAL ? 'bg-indigo-100 text-indigo-600' : 'bg-amber-100 text-amber-600'
                          }`}>
                            {r.stockVsPar}%
                          </span>
                        </td>
                        <td className="px-6 py-5 text-right font-mono font-bold text-slate-600">
                          {r.totalShelf} / {r.targetPar}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div className="p-8 text-center border-t border-slate-50">
              <button 
                onClick={() => setStatusDialogTarget(null)}
                className="px-8 py-3 font-bold text-white transition-all bg-slate-900 rounded-2xl shadow-lg hover:bg-slate-800"
              >
                Close View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Location Health Matrix */}
      <section>
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-3xl font-black tracking-tight text-slate-900">Location Health Matrix</h2>
          <button className="font-bold text-indigo-600 hover:underline">View All Depots</button>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Object.values(data.stats.locationGroups).map((recs: InventoryRecord[]) => {
            const latest = recs[recs.length - 1];
            return <LocationSquare key={latest.location} record={latest} />;
          })}
        </div>
      </section>

      {/* Delivery Locations Modal */}
      {isDeliveryLocsOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={() => setIsDeliveryLocsOpen(false)}></div>
          <div className="bg-white w-full max-w-5xl h-[85vh] rounded-[3.5rem] shadow-2xl relative z-10 overflow-hidden flex flex-col">
            <div className="p-8 text-white bg-emerald-500 flex justify-between items-center">
              <div>
                <h2 className="text-3xl font-black tracking-tight">Delivery Network Logistics</h2>
                <p className="mt-1 font-medium opacity-80">Routing details from 475 Franklin St, Charlottesville, VA</p>
              </div>
              <button onClick={() => setIsDeliveryLocsOpen(false)} className="p-2 transition-colors bg-white/20 hover:bg-white/30 rounded-xl">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="flex-1 p-8 overflow-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-xs font-black tracking-widest uppercase border-b-2 border-slate-100 text-slate-400">
                    <th className="px-6 py-4">City</th>
                    <th className="px-6 py-4">Full Address</th>
                    <th className="px-6 py-4">Distance (mi)</th>
                    <th className="px-6 py-4">Est. Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {DELIVERY_LOCATIONS.map((loc, i) => (
                    <tr key={i} className="transition-colors hover:bg-slate-50 group">
                      <td className="px-6 py-5 font-bold text-slate-900">{loc.city}</td>
                      <td className="px-6 py-5 text-sm font-medium text-slate-500">{loc.address}</td>
                      <td className="px-6 py-5">
                        <span className="px-3 py-1 text-xs font-black rounded-full bg-emerald-50 text-emerald-600">
                          {loc.miles}
                        </span>
                      </td>
                      <td className="px-6 py-5">
                        <span className="font-bold font-mono text-slate-600">{loc.time}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-8 text-center border-t border-slate-50">
              <button 
                onClick={() => setIsDeliveryLocsOpen(false)}
                className="px-8 py-3 font-bold text-white transition-all bg-slate-900 rounded-2xl shadow-lg hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Daily Check Modal */}
      {isStatusCheckOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={() => setIsStatusCheckOpen(false)}></div>
          <div className="bg-white w-full max-w-lg rounded-[3rem] shadow-2xl relative z-10 overflow-hidden">
            <div className="p-8 bg-amber-400 text-slate-900 flex justify-between items-start">
              <div>
                <h2 className="text-2xl font-black tracking-tight">Daily Progress Check</h2>
                <p className="text-sm font-medium opacity-80">Validating today's reported deliveries</p>
              </div>
              <button onClick={() => setIsStatusCheckOpen(false)} className="p-2 transition-colors bg-slate-900/10 hover:bg-slate-900/20 rounded-xl">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <div className="p-10 text-center">
              {todayEntries.length === 0 ? (
                <div className="space-y-6">
                  <div className="flex items-center justify-center w-20 h-20 mx-auto bg-slate-100 rounded-full">
                    <svg className="w-10 h-10 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <p className="text-xl font-bold leading-relaxed text-slate-600">
                    No inventory entries have been made so far today.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  <h3 className="text-sm font-black tracking-widest text-slate-400 uppercase">Completed Deliveries</h3>
                  <div className="grid grid-cols-1 gap-3">
                    {todayEntries.map((loc) => (
                      <div key={loc} className="flex items-center gap-4 p-4 border bg-emerald-50 border-emerald-100 rounded-2xl">
                        <div className="flex items-center justify-center w-8 h-8 text-white bg-emerald-500 rounded-full">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                        <span className="text-lg font-bold text-emerald-800">{loc}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-6 text-xs font-medium text-slate-400">All locations listed above have successfully reported for {new Date().toLocaleDateString()}.</p>
                </div>
              )}
              
              <button 
                onClick={() => setIsStatusCheckOpen(false)}
                className="w-full py-4 mt-10 font-bold text-white transition-all bg-slate-900 rounded-2xl shadow-lg hover:bg-slate-800"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Update Inventory Modal */}
      {isEntryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={() => setIsEntryOpen(false)}></div>
          <div className="bg-white w-full max-w-2xl rounded-[3rem] shadow-2xl relative z-10 overflow-hidden">
            <div className="p-10 text-white bg-rose-600 flex justify-between items-start">
              <div>
                <h2 className="text-3xl font-black tracking-tight">Update Inventory</h2>
                <p className="mt-1 font-medium opacity-80">Record daily reporting from drivers</p>
              </div>
              <button onClick={() => setIsEntryOpen(false)} className="p-2 transition-colors bg-white/20 hover:bg-white/30 rounded-xl">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <form onSubmit={handleAddEntry} className="grid grid-cols-2 p-10 gap-6">
              <div className="col-span-2 sm:col-span-1">
                <label className="block mb-2 text-xs font-black tracking-widest text-slate-400 uppercase">Location</label>
                <select 
                  required
                  value={entryForm.location}
                  onChange={(e) => setEntryForm({...entryForm, location: e.target.value})}
                  className="w-full p-4 font-bold transition-all border outline-none rounded-2xl bg-slate-50 border-slate-200 text-slate-700 focus:ring-2 focus:ring-rose-500"
                >
                  {Object.keys(data.stats.locationGroups).map(loc => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              </div>
              
              <div className="col-span-2 sm:col-span-1">
                <label className="block mb-2 text-xs font-black tracking-widest text-slate-400 uppercase">Driver Name</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Dylan"
                  value={entryForm.driver}
                  onChange={(e) => setEntryForm({...entryForm, driver: e.target.value})}
                  className="w-full p-4 font-bold transition-all border outline-none rounded-2xl bg-slate-50 border-slate-200 text-slate-700 focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block mb-2 text-xs font-black tracking-widest text-slate-400 uppercase">Total Shelf (Current)</label>
                <input 
                  type="number" 
                  required
                  min="0"
                  value={entryForm.totalShelf}
                  onChange={(e) => setEntryForm({...entryForm, totalShelf: parseInt(e.target.value) || 0})}
                  className="w-full p-4 font-bold transition-all border outline-none rounded-2xl bg-slate-50 border-slate-200 text-slate-700 focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block mb-2 text-xs font-black tracking-widest text-slate-400 uppercase">Target (PAR)</label>
                <input 
                  type="number" 
                  required
                  min="1"
                  value={entryForm.targetPar}
                  onChange={(e) => setEntryForm({...entryForm, targetPar: parseInt(e.target.value) || 0})}
                  className="w-full p-4 font-bold transition-all border outline-none rounded-2xl bg-slate-50 border-slate-200 text-slate-700 focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block mb-2 text-xs font-black tracking-widest text-slate-400 uppercase">Reporting Date</label>
                <input 
                  type="date" 
                  required
                  value={entryForm.date}
                  onChange={(e) => setEntryForm({...entryForm, date: e.target.value})}
                  className="w-full p-4 font-bold transition-all border outline-none rounded-2xl bg-slate-50 border-slate-200 text-slate-700 focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="col-span-2 sm:col-span-1">
                <label className="block mb-2 text-xs font-black tracking-widest text-slate-400 uppercase">Credit Adjustment</label>
                <input 
                  type="number" 
                  value={entryForm.credit}
                  onChange={(e) => setEntryForm({...entryForm, credit: parseInt(e.target.value) || 0})}
                  className="w-full p-4 font-bold transition-all border outline-none rounded-2xl bg-slate-50 border-slate-200 text-slate-700 focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="col-span-2 pt-4">
                <button 
                  type="submit"
                  className="w-full py-5 text-xl font-black text-white transition-all shadow-xl bg-rose-600 rounded-2xl hover:bg-rose-700 active:scale-95"
                >
                  Commit New Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reports Modal */}
      {isReportsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-xl" onClick={() => setIsReportsOpen(false)}></div>
          <div className="bg-white w-full max-w-5xl h-[85vh] rounded-[3.5rem] shadow-2xl relative z-10 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-8 border-b border-slate-100">
              <div>
                <h2 className="text-3xl font-black tracking-tight text-slate-900">Location Intelligence Reports</h2>
                <p className="font-medium text-slate-500">Deep data synthesis per territory</p>
              </div>
              <button onClick={() => setIsReportsOpen(false)} className="p-3 transition-colors bg-slate-100 hover:bg-slate-200 rounded-2xl text-slate-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex flex-1 overflow-hidden">
              <div className="p-8 border-r w-80 border-slate-100 space-y-8 bg-slate-50/50">
                <div>
                  <label className="block mb-3 text-xs font-black tracking-widest text-slate-400 uppercase">Target Location</label>
                  <select 
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className="w-full p-4 font-bold border outline-none bg-white rounded-2xl border-slate-200 text-slate-700 shadow-sm"
                  >
                    {Object.keys(data.stats.locationGroups).map(loc => (
                      <option key={loc} value={loc}>{loc}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block mb-3 text-xs font-black tracking-widest text-slate-400 uppercase">Report Category</label>
                  <div className="space-y-2">
                    {[
                      { id: 'last10', label: 'Last 10 Report' },
                      { id: 'datePicker', label: 'Date Picker Report' },
                      { id: 'countEntries', label: 'Entry Statistics' },
                      { id: 'critical', label: 'Critical Report' },
                      { id: 'allGood', label: 'All Good Report' },
                    ].map((btn) => (
                      <button
                        key={btn.id}
                        onClick={() => setReportType(btn.id as ReportType)}
                        className={`w-full text-left p-4 rounded-2xl font-bold transition-all ${
                          reportType === btn.id 
                            ? 'bg-indigo-600 text-white shadow-lg' 
                            : 'bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {reportType === 'datePicker' && (
                  <div className="space-y-4">
                    <label className="block text-xs font-black tracking-widest text-slate-400 uppercase">Time Range</label>
                    <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full p-3 text-sm font-bold border rounded-xl border-slate-200" />
                    <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full p-3 text-sm font-bold border rounded-xl border-slate-200" />
                  </div>
                )}
              </div>

              <div className="flex-1 p-8 overflow-y-auto">
                {reportType === 'countEntries' ? (
                  <div className="grid grid-cols-2 gap-6">
                    <div className="p-8 border bg-rose-50 rounded-[2.5rem] border-rose-100">
                      <h4 className="mb-2 text-xs font-black tracking-widest text-rose-600 uppercase">Critical Events</h4>
                      <p className="text-6xl font-black text-rose-700">{countSummary?.[StockStatus.CRITICAL_LOW]}</p>
                    </div>
                    <div className="p-8 border bg-amber-50 rounded-[2.5rem] border-amber-100">
                      <h4 className="mb-2 text-xs font-black tracking-widest text-amber-600 uppercase">Low Stock Alerts</h4>
                      <p className="text-6xl font-black text-amber-700">{countSummary?.[StockStatus.LOW]}</p>
                    </div>
                    <div className="p-8 border bg-emerald-50 rounded-[2.5rem] border-emerald-100">
                      <h4 className="mb-2 text-xs font-black tracking-widest text-emerald-600 uppercase">Normal Status</h4>
                      <p className="text-6xl font-black text-emerald-700">{countSummary?.[StockStatus.NORMAL]}</p>
                    </div>
                    <div className="p-8 border bg-indigo-50 rounded-[2.5rem] border-indigo-100">
                      <h4 className="mb-2 text-xs font-black tracking-widest text-indigo-600 uppercase">Overstocked</h4>
                      <p className="text-6xl font-black text-indigo-700">{countSummary?.[StockStatus.OVERSTOCKED]}</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-xl font-bold text-slate-800">Showing {filteredReportData.length} entries</h3>
                      <button className="text-sm font-bold text-indigo-600 hover:underline">Export to PDF</button>
                    </div>
                    <div className="overflow-hidden border bg-slate-50 rounded-3xl border-slate-100">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-slate-100">
                          <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            <th className="px-6 py-4">Date</th>
                            <th className="px-6 py-4">Stock %</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4">Consumption</th>
                            <th className="px-6 py-4">Days Out</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredReportData.map((r, i) => (
                            <tr key={i} className="transition-colors hover:bg-white">
                              <td className="px-6 py-4 font-bold text-slate-900">{r.date || 'N/A'}</td>
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-2">
                                  <div className="w-12 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                    <div className={`h-full ${r.stockVsPar < 30 ? 'bg-rose-500' : 'bg-indigo-500'}`} style={{width: `${Math.min(r.stockVsPar, 100)}%`}}></div>
                                  </div>
                                  <span className="font-mono text-[10px] font-bold">{r.stockVsPar}%</span>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                  r.stockStatus === StockStatus.CRITICAL_LOW ? 'bg-rose-100 text-rose-600' : 
                                  r.stockStatus === StockStatus.LOW ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'
                                }`}>
                                  {r.stockStatus}
                                </span>
                              </td>
                              <td className="px-6 py-4 font-medium text-slate-500">{r.estConsumption} u/d</td>
                              <td className="px-6 py-4 font-black">
                                {r.daysUntilStockout} days
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Critical Reorder Queue Table */}
      <section className="bg-white rounded-[3rem] border border-slate-100 shadow-xl overflow-hidden">
        <div className="p-8 border-b border-slate-50">
          <h3 className="text-2xl font-black tracking-tight text-slate-900">Critical Reorder Queue</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="text-xs font-black tracking-widest uppercase bg-slate-50 text-slate-400">
                <th className="px-8 py-4">Location</th>
                <th className="px-8 py-4">Status</th>
                <th className="px-8 py-4">Shelf Level</th>
                <th className="px-8 py-4">Next Delivery</th>
                <th className="px-8 py-4">Units Needed</th>
                <th className="px-8 py-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.records.filter(r => r.needsReorder).slice(-8).reverse().map((r, i) => (
                <tr key={`${r.location}-${i}`} className="transition-colors hover:bg-slate-50/50">
                  <td className="px-8 py-5 font-bold text-slate-900">{r.location}</td>
                  <td className="px-8 py-5">
                    <span className="px-3 py-1 text-xs font-bold rounded-full bg-rose-100 text-rose-600">
                      {r.stockStatus}
                    </span>
                  </td>
                  <td className="px-8 py-5 font-bold font-mono text-slate-600">{r.totalShelf} / {r.targetPar}</td>
                  <td className="px-8 py-5 font-medium text-slate-500">Pending</td>
                  <td className="px-8 py-5 font-black text-indigo-600">{r.unitsNeeded} units</td>
                  <td className="px-8 py-5 text-right">
                    <button className="px-4 py-2 text-sm font-bold text-white transition-all shadow-md bg-slate-900 rounded-xl hover:shadow-indigo-500/20">
                      Dispatch
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      
      <footer className="py-12 font-medium text-center text-black border-t border-slate-100">
        Tyke's Costco Inventory Pulse 2026 - Vibinginva.com
      </footer>
    </div>
  );
}
