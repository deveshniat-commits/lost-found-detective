import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { Calendar, MapPin, ShieldCheck, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PublicDiscoveryItem } from '../../types';
import { formatDisplayDate, getReportTypeLabel, getStatusLabel } from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { buttonClassNames } from '../ui/Button';
import { Card } from '../ui/Card';

interface DiscoveryClusterMapProps {
  items: PublicDiscoveryItem[];
  referencePoint: { lat: number; lng: number } | null;
  selectingReferencePoint?: boolean;
  onSelectReferencePoint?: (lat: number, lng: number) => void;
  detailBasePath?: string;
}

const DEFAULT_CENTER: [number, number] = [37.7749, -122.4194];

function createReportPin(reportType: 'lost' | 'found') {
  const bg =
    reportType === 'lost'
      ? 'linear-gradient(135deg,#e11d48,#fb7185)'
      : 'linear-gradient(135deg,#059669,#34d399)';
  return L.divIcon({
    className: 'lfd-cluster-pin',
    html: `<div style="width:24px;height:24px;border-radius:9999px;background:${bg};border:2.5px solid #ffffff;box-shadow:0 3px 10px rgba(15,23,42,0.3);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

function createReferencePin() {
  return L.divIcon({
    className: 'lfd-ref-pin',
    html: `<div style="width:26px;height:26px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 0 4px rgba(37,99,235,0.28);"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

export function DiscoveryClusterMap({
  items,
  referencePoint,
  selectingReferencePoint = false,
  onSelectReferencePoint,
  detailBasePath = '/items',
}: DiscoveryClusterMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterLayerRef = useRef<L.MarkerClusterGroup | null>(null);
  const refMarkerRef = useRef<L.Marker | null>(null);

  const [selectedItem, setSelectedItem] = useState<PublicDiscoveryItem | null>(null);

  // Initialize Leaflet map + MarkerClusterGroup
  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) return;

    try {
      const map = L.map(container, {
        center: DEFAULT_CENTER,
        zoom: 11,
        scrollWheelZoom: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map);

      const clusterGroup = L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 48,
      });
      map.addLayer(clusterGroup);

      mapRef.current = map;
      clusterLayerRef.current = clusterGroup;
    } catch {
      // Graceful fallback in non-layout environments such as jsdom
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        clusterLayerRef.current = null;
        refMarkerRef.current = null;
      }
    };
  }, []);

  // Handle manual map click when picking a distance reference center
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onSelectReferencePoint) return;

    const handleClick = (event: L.LeafletMouseEvent) => {
      if (!selectingReferencePoint) return;
      onSelectReferencePoint(
        Number(event.latlng.lat.toFixed(4)),
        Number(event.latlng.lng.toFixed(4))
      );
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [selectingReferencePoint, onSelectReferencePoint]);

  // Update reference marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (referencePoint) {
      if (refMarkerRef.current) {
        refMarkerRef.current.setLatLng([referencePoint.lat, referencePoint.lng]);
      } else {
        refMarkerRef.current = L.marker(
          [referencePoint.lat, referencePoint.lng],
          { icon: createReferencePin() }
        ).addTo(map);
      }
      map.setView([referencePoint.lat, referencePoint.lng], Math.max(map.getZoom(), 12));
    } else if (refMarkerRef.current) {
      refMarkerRef.current.remove();
      refMarkerRef.current = null;
    }
  }, [referencePoint]);

  // Update clustered item markers
  useEffect(() => {
    const map = mapRef.current;
    const cluster = clusterLayerRef.current;
    if (!map || !cluster) return;

    cluster.clearLayers();

    const validMarkers: L.Marker[] = [];
    for (const item of items) {
      if (
        Number.isNaN(item.approx_latitude) ||
        Number.isNaN(item.approx_longitude)
      ) {
        continue;
      }

      const marker = L.marker([item.approx_latitude, item.approx_longitude], {
        icon: createReportPin(item.report_type),
      });

      marker.on('click', () => {
        setSelectedItem(item);
      });

      cluster.addLayer(marker);
      validMarkers.push(marker);
    }

    if (validMarkers.length > 0 && !referencePoint) {
      const group = L.featureGroup(validMarkers);
      map.fitBounds(group.getBounds().pad(0.2), { maxZoom: 13 });
    }
  }, [items, referencePoint]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <span>
            Map pins show generalized (~1 km) zones only. Exact residential
            addresses are never displayed.
          </span>
        </span>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
            Lost
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            Found
          </span>
        </div>
      </div>

      {selectingReferencePoint && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-900">
          Click anywhere on the map below to manually set your approximate distance
          search center.
        </div>
      )}

      <div className="relative">
        <div
          ref={containerRef}
          aria-label="Approximate report locations cluster map"
          className="h-[420px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 z-0"
        />

        {selectedItem && (
          <Card className="mt-4 border-blue-200 bg-white shadow-lg sm:absolute sm:right-4 sm:bottom-4 sm:z-[400] sm:mt-0 sm:w-88">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant={selectedItem.report_type === 'lost' ? 'rose' : 'emerald'}
                  dot
                >
                  {getReportTypeLabel(selectedItem.report_type)}
                </Badge>
                <Badge variant="navy" className="font-mono">
                  {selectedItem.case_id}
                </Badge>
              </div>
              <button
                type="button"
                aria-label="Close map preview"
                onClick={() => setSelectedItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
              {selectedItem.item_name}
            </h3>
            <p className="mt-1 line-clamp-2 text-xs text-slate-600">
              {selectedItem.description}
            </p>

            <div className="mt-3 space-y-1 text-xs text-slate-500">
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-blue-600" />
                <span>{selectedItem.location_summary}</span>
              </p>
              <p className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatDisplayDate(selectedItem.event_date)}
                </span>
                <span>{getStatusLabel(selectedItem.status)}</span>
              </p>
            </div>

            <div className="mt-3.5">
              <Link
                to={`${detailBasePath}/${selectedItem.report_type}/${selectedItem.id}`}
                className={buttonClassNames({
                  variant: 'primary',
                  size: 'sm',
                  fullWidth: true,
                })}
              >
                View Safe Report Detail
              </Link>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
