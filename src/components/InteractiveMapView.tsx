import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MappingData } from '../types.js';
import {
  Plane,
  HeartPulse,
  Truck,
  ShieldAlert,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  Navigation,
} from 'lucide-react';
import { ProvenanceBadge } from './ProvenanceBadge.js';

interface InteractiveMapViewProps {
  mappingData: MappingData;
  locationName: string;
  shootType: string;
  hasDrone: boolean;
  hasRoadUsage: boolean;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const InteractiveMapView: React.FC<InteractiveMapViewProps> = ({
  mappingData,
  locationName,
  shootType,
  hasDrone,
  hasRoadUsage,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [showAirspaceCircle, setShowAirspaceCircle] = useState(true);
  const [showStaging, setShowStaging] = useState(true);
  const [showHospital, setShowHospital] = useState(true);
  const [copiedMedical, setCopiedMedical] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!isFullscreen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  // Initialize and update the Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const { latitude, longitude } = mappingData.center;
    const map = L.map(mapContainerRef.current, {
      center: [latitude, longitude],
      zoom: mappingData.zoom || 15,
      zoomControl: true,
      attributionControl: false,
    });

    L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      {
        maxZoom: 19,
        subdomains: 'abcd',
      }
    ).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    layerGroupRef.current = layerGroup;
    mapInstanceRef.current = map;

    const createHtmlIcon = (bgColor: string, text: string, iconHtml: string) => {
      return L.divIcon({
        className: 'custom-leaflet-marker',
        html: `
          <div style="display: flex; align-items: center; gap: 6px; transform: translate(-50%, -100%);">
            <div style="background-color: ${bgColor}; border: 2px solid white; border-radius: 9999px; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 12px rgba(0,0,0,0.5);">
              ${iconHtml}
            </div>
            <div style="background: rgba(9, 9, 11, 0.9); border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 6px; padding: 2px 8px; color: white; font-size: 11px; font-weight: 700; font-family: monospace; white-space: nowrap; box-shadow: 0 2px 8px rgba(0,0,0,0.4);">
              ${escapeHtml(text)}
            </div>
          </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 34],
      });
    };

    // 1. Shoot Center Marker
    const shootIcon = createHtmlIcon(
      '#f59e0b',
      'SHOOT ZONE',
      `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#09090b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`
    );
    L.marker([latitude, longitude], { icon: shootIcon })
      .bindPopup(`
        <div style="font-family: sans-serif; color: #18181b; padding: 4px;">
          <strong style="font-size: 13px;">${escapeHtml(locationName)}</strong>
          <p style="font-size: 11px; color: #52525b; margin: 4px 0 0;">Primary Camera Location (${escapeHtml(shootType)})</p>
        </div>
      `)
      .addTo(layerGroup);

    // 2. Airspace Circle
    if (showAirspaceCircle) {
      const isRestricted =
        mappingData.airspace.status === 'RESTRICTED' ||
        mappingData.airspace.status === 'PROHIBITED';
      const circleColor = isRestricted ? '#ef4444' : '#3b82f6';
      L.circle([latitude, longitude], {
        radius: mappingData.airspace.bufferRadiusMeters || 1000,
        color: circleColor,
        weight: 2,
        dashArray: '6, 6',
        fillColor: circleColor,
        fillOpacity: 0.12,
      })
        .bindPopup(`
          <div style="font-family: sans-serif; color: #18181b; padding: 4px;">
            <strong style="font-size: 12px; color: ${circleColor};">${escapeHtml(mappingData.airspace.classification)}</strong>
            <p style="font-size: 11px; margin: 4px 0 0;">Drone ceiling: ${mappingData.airspace.ceilingFeet}ft AGL</p>
          </div>
        `)
        .addTo(layerGroup);
    }

    // 3. Basecamp & Staging Marker
    if (showStaging) {
      const basecampPoi = mappingData.pointsOfInterest.find((p) => p.type === 'BASECAMP_STAGING');
      if (basecampPoi) {
        const basecampIcon = createHtmlIcon(
          '#3b82f6',
          'BASECAMP',
          `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>`
        );
        L.marker([basecampPoi.latitude, basecampPoi.longitude], { icon: basecampIcon })
          .bindPopup(`
            <div style="font-family: sans-serif; color: #18181b; padding: 4px;">
              <strong style="font-size: 13px;">${escapeHtml(basecampPoi.name)}</strong>
              <p style="font-size: 11px; color: #52525b; margin: 4px 0 0;">${escapeHtml(basecampPoi.description)}</p>
            </div>
          `)
          .addTo(layerGroup);
      }
    }

    // 4. Nearest Hospital Marker & Emergency Line
    if (showHospital && mappingData.nearestHospital) {
      const hospPoi = mappingData.pointsOfInterest.find((p) => p.type === 'HOSPITAL');
      const hospLat = hospPoi ? hospPoi.latitude : latitude + 0.015;
      const hospLng = hospPoi ? hospPoi.longitude : longitude - 0.012;

      const hospIcon = createHtmlIcon(
        '#10b981',
        'EMERGENCY HOSPITAL',
        `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`
      );

      L.marker([hospLat, hospLng], { icon: hospIcon })
        .bindPopup(`
          <div style="font-family: sans-serif; color: #18181b; padding: 4px;">
            <strong style="font-size: 13px; color: #047857;">${escapeHtml(mappingData.nearestHospital.name)}</strong>
            <p style="font-size: 11px; margin: 4px 0 0;">${escapeHtml(mappingData.nearestHospital.traumaLevel)}</p>
            <p style="font-size: 11px; color: #52525b; margin: 2px 0 0;">ETA: ${mappingData.nearestHospital.driveTimeMinutes} mins (${mappingData.nearestHospital.distanceMiles} mi)</p>
          </div>
        `)
        .addTo(layerGroup);

      L.polyline(
        [
          [latitude, longitude],
          [hospLat, hospLng],
        ],
        {
          color: '#10b981',
          weight: 2,
          dashArray: '4, 8',
          opacity: 0.7,
        }
      ).addTo(layerGroup);
    }

    // 5. Road closure marker if applicable
    if (hasRoadUsage) {
      const roadPoi = mappingData.pointsOfInterest.find((p) => p.type === 'ROAD_CLOSURE');
      if (roadPoi) {
        const roadIcon = createHtmlIcon(
          '#f97316',
          'ITC CLOSURE',
          `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>`
        );
        L.marker([roadPoi.latitude, roadPoi.longitude], { icon: roadIcon })
          .bindPopup(`
            <div style="font-family: sans-serif; color: #18181b; padding: 4px;">
              <strong style="font-size: 13px;">${escapeHtml(roadPoi.name)}</strong>
              <p style="font-size: 11px; color: #52525b; margin: 4px 0 0;">${escapeHtml(roadPoi.description)}</p>
            </div>
          `)
          .addTo(layerGroup);
      }
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [
    mappingData,
    locationName,
    shootType,
    hasDrone,
    hasRoadUsage,
    showAirspaceCircle,
    showStaging,
    showHospital,
  ]);

  const copyEmergencyInfo = () => {
    const text = `EMERGENCY MEDICAL EVACUATION PROTOCOL
Location: ${locationName}
Primary Hospital: ${mappingData.nearestHospital.name}
Trauma Classification: ${mappingData.nearestHospital.traumaLevel}
Address: ${mappingData.nearestHospital.address}
Emergency Phone: ${mappingData.nearestHospital.emergencyPhone}
Driving Distance / ETA: ${mappingData.nearestHospital.distanceMiles} miles (~${mappingData.nearestHospital.driveTimeMinutes} minutes)`;

    void navigator.clipboard.writeText(text);
    setCopiedMedical(true);
    setTimeout(() => setCopiedMedical(false), 2000);
  };

  return (
    <div id="interactive-map-module" className="space-y-6">
      {/* Map Header & Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Navigation className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h2 className="font-mono text-base font-bold text-white uppercase tracking-wide">
              GIS Airspace &amp; Filming Logistics Map
            </h2>
            <ProvenanceBadge status={mappingData.verification_status || 'AI_SYNTHESIS'} compact />
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            {mappingData.formattedAddress} • Lat {mappingData.center.latitude.toFixed(4)}, Lng{' '}
            {mappingData.center.longitude.toFixed(4)}
          </p>
        </div>

        {/* Layer Toggles */}
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Map overlay toggles">
          <button
            type="button"
            aria-pressed={showAirspaceCircle}
            onClick={() => setShowAirspaceCircle(!showAirspaceCircle)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              showAirspaceCircle
                ? 'border-blue-500/40 bg-blue-500/10 text-blue-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Plane className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Airspace Envelope</span>
          </button>

          <button
            type="button"
            aria-pressed={showStaging}
            onClick={() => setShowStaging(!showStaging)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              showStaging
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Truck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Basecamp Staging</span>
          </button>

          <button
            type="button"
            aria-pressed={showHospital}
            onClick={() => setShowHospital(!showHospital)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              showHospital
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <HeartPulse className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Emergency Route</span>
          </button>

          <button
            type="button"
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen map view' : 'Expand map to fullscreen'}
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="rounded-lg border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Expand Map'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Maximize2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Map Container */}
      <div
        role="region"
        aria-label={`Interactive logistics map centered at ${locationName}`}
        className={`relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 shadow-inner transition-all duration-300 ${
          isFullscreen ? 'fixed inset-4 z-50 rounded-2xl shadow-2xl' : 'h-[440px] w-full'
        }`}
      >
        <div ref={mapContainerRef} className="h-full w-full" />

        {/* Floating Map Legend Overlay */}
        <div className="pointer-events-none absolute bottom-4 left-4 z-[400] flex flex-wrap gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-zinc-800/90 bg-zinc-950/90 px-3 py-1.5 text-xs text-zinc-200 backdrop-blur-md shadow-lg">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400 animate-pulse" aria-hidden="true" />
            <span>Shoot Zone</span>
          </div>
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-zinc-800/90 bg-zinc-950/90 px-3 py-1.5 text-xs text-zinc-200 backdrop-blur-md shadow-lg">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-500" aria-hidden="true" />
            <span>Basecamp &amp; Grip Trucks</span>
          </div>
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-zinc-800/90 bg-zinc-950/90 px-3 py-1.5 text-xs text-zinc-200 backdrop-blur-md shadow-lg">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>Trauma Center ({mappingData.nearestHospital.driveTimeMinutes} min)</span>
          </div>
        </div>
      </div>

      {/* Airspace & Hospital Logistics Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Airspace Card */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Plane className="h-4 w-4 text-blue-400" aria-hidden="true" />
              <h3 className="font-mono text-sm font-bold text-zinc-200 uppercase">
                Airspace &amp; UAS Drone Compliance
              </h3>
            </div>
            <span
              className={`rounded-md border px-2 py-0.5 text-xs font-mono font-semibold ${
                mappingData.airspace.status === 'RESTRICTED' ||
                mappingData.airspace.status === 'PROHIBITED'
                  ? 'border-red-500/40 bg-red-500/10 text-red-300'
                  : 'border-blue-500/40 bg-blue-500/10 text-blue-300'
              }`}
            >
              {mappingData.airspace.classification}
            </span>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-zinc-300">
            {mappingData.airspace.description}
          </p>

          <div className="mt-4 space-y-2">
            {mappingData.airspace.notices.map((notice, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-2.5 text-xs text-zinc-300"
              >
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-amber-400" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Nearest Hospital Card */}
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/15 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <HeartPulse className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <h3 className="font-mono text-sm font-bold text-emerald-200 uppercase">
                Emergency Medical Facility
              </h3>
            </div>
            <span className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-xs font-mono font-semibold text-emerald-300">
              ETA: ~{mappingData.nearestHospital.driveTimeMinutes} MINS
            </span>
          </div>

          <div className="mt-3">
            <h4 className="font-semibold text-white">{mappingData.nearestHospital.name}</h4>
            <p className="mt-1 text-xs text-emerald-300/90 font-mono">
              {mappingData.nearestHospital.traumaLevel} • {mappingData.nearestHospital.distanceMiles} miles from set
            </p>
            <p className="mt-2 text-xs text-zinc-300">
              Address: {mappingData.nearestHospital.address}
            </p>
            <p className="mt-1 text-xs font-mono text-zinc-300">
              Emergency Desk: <strong className="text-white">{mappingData.nearestHospital.emergencyPhone}</strong>
            </p>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-emerald-500/20 pt-3">
            <span className="text-[11px] text-zinc-400">
              Confirm active hospital status prior to Call Sheet publication
            </span>
            <button
              type="button"
              onClick={copyEmergencyInfo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/30 shrink-0"
            >
              {copiedMedical ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                  <span>Copy Medical Directions</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
