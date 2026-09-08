import React, { useState, useEffect } from 'react';
import {
  MapPin,
  ExternalLink,
  Search,
  Building2,
  Truck,
  Shield,
  Camera,
  Loader2,
  Sparkles,
  Map,
  Compass,
} from 'lucide-react';

interface GroundedPlace {
  uri: string;
  title: string;
  snippet?: string;
}

interface MapsGroundingViewProps {
  initialLocation?: string;
  coordinates?: { lat: number; lng: number };
}

export const MapsGroundingView: React.FC<MapsGroundingViewProps> = ({
  initialLocation = 'Central Park, New York, NY',
  coordinates,
}) => {
  const [searchLocation, setSearchLocation] = useState(initialLocation);
  const [category, setCategory] = useState<
    'film_offices' | 'parking' | 'police_fire' | 'equipment'
  >('film_offices');
  const [isLoading, setIsLoading] = useState(false);
  const [resultText, setResultText] = useState<string>('');
  const [places, setPlaces] = useState<GroundedPlace[]>([]);
  const [error, setError] = useState<string | null>(null);

  const CATEGORIES = [
    {
      id: 'film_offices',
      label: 'Municipal Film Offices & Permit Desks',
      icon: Building2,
      querySuffix: 'official city film commission permit office and jurisdiction address',
    },
    {
      id: 'parking',
      label: 'Basecamp & Truck Parking Lots',
      icon: Truck,
      querySuffix: 'commercial oversized vehicle parking staging and basecamp lots',
    },
    {
      id: 'police_fire',
      label: 'Police & Fire Film Liaisons',
      icon: Shield,
      querySuffix: 'police precinct and fire department film liaison division',
    },
    {
      id: 'equipment',
      label: 'Cinema Grip & Lighting Rental Houses',
      icon: Camera,
      querySuffix: 'commercial motion picture camera and grip lighting rental houses',
    },
  ];

  const fetchGroundedPlaces = async (loc = searchLocation, cat = category) => {
    if (!loc.trim()) return;
    setIsLoading(true);
    setError(null);

    const activeCatObj = CATEGORIES.find((c) => c.id === cat) || CATEGORIES[0];
    const query = `Find real, current ${activeCatObj.label} near "${loc}". Specifically detail: ${activeCatObj.querySuffix}. Provide addresses and official contact locations.`;

    try {
      const payload: any = { query };
      if (coordinates) {
        payload.latitude = coordinates.lat;
        payload.longitude = coordinates.lng;
      }

      const res = await fetch('/api/maps-grounding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP ${res.status}: Failed to ground with Google Maps`);
      }

      const data = await res.json();
      setResultText(data.text || 'No description returned.');
      setPlaces(data.places || []);
    } catch (err: any) {
      console.warn('Maps Grounding Notice:', err);
      setError(err?.message || 'Failed to search Google Maps data.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchGroundedPlaces(initialLocation, category);
  }, [initialLocation]);

  return (
    <div className="rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 sm:p-8 backdrop-blur-sm">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-zinc-800/80 pb-6">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-400">
              <Compass className="h-5 w-5" />
            </div>
            <h3 className="font-mono text-lg font-bold text-zinc-100">
              Google Maps Grounded Location Scout
            </h3>
            <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-blue-400">
              gemini-3.5-flash + googleMaps
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Real-world verified municipal offices, police/fire film bureaus, and production basecamp lots grounded directly via Google Maps.
          </p>
        </div>
      </div>

      {/* Search Bar & Category Chips */}
      <div className="mt-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={searchLocation}
              onChange={(e) => setSearchLocation(e.target.value)}
              placeholder="Search location or city..."
              className="w-full rounded-xl border border-zinc-700 bg-zinc-800/90 py-2.5 pl-10 pr-4 text-sm text-zinc-100 placeholder-zinc-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <button
            type="button"
            onClick={() => fetchGroundedPlaces(searchLocation, category)}
            disabled={isLoading}
            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-blue-900/30 hover:bg-blue-500 disabled:opacity-50 transition-colors"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Grounding...</span>
              </>
            ) : (
              <>
                <Search className="h-4 w-4" />
                <span>Search Google Maps</span>
              </>
            )}
          </button>
        </div>

        {/* Categories */}
        <div className="flex flex-wrap gap-2 pt-2">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategory(cat.id as any);
                  fetchGroundedPlaces(searchLocation, cat.id as any);
                }}
                className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                  isSelected
                    ? 'border-blue-500 bg-blue-500/15 text-blue-300'
                    : 'border-zinc-800 bg-zinc-800/40 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${isSelected ? 'text-blue-400' : 'text-zinc-500'}`} />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-950/20 p-4 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Results Content */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Grounded Narrative */}
        <div className="lg:col-span-7 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-5">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-800/60">
            <span className="font-mono text-xs font-semibold text-zinc-400 uppercase tracking-wider">
              Grounding Synthesis
            </span>
            <span className="text-[11px] font-mono text-blue-400 flex items-center gap-1">
              <Sparkles className="h-3 w-3" />
              Verified with Google Maps
            </span>
          </div>

          <div className="mt-4 text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap">
            {isLoading ? (
              <div className="flex items-center gap-3 py-8 text-zinc-500 justify-center font-mono text-xs">
                <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                Querying Google Maps grounding tool for {searchLocation}...
              </div>
            ) : (
              resultText || 'Enter a location and select a category to discover grounded municipal logistics.'
            )}
          </div>
        </div>

        {/* Verified Places Cards */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-semibold text-zinc-400 uppercase tracking-wider">
              Verified Maps Locations ({places.length})
            </span>
            <span className="text-[10px] text-zinc-500">Live Links</span>
          </div>

          {places.length > 0 ? (
            <div className="flex flex-col gap-2.5 max-h-[380px] overflow-y-auto pr-1">
              {places.map((place, idx) => (
                <div
                  key={idx}
                  className="group flex flex-col rounded-xl border border-zinc-800 bg-zinc-950/80 p-3.5 hover:border-blue-500/50 transition-all shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2">
                      <MapPin className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
                      <div>
                        <h5 className="font-medium text-xs text-zinc-100 group-hover:text-blue-300 transition-colors">
                          {place.title}
                        </h5>
                        {place.snippet && (
                          <p className="mt-1 text-[11px] text-zinc-400 line-clamp-2">
                            {place.snippet}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {place.uri && (
                    <div className="mt-2.5 pt-2 border-t border-zinc-850 flex items-center justify-end">
                      <a
                        href={place.uri}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-blue-400 hover:text-blue-300 transition-colors"
                      >
                        <span>View on Google Maps</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 p-8 text-center text-xs text-zinc-500">
              <Map className="h-8 w-8 text-zinc-700 mb-2" />
              <span>{isLoading ? 'Retrieving places...' : 'Click search to load verified Google Maps places.'}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
