import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  Factory,
  Flame,
  HardHat,
  MapPin,
  Send,
  ShieldAlert,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { validateIncidentReport } from '../utils/security';

interface CitizenReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLocationName: string;
}

export interface IncidentReport {
  id: string;
  category: string;
  categoryLabel: string;
  location: string;
  notes: string;
  timestamp: string;
  status: 'SUBMITTED' | 'WARD_ESCALATED' | 'VERIFIED';
}

const CATEGORIES = [
  { id: 'waste_burning', label: 'Waste Burning', icon: Flame, description: 'Leaves, plastics, garbage' },
  { id: 'diesel_genset', label: 'Diesel Generator', icon: Zap, description: 'High-capacity generator exhaust' },
  { id: 'construction_dust', label: 'Construction Dust', icon: HardHat, description: 'Uncovered barrier dust' },
  { id: 'vehicular_idling', label: 'Fleet Idling', icon: Truck, description: 'Buses or trucks idling in neighborhood' },
  { id: 'industrial_smoke', label: 'Industrial Plume', icon: Factory, description: 'Dense dark or chemical plume' },
];

export const CitizenReportModal: React.FC<CitizenReportModalProps> = ({
  isOpen,
  onClose,
  currentLocationName,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('waste_burning');
  const [locationText, setLocationText] = useState<string>(currentLocationName);
  const [notes, setNotes] = useState<string>('');
  const [photoAttached, setPhotoAttached] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successSubmitted, setSuccessSubmitted] = useState<boolean>(false);

  React.useEffect(() => {
    setLocationText(currentLocationName);
  }, [currentLocationName]);

  const getStoredReports = (): IncidentReport[] => {
    try {
      const raw = localStorage.getItem('aeroguard_incident_reports');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };

  const [reportsList, setReportsList] = useState<IncidentReport[]>(getStoredReports());

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    const validation = validateIncidentReport({
      category: selectedCategory,
      notes,
      location: locationText,
    });

    if (!validation.valid) {
      setErrorMessage(validation.error || 'Invalid report payload.');
      return;
    }

    const catObj = CATEGORIES.find((c) => c.id === selectedCategory);
    const newReport: IncidentReport = {
      id: `rep_${Date.now()}`,
      category: selectedCategory,
      categoryLabel: catObj ? catObj.label : 'Emission incident',
      location: locationText.trim() || currentLocationName,
      notes: validation.cleanNotes || 'Observed active emission source.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      status: 'WARD_ESCALATED',
    };

    const updated = [newReport, ...reportsList];
    setReportsList(updated);
    try {
      localStorage.setItem('aeroguard_incident_reports', JSON.stringify(updated.slice(0, 15)));
    } catch {
      // ignore
    }

    setSuccessSubmitted(true);
    setTimeout(() => {
      setSuccessSubmitted(false);
      setNotes('');
      onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-md">
      <div className="backdrop-blur-2xl bg-white/95 dark:bg-zinc-900/95 border border-black/[0.08] dark:border-white/[0.1] rounded-3xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white text-base">
                Citizen Incident Reporter
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Log active smog hotspots to municipal mitigation ledger
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 p-1 rounded-full"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {successSubmitted ? (
          <div className="py-10 flex flex-col items-center justify-center text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h4 className="text-base font-semibold text-slate-900 dark:text-white">Incident Dispatched</h4>
            <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-xs leading-relaxed">
              Logged to municipal mitigation ledger with verified timestamp.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 mt-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-2">
                1. Select Emission Type
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const isSelected = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`p-2.5 rounded-2xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                        isSelected
                          ? 'bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-100 shadow-2xs'
                          : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/[0.04] dark:border-white/[0.05] text-slate-700 dark:text-zinc-300'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isSelected ? 'text-rose-500' : 'text-slate-400'}`} />
                      <div className="overflow-hidden">
                        <span className="text-xs font-semibold block truncate">{cat.label}</span>
                        <span className="text-[11px] text-slate-500 dark:text-zinc-400 block truncate">{cat.description}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1">
                2. Landmark or Location
              </label>
              <div className="relative">
                <MapPin className="absolute left-3 top-2.5 w-4 h-4 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder="e.g. Near South Extension Flyover"
                  className="w-full pl-9 pr-3 py-2 bg-black/[0.04] dark:bg-white/[0.06] border border-transparent rounded-xl text-xs text-slate-900 dark:text-zinc-100 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  3. Incident Details
                </label>
                <button
                  type="button"
                  onClick={() => setPhotoAttached(!photoAttached)}
                  className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium transition-colors ${
                    photoAttached
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'bg-black/[0.04] text-slate-500 dark:bg-white/[0.06] dark:text-zinc-400'
                  }`}
                >
                  {photoAttached ? '✓ Photo attached' : '+ Attach evidence'}
                </button>
              </div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Brief description of active emission..."
                className="w-full px-3 py-2 bg-black/[0.04] dark:bg-white/[0.06] border border-transparent rounded-xl text-xs text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-none resize-none"
              />
            </div>

            {errorMessage && (
              <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 text-xs text-slate-500 hover:text-slate-700 dark:text-zinc-400 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-medium text-xs rounded-full transition-colors flex items-center gap-1.5 shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit Report</span>
              </button>
            </div>
          </form>
        )}

        {reportsList.length > 0 && (
          <div className="mt-5 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
            <h4 className="text-xs font-semibold text-slate-400 dark:text-zinc-500 mb-2">
              Recent Feed ({reportsList.length})
            </h4>
            <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
              {reportsList.map((rep) => (
                <div
                  key={rep.id}
                  className="p-2 bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.04] dark:border-white/[0.05] rounded-xl flex items-center justify-between text-xs"
                >
                  <div className="truncate pr-2">
                    <span className="font-medium text-slate-800 dark:text-zinc-200 block truncate">{rep.categoryLabel}</span>
                    <span className="text-[11px] text-slate-400 block truncate">
                      {rep.location} · {rep.timestamp}
                    </span>
                  </div>
                  <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full font-mono bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-zinc-300">
                    {rep.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
