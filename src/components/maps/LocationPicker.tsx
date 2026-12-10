import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { CheckCircle2, MapPin, Navigation, Search, ShieldAlert } from 'lucide-react';
import { Button } from '../ui/Button';
import { FormField, TextInput } from '../ui/FormFields';

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

interface LocationPickerProps {
  idPrefix: string;
  locationLabel: string;
  locationFieldTitle: string;
  latitude: number | null;
  longitude: number | null;
  confirmed: boolean;
  readOnly?: boolean;
  error?: string;
  onChange: (next: {
    locationLabel: string;
    latitude: number | null;
    longitude: number | null;
    confirmed: boolean;
  }) => void;
}

const DEFAULT_CENTER: [number, number] = [37.7749, -122.4194];

function createPinIcon() {
  return L.divIcon({
    className: 'lfd-map-pin',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:linear-gradient(135deg,#2563eb,#7c3aed);border:3px solid #ffffff;box-shadow:0 4px 12px rgba(15,23,42,0.35);"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export function LocationPicker({
  idPrefix,
  locationLabel,
  locationFieldTitle,
  latitude,
  longitude,
  confirmed,
  readOnly = false,
  error,
  onChange,
}: LocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const latestRef = useRef({ locationLabel, onChange });
  latestRef.current = { locationLabel, onChange };

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);

  // Initialize Leaflet map once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapRef.current) return;

    const initialCenter: [number, number] =
      latitude !== null && longitude !== null
        ? [latitude, longitude]
        : DEFAULT_CENTER;

    try {
      const map = L.map(container, {
        center: initialCenter,
        zoom: latitude !== null && longitude !== null ? 15 : 12,
        scrollWheelZoom: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      if (latitude !== null && longitude !== null) {
        markerRef.current = L.marker([latitude, longitude], {
          icon: createPinIcon(),
        }).addTo(map);
      }

      if (!readOnly) {
        map.on('click', (event: L.LeafletMouseEvent) => {
          const wrapped = event.latlng.wrap();
          const roundedLat = Math.max(-90, Math.min(90, Number(wrapped.lat.toFixed(6))));
          const roundedLng = Math.max(-180, Math.min(180, Number(wrapped.lng.toFixed(6))));
          latestRef.current.onChange({
            locationLabel: latestRef.current.locationLabel,
            latitude: roundedLat,
            longitude: roundedLng,
            confirmed: false,
          });
        });
      }

      mapRef.current = map;
    } catch {
      // Graceful fallback when canvas/DOM measurements are unavailable (e.g. jsdom tests)
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
    // Intentionally initialize once; marker updates are handled in effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnly]);

  // Sync marker position when coordinates change
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (latitude !== null && longitude !== null) {
      if (markerRef.current) {
        markerRef.current.setLatLng([latitude, longitude]);
      } else {
        markerRef.current = L.marker([latitude, longitude], {
          icon: createPinIcon(),
        }).addTo(map);
      }
      map.setView([latitude, longitude], Math.max(map.getZoom(), 14));
    } else if (markerRef.current) {
      markerRef.current.remove();
      markerRef.current = null;
    }
  }, [latitude, longitude]);

  const handleSearch = async (event?: React.FormEvent) => {
    event?.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;

    setSearching(true);
    setSearchError(null);
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`,
        {
          headers: {
            Accept: 'application/json',
          },
        }
      );
      if (!response.ok) {
        throw new Error('Location lookup service returned an error.');
      }
      const results = (await response.json()) as NominatimResult[];
      setSearchResults(results);
      if (results.length === 0) {
        setSearchError('No matching landmarks found. Try a broader area or click the map.');
      }
    } catch {
      setSearchError(
        'Could not reach OpenStreetMap search right now. You can enter the area name and click the map or enter coordinates directly.'
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSelectResult = (result: NominatimResult) => {
    const shortLabel = result.display_name
      .split(',')
      .slice(0, 3)
      .map((part) => part.trim())
      .join(', ');
    const lat = Number(Number(result.lat).toFixed(6));
    const lng = Number(Number(result.lon).toFixed(6));

    setSearchResults([]);
    setSearchError(null);
    onChange({
      locationLabel: shortLabel,
      latitude: lat,
      longitude: lng,
      confirmed: false,
    });
  };

  const handleAutoDetectLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setSearchError(
        'Browser geolocation is unavailable. Search an area or click on the map.'
      );
      return;
    }

    setDetecting(true);
    setSearchError(null);
    setSearchResults([]);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(4));
        const lng = Number(position.coords.longitude.toFixed(4));
        let nextLabel = latestRef.current.locationLabel.trim();

        if (!nextLabel) {
          try {
            const revRes = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&zoom=14&lat=${encodeURIComponent(
                lat
              )}&lon=${encodeURIComponent(lng)}`,
              { headers: { Accept: 'application/json' } }
            );
            if (revRes.ok) {
              const revData = (await revRes.json()) as { display_name?: string };
              if (revData.display_name) {
                nextLabel = revData.display_name
                  .split(',')
                  .slice(0, 3)
                  .map((p) => p.trim())
                  .join(', ');
              }
            }
          } catch {
            // Fall back to keeping user label / prompting area name
          }
        }

        if (!nextLabel) {
          nextLabel = 'Current approximate area';
        }

        setDetecting(false);
        latestRef.current.onChange({
          locationLabel: nextLabel,
          latitude: lat,
          longitude: lng,
          confirmed: false,
        });
      },
      (geoErr) => {
        setDetecting(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setSearchError(
            'Location permission was denied. You can search a landmark or click on the map instead.'
          );
        } else {
          setSearchError(
            'Could not detect your location right now. Please search an area or click on the map.'
          );
        }
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const isLatValid =
    latitude !== null &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90;
  const isLngValid =
    longitude !== null &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180;

  const coordError =
    latitude !== null && !isLatValid
      ? 'Latitude must be between -90 and 90.'
      : longitude !== null && !isLngValid
      ? 'Longitude must be between -180 and 180.'
      : null;

  const canConfirm =
    locationLabel.trim().length >= 3 && isLatValid && isLngValid;

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <MapPin className="h-4 w-4 text-blue-600" />
            <span>{locationFieldTitle} &amp; Map Coordinates</span>
          </h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              Pin an approximate public landmark or area. Do not publish exact private home addresses.
            </span>
          </p>
        </div>
        {confirmed && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Location Confirmed
          </span>
        )}
      </div>

      {!readOnly && (
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <TextInput
                id={`${idPrefix}-map-search`}
                aria-label="Search landmark or area on OpenStreetMap"
                placeholder="Search landmark, station, campus, or neighborhood..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleSearch();
                  }
                }}
                className="pl-10"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={searching || !searchQuery.trim()}
              onClick={() => void handleSearch()}
            >
              {searching ? 'Searching...' : 'Search Map'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={detecting}
              leftIcon={<Navigation className="h-4 w-4" />}
              onClick={handleAutoDetectLocation}
            >
              {detecting ? 'Detecting...' : 'Auto-Detect Location'}
            </Button>
          </div>

          {searchError && (
            <p className="text-xs font-medium text-amber-700">{searchError}</p>
          )}

          {searchResults.length > 0 && (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              {searchResults.map((result) => (
                <li key={result.place_id}>
                  <button
                    type="button"
                    onClick={() => handleSelectResult(result)}
                    className="flex w-full items-start gap-2 px-3.5 py-2.5 text-left text-xs text-slate-700 transition-colors hover:bg-blue-50 cursor-pointer"
                  >
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600" />
                    <span>{result.display_name}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div
        ref={mapContainerRef}
        aria-label="Interactive OpenStreetMap location picker"
        className="h-64 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-200 z-0"
      />

      <div className="grid gap-4 md:grid-cols-12">
        <FormField
          id={`${idPrefix}-location-label`}
          label={locationFieldTitle}
          required
          className="md:col-span-6"
        >
          <TextInput
            id={`${idPrefix}-location-label`}
            placeholder="e.g., Central Library — North Courtyard"
            value={locationLabel}
            disabled={readOnly}
            onChange={(e) =>
              onChange({
                locationLabel: e.target.value,
                latitude,
                longitude,
                confirmed: false,
              })
            }
          />
        </FormField>

        <FormField
          id={`${idPrefix}-latitude`}
          label="Latitude"
          required
          className="md:col-span-3"
        >
          <TextInput
            id={`${idPrefix}-latitude`}
            type="number"
            min={-90}
            max={90}
            step="0.000001"
            placeholder="37.774900"
            value={latitude ?? ''}
            hasError={latitude !== null && !isLatValid}
            disabled={readOnly}
            onChange={(e) => {
              const parsed = e.target.value === '' ? null : Number(e.target.value);
              onChange({
                locationLabel,
                latitude: parsed !== null && !Number.isNaN(parsed) ? parsed : null,
                longitude,
                confirmed: false,
              });
            }}
          />
        </FormField>

        <FormField
          id={`${idPrefix}-longitude`}
          label="Longitude"
          required
          className="md:col-span-3"
        >
          <TextInput
            id={`${idPrefix}-longitude`}
            type="number"
            min={-180}
            max={180}
            step="0.000001"
            placeholder="-122.419400"
            value={longitude ?? ''}
            hasError={longitude !== null && !isLngValid}
            disabled={readOnly}
            onChange={(e) => {
              const parsed = e.target.value === '' ? null : Number(e.target.value);
              onChange({
                locationLabel,
                latitude,
                longitude: parsed !== null && !Number.isNaN(parsed) ? parsed : null,
                confirmed: false,
              });
            }}
          />
        </FormField>
      </div>

      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-500">
            Click anywhere on the map or search above to set approximate coordinates, then confirm.
          </p>
          <Button
            type="button"
            size="sm"
            variant={confirmed ? 'outline' : 'secondary'}
            disabled={!canConfirm || confirmed}
            leftIcon={<CheckCircle2 className="h-4 w-4" />}
            onClick={() =>
              onChange({
                locationLabel,
                latitude,
                longitude,
                confirmed: true,
              })
            }
          >
            {confirmed ? 'Location Confirmed' : 'Confirm Location'}
          </Button>
        </div>
      )}

      {(coordError || error) && (
        <p role="alert" className="text-xs font-medium text-rose-600">
          {coordError || error}
        </p>
      )}
    </div>
  );
}
