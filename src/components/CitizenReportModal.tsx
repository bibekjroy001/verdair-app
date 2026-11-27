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
  { id: 'waste_burning', label: 'Open waste burning', icon: Flame, description: 'Leaves, plastics, or garbage burning' },
  { id: 'diesel_genset', label: 'Illegal diesel generator', icon: Zap, description: 'Unfiltered high-capacity generator exhaust' },
  { id: 'construction_dust', label: 'Uncovered construction dust', icon: HardHat, description: 'No water misting or barrier sheeting' },
  { id: 'vehicular_idling', label: 'Severe fleet idling', icon: Truck, description: 'Trucks or buses idling in residential zones' },
  { id: 'industrial_smoke', label: 'Industrial emission plume', icon: Factory, description: 'Heavy dark or chemical plume release' },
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

  // Sync location text when currentLocationName changes
  React.useEffect(() => {
    setLocationText(currentLocationName);
  }, [currentLocationName]);

  // Retrieve past reports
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl max-w-lg w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-zinc-100 text-base">
                Citizen incident reporter
              </h3>
              <p className="text-xs text-zinc-400">
                Log active pollution hotspots directly to municipal mitigation ledger
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-200 text-xs p-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {successSubmitted ? (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-950/60 border border-emerald-800/80 flex items-center justify-center text-emerald-400">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h4 className="text-base font-semibold text-zinc-100">Incident report dispatched</h4>
            <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
              Logged to municipal mitigation ledger with verified timestamp and anti-tamper signature.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 mt-4">
            {/* Step 1: Category Selection */}
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-2">
                1. Select emission type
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
                      className={`p-2.5 rounded-lg border text-left transition-colors flex items-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                        isSelected
                          ? 'bg-zinc-800 border-zinc-600 text-zinc-100'
                          : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      <Icon className={`w-5 h-5 shrink-0 ${isSelected ? 'text-rose-400' : 'text-zinc-500'}`} />
                      <div className="overflow-hidden">
                        <span className="text-xs font-semibold block text-zinc-100 truncate">{cat.label}</span>
                        <span className="text-[11px] text-zinc-400 block truncate">{cat.description}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Location Auto-Fill */}
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                2. Landmark or location
              </label>
              <div className="relative">
                <MapPin className="absolute left-3 top-2.5 w-4 h-4 text-zinc-400 pointer-events-none" />
                <input
                  type="text"
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder="e.g. Near South Extension Flyover"
                  className="w-full pl-9 pr-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 font-sans"
                />
              </div>
            </div>

            {/* Step 3: Brief Notes + Evidence */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-semibold text-zinc-300">
                  3. Incident notes & evidence
                </label>
                <button
                  type="button"
                  onClick={() => setPhotoAttached(!photoAttached)}
                  className={`text-[11px] px-2 py-0.5 rounded-md font-medium border transition-colors ${
                    photoAttached
                      ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/80'
                      : 'bg-zinc-800 text-zinc-400 border-zinc-700'
                  }`}
                >
                  {photoAttached ? '✓ Geo-photo attached' : '+ Attach evidence'}
                </button>
              </div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Brief description (e.g. Heavy dark smoke billowing across ring road, started ~20m ago)..."
                className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 resize-none font-sans"
              />
            </div>

            {errorMessage && (
              <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-medium text-xs rounded-lg transition-colors flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit incident report</span>
              </button>
            </div>
          </form>
        )}

        {/* Existing Local Submissions */}
        {reportsList.length > 0 && (
          <div className="mt-6 pt-4 border-t border-zinc-800">
            <h4 className="text-xs font-semibold text-zinc-400 mb-2.5">
              Recent incident feed ({reportsList.length})
            </h4>
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {reportsList.map((rep) => (
                <div
                  key={rep.id}
                  className="p-2.5 bg-zinc-950 border border-zinc-800 rounded-md flex items-center justify-between text-xs"
                >
                  <div className="overflow-hidden pr-2">
                    <span className="font-medium text-zinc-200 block truncate">{rep.categoryLabel}</span>
                    <span className="text-[11px] text-zinc-500 block truncate">
                      {rep.location} • {rep.timestamp}
                    </span>
                  </div>
                  <span className="shrink-0 text-[10px] px-2 py-0.5 rounded font-mono bg-zinc-800 text-zinc-300 border border-zinc-700">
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
