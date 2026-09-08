import React, { useState } from 'react';
import {
  MapPin,
  Calendar,
  Clock,
  Users,
  Video,
  Sun,
  Moon,
  Plane,
  Car,
  Trees,
  Truck,
  Flame,
  Zap,
  Sparkles,
  Search,
} from 'lucide-react';
import { ProductionInput, ShootType } from '../types.js';

interface AnalysisFormProps {
  onSubmit: (input: ProductionInput) => void;
  isAnalyzing: boolean;
  initialValues?: ProductionInput;
}

const SHOOT_TYPES: ShootType[] = [
  'Film',
  'Commercial',
  'Music Video',
  'Documentary',
  'Short Film',
  'Still Photography',
];

const PRESET_LOCATIONS = [
  {
    name: 'Central Park (Bethesda Terrace), New York, NY',
    desc: 'NYC Parks + Mayor’s Office of Media & Entertainment',
  },
  {
    name: 'Santa Monica Pier, California',
    desc: 'City of Santa Monica & Coastal Commission',
  },
  {
    name: 'Millennium Park, Chicago, IL',
    desc: 'Chicago Film Office + Dept of Cultural Affairs',
  },
  {
    name: 'Red Rock Amphitheatre, Morrison, CO',
    desc: 'County open space + historic park review',
  },
];

export const AnalysisForm: React.FC<AnalysisFormProps> = ({
  onSubmit,
  isAnalyzing,
  initialValues,
}) => {
  const defaultDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return d.toISOString().split('T')[0];
  };

  const [location, setLocation] = useState(initialValues?.location || '');
  const [shootDate, setShootDate] = useState(initialValues?.shootDate || defaultDate());
  const [shootDurationDays, setShootDurationDays] = useState(initialValues?.shootDurationDays || 2);
  const [crewSize, setCrewSize] = useState(initialValues?.crewSize || 35);
  const [shootType, setShootType] = useState<ShootType>(initialValues?.shootType || 'Commercial');

  const [requirements, setRequirements] = useState(
    initialValues?.requirements || {
      dayShoot: true,
      nightShoot: true,
      drone: true,
      roadUsage: true,
      publicSpace: true,
      largeEquipment: true,
      specialEffects: false,
      stunts: false,
      notes: '',
    }
  );

  const toggleReq = (key: keyof typeof requirements) => {
    if (typeof requirements[key] === 'boolean') {
      setRequirements((prev) => ({
        ...prev,
        [key]: !prev[key],
      }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!location.trim()) return;

    onSubmit({
      location: location.trim(),
      shootDate,
      shootDurationDays: Number(shootDurationDays) || 1,
      crewSize: Number(crewSize) || 10,
      shootType,
      requirements,
    });
  };

  return (
    <div id="location-analysis-form" className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
        {/* Form Title & Slate Header */}
        <div className="mb-6 flex flex-col justify-between gap-2 border-b border-zinc-800 pb-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-mono text-xl font-bold tracking-wide text-zinc-100 sm:text-2xl">
              Production Specifications
            </h2>
            <p className="text-xs text-zinc-400 sm:text-sm">
              Enter target filming coordinates and technical requirements to trigger live web research.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1 font-mono text-xs text-amber-400">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            CAMERA CALL SHEET SPEC
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Location Input with Presets */}
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="input-location" className="block text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300">
                Filming Location / Landmark *
              </label>
              <span className="text-[11px] text-zinc-500">Real landmarks or city parks</span>
            </div>
            <div className="relative mt-2">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-zinc-500">
                <MapPin className="h-4 w-4 text-amber-400" />
              </div>
              <input
                id="input-location"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Central Park, New York, NY or Santa Monica Pier, CA or Millennium Park, Chicago"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 py-3 pr-4 pl-10 text-sm font-medium text-white placeholder-zinc-500 shadow-inner focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none"
              />
            </div>

            {/* Quick Presets */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-zinc-500 text-[11px]">Quick Presets:</span>
              {PRESET_LOCATIONS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => setLocation(preset.name)}
                  className="rounded-md border border-zinc-800 bg-zinc-950/60 px-2 py-0.5 text-[11px] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                >
                  {preset.name.split(',')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* Primary Parameters Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Shoot Date */}
            <div>
              <label htmlFor="input-shoot-date" className="block text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300">
                Shoot Date *
              </label>
              <div className="relative mt-2">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-zinc-500">
                  <Calendar className="h-4 w-4 text-amber-400" />
                </div>
                <input
                  id="input-shoot-date"
                  type="date"
                  required
                  value={shootDate}
                  onChange={(e) => setShootDate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 py-2.5 pr-3 pl-10 text-sm text-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Shoot Duration */}
            <div>
              <label htmlFor="input-shoot-duration" className="block text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300">
                Shoot Duration
              </label>
              <div className="relative mt-2">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-zinc-500">
                  <Clock className="h-4 w-4 text-amber-400" />
                </div>
                <input
                  id="input-shoot-duration"
                  type="number"
                  min="1"
                  max="90"
                  value={shootDurationDays}
                  onChange={(e) => setShootDurationDays(Number(e.target.value))}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 py-2.5 pr-3 pl-10 text-sm text-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                />
                <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-xs text-zinc-500">
                  days
                </span>
              </div>
            </div>

            {/* Crew Size */}
            <div>
              <label htmlFor="input-crew-size" className="block text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300">
                Cast & Crew Size
              </label>
              <div className="relative mt-2">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-zinc-500">
                  <Users className="h-4 w-4 text-amber-400" />
                </div>
                <input
                  id="input-crew-size"
                  type="number"
                  min="1"
                  max="500"
                  value={crewSize}
                  onChange={(e) => setCrewSize(Number(e.target.value))}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 py-2.5 pr-3 pl-10 text-sm text-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                />
                <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-xs text-zinc-500">
                  people
                </span>
              </div>
            </div>

            {/* Shoot Type */}
            <div>
              <label htmlFor="select-shoot-type" className="block text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300">
                Shoot Type
              </label>
              <div className="relative mt-2">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-zinc-500">
                  <Video className="h-4 w-4 text-amber-400" />
                </div>
                <select
                  id="select-shoot-type"
                  value={shootType}
                  onChange={(e) => setShootType(e.target.value as ShootType)}
                  className="w-full appearance-none rounded-xl border border-zinc-700 bg-zinc-950/80 py-2.5 pr-8 pl-10 text-sm text-white focus:border-amber-500 focus:ring-1 focus:ring-amber-500 focus:outline-none"
                >
                  {SHOOT_TYPES.map((t) => (
                    <option key={t} value={t} className="bg-zinc-900 text-white">
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Production Requirements & Logistics Toggles */}
          <div>
            <label className="block text-xs font-mono font-semibold uppercase tracking-wider text-zinc-300 mb-3">
              Production Requirements & Logistics
            </label>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {/* Day Shoot */}
              <button
                type="button"
                id="req-day"
                onClick={() => toggleReq('dayShoot')}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                  requirements.dayShoot
                    ? 'border-amber-500/60 bg-amber-500/10 text-amber-300'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <Sun className={`h-4 w-4 shrink-0 ${requirements.dayShoot ? 'text-amber-400' : 'text-zinc-500'}`} />
                <div>
                  <div className="text-xs font-semibold">Day Shoot</div>
                  <div className="text-[10px] text-zinc-500">Standard daylight</div>
                </div>
              </button>

              {/* Night Shoot */}
              <button
                type="button"
                id="req-night"
                onClick={() => toggleReq('nightShoot')}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                  requirements.nightShoot
                    ? 'border-indigo-500/60 bg-indigo-500/10 text-indigo-300'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <Moon className={`h-4 w-4 shrink-0 ${requirements.nightShoot ? 'text-indigo-400' : 'text-zinc-500'}`} />
                <div>
                  <div className="text-xs font-semibold">Night Shoot</div>
                  <div className="text-[10px] text-zinc-500">Curfew / sound after 10PM</div>
                </div>
              </button>

              {/* Drone Requirement */}
              <button
                type="button"
                id="req-drone"
                onClick={() => toggleReq('drone')}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                  requirements.drone
                    ? 'border-blue-500/60 bg-blue-500/10 text-blue-300'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <Plane className={`h-4 w-4 shrink-0 ${requirements.drone ? 'text-blue-400' : 'text-zinc-500'}`} />
                <div>
                  <div className="text-xs font-semibold">Drone / UAS</div>
                  <div className="text-[10px] text-zinc-500">Airspace & park flight</div>
                </div>
              </button>

              {/* Road Usage */}
              <button
                type="button"
                id="req-road"
                onClick={() => toggleReq('roadUsage')}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                  requirements.roadUsage
                    ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <Car className={`h-4 w-4 shrink-0 ${requirements.roadUsage ? 'text-emerald-400' : 'text-zinc-500'}`} />
                <div>
                  <div className="text-xs font-semibold">Road Usage</div>
                  <div className="text-[10px] text-zinc-500">Closures & police control</div>
                </div>
              </button>

              {/* Public Space */}
              <button
                type="button"
                id="req-public"
                onClick={() => toggleReq('publicSpace')}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                  requirements.publicSpace
                    ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-300'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <Trees className={`h-4 w-4 shrink-0 ${requirements.publicSpace ? 'text-emerald-400' : 'text-zinc-500'}`} />
                <div>
                  <div className="text-xs font-semibold">Public Park / Plaza</div>
                  <div className="text-[10px] text-zinc-500">Recreation & park rules</div>
                </div>
              </button>

              {/* Large Equipment */}
              <button
                type="button"
                id="req-equipment"
                onClick={() => toggleReq('largeEquipment')}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                  requirements.largeEquipment
                    ? 'border-purple-500/60 bg-purple-500/10 text-purple-300'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <Truck className={`h-4 w-4 shrink-0 ${requirements.largeEquipment ? 'text-purple-400' : 'text-zinc-500'}`} />
                <div>
                  <div className="text-xs font-semibold">Heavy Equipment</div>
                  <div className="text-[10px] text-zinc-500">Generators & grip trucks</div>
                </div>
              </button>

              {/* Special Effects */}
              <button
                type="button"
                id="req-sfx"
                onClick={() => toggleReq('specialEffects')}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                  requirements.specialEffects
                    ? 'border-orange-500/60 bg-orange-500/10 text-orange-300'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <Flame className={`h-4 w-4 shrink-0 ${requirements.specialEffects ? 'text-orange-400' : 'text-zinc-500'}`} />
                <div>
                  <div className="text-xs font-semibold">Special Effects</div>
                  <div className="text-[10px] text-zinc-500">Smoke, fire & pyrotechnics</div>
                </div>
              </button>

              {/* Stunts */}
              <button
                type="button"
                id="req-stunts"
                onClick={() => toggleReq('stunts')}
                className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all ${
                  requirements.stunts
                    ? 'border-red-500/60 bg-red-500/10 text-red-300'
                    : 'border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <Zap className={`h-4 w-4 shrink-0 ${requirements.stunts ? 'text-red-400' : 'text-zinc-500'}`} />
                <div>
                  <div className="text-xs font-semibold">Stunts / Weapons</div>
                  <div className="text-[10px] text-zinc-500">Action coordinator review</div>
                </div>
              </button>
            </div>
          </div>

          {/* Submit Action */}
          <div className="pt-2">
            <button
              id="btn-analyze-location"
              type="submit"
              disabled={isAnalyzing || !location.trim()}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 py-3.5 px-6 font-mono text-sm font-bold uppercase tracking-wider text-zinc-950 shadow-xl shadow-amber-500/20 transition-all hover:from-amber-400 hover:to-amber-300 hover:shadow-amber-500/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <Sparkles className="h-4 w-4 animate-spin text-zinc-950" />
                  <span>EXECUTING PARALLEL RESEARCH & GEMINI AGENTS...</span>
                </>
              ) : (
                <>
                  <Search className="h-4 w-4 text-zinc-950" />
                  <span>ANALYZE LOCATION FEASIBILITY</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
