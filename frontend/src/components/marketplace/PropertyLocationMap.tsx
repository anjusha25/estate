import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import type { PropertyCoordinates } from '@/types/property';

const customMarkerIcon = L.divIcon({
  className: 'keystone-map-pin',
  html: `<div style="width:28px;height:28px;border-radius:9999px;background:#0F2942;border:3px solid #FFFFFF;box-shadow:0 4px 10px rgba(15,41,66,0.35);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:9999px;background:#B47B38;"></div></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  popupAnchor: [0, -14],
});

interface PropertyLocationMapProps {
  title: string;
  address: string;
  location: string;
  coordinates: PropertyCoordinates;
}

export function PropertyLocationMap({
  title,
  address,
  location,
  coordinates,
}: PropertyLocationMapProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm text-foreground">
          <MapPin className="h-4 w-4 text-secondary" />
          <span className="font-medium">{address}</span>
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">
          Coordinates: {coordinates.lat.toFixed(4)}, {coordinates.lng.toFixed(4)}
        </span>
      </div>

      <div className="relative z-0 h-72 w-full overflow-hidden rounded-xl border border-border sm:h-80">
        <MapContainer
          key={`${coordinates.lat}-${coordinates.lng}`}
          center={[coordinates.lat, coordinates.lng]}
          zoom={13}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={[coordinates.lat, coordinates.lng]} icon={customMarkerIcon}>
            <Popup>
              <div className="space-y-0.5 text-xs">
                <p className="font-semibold text-slate-900">{title}</p>
                <p className="text-slate-600">{address}</p>
                <p className="text-slate-500">{location}</p>
              </div>
            </Popup>
          </Marker>
        </MapContainer>
      </div>
    </div>
  );
}
