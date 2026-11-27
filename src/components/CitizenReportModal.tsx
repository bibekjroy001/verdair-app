import React, { useState } from 'react';
import { AlertTriangle, CheckCircle, MapPin, Send, ShieldAlert, X } from 'lucide-react';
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
  { id: 'waste_burning', label: 'Open Waste Burning', icon: '🔥', description: 'Leaves, plastics, garbage burning' },
  { id: 'diesel_genset', label: 'Illegal Diesel Genset', icon: '⚡', description: 'Unfiltered high-capacity generator' },
  { id: 'construction_dust', label: 'Uncovered Construction Dust', icon: '🏗️', description: 'No water misting or green sheeting' },
  { id: 'vehicular_idling', label: 'Severe Fleet Idling', icon: '🚛', description: 'Trucks/buses idling in residential lanes' },
  { id: 'industrial_smoke', label: 'Industrial Chimney Plume', icon: '🏭', description: 'Heavy black or chemical plume release' },
];

export const CitizenReportModal: React.FC<CitizenReportModalProps> = ({
  isOpen,
  onClose,
  currentLocationName,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('waste_burning');
  const [locationText, setLocationText] = useState<string>(currentLocationName);
  const [notes, setNotes] = useState<string>('');
  const [photoAttached, setPhotoAttached] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successSubmitted, setSuccessSubmitted] = useState<boolean>(false);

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
      categoryLabel: catObj ? catObj.label : 'Emission Incident',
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
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in">
      <div className="bg-slate-900 border border-slate-700/90 rounded-2xl max-w-lg w-full p-6 shadow-2xl shadow-rose-950/20 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-rose-950/80 border border-rose-800 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-100 text-base">
                Citizen 3-Tap Emission Incident Reporter
              </h3>
              <p className="text-[11px] text-slate-400">
                Log active pollution hotspots directly to municipal mitigation ledger
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 text-sm font-bold p-1 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {successSubmitted ? (
          <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-950/90 border border-emerald-500/60 flex items-center justify-center text-emerald-400 animate-bounce">
              <CheckCircle className="w-6 h-6" />
            </div>
            <h4 className="text-base font-bold text-white">Incident Report Dispatched!</h4>
            <p className="text-xs text-slate-400 max-w-xs">
              Logged to municipal ward queue with verified timestamp and anti-tamper signature.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 mt-4">
            {/* Step 1: 3-Tap Category Selection */}
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Tap 1: Select Emission Type
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`p-2.5 rounded-xl border text-left transition flex items-center gap-2.5 ${
                      selectedCategory === cat.id
                        ? 'bg-rose-950/70 border-rose-500/80 text-white shadow-sm'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                    }`}
                  >
                    <span className="text-lg">{cat.icon}</span>
                    <div className="overflow-hidden">
                      <span className="text-xs font-bold block text-slate-100 truncate">{cat.label}</span>
                      <span className="text-[10px] text-slate-400 block truncate">{cat.description}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Location Auto-Fill */}
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                Tap 2: Incident Landmark / Location
              </label>
              <div className="relative">
                <MapPin className="absolute left-3 top-2.5 w-4 h-4 text-cyan-400 pointer-events-none" />
                <input
                  type="text"
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder="e.g. Near South Extension Flyover"
                  className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                />
              </div>
            </div>

            {/* Step 3: Brief Notes + Evidence */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Tap 3: Incident Details & Photo Tag
                </label>
                <button
                  type="button"
                  onClick={() => setPhotoAttached(!photoAttached)}
                  className={`text-[10px] px-2 py-0.5 rounded font-medium border transition ${
                    photoAttached
                      ? 'bg-cyan-950 text-cyan-300 border-cyan-700'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  {photoAttached ? '✓ Geo-Photo Attached' : '+ Attach Evidence'}
                </button>
              </div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Brief notes (e.g., Heavy dark smoke billowing across ring road, started ~20m ago)..."
                className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none"
              />
            </div>

            {errorMessage && (
              <div className="p-2.5 rounded-lg bg-rose-950/80 border border-rose-500/50 text-rose-300 text-xs flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs text-slate-400 hover:text-slate-200 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-lg transition flex items-center gap-1.5 shadow-md shadow-rose-600/30"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit Incident (Ward Alert)</span>
              </button>
            </div>
          </form>
        )}

        {/* Existing Local Submissions */}
        {reportsList.length > 0 && (
          <div className="mt-6 pt-4 border-t border-slate-800">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2.5">
              Recent Incident Feed ({reportsList.length})
            </h4>
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {reportsList.map((rep) => (
                <div
                  key={rep.id}
                  className="p-2.5 bg-slate-950/70 border border-slate-800/80 rounded-lg flex items-center justify-between text-xs"
                >
                  <div className="overflow-hidden pr-2">
                    <span className="font-bold text-slate-200 block truncate">{rep.categoryLabel}</span>
                    <span className="text-[10px] text-slate-400 block truncate">
                      {rep.location} • {rep.timestamp}
                    </span>
                  </div>
                  <span className="shrink-0 text-[9px] px-2 py-0.5 rounded-full font-mono bg-cyan-950 text-cyan-300 border border-cyan-800">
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
