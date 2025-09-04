import { useEffect, useRef, useState } from 'react';
import { Loader } from '@googlemaps/js-api-loader';

declare global {
  interface Window {
    google: any;
  }
}

interface RouteMapProps {
  route: {
    overview_polyline: string;
    distance: string;
    duration: string;
    start_address: string;
    end_address: string;
  };
  originName: string;
  destinationName: string;
  className?: string;
}

export default function RouteMap({ 
  route, 
  originName, 
  destinationName,
  className = "w-full h-64"
}: RouteMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState<string>('');

  // Fetch API key from server
  useEffect(() => {
    fetch('/api/config')
      .then(res => res.json())
      .then(config => setApiKey(config.googleMapsApiKey))
      .catch(err => console.error('Failed to fetch config:', err));
  }, []);

  // Initialize Google Maps
  useEffect(() => {
    if (!apiKey || !route) return;
    
    const initMap = async () => {
      try {
        const loader = new Loader({
          apiKey: apiKey,
          version: 'weekly',
          libraries: ['geometry', 'places']
        });

        await loader.load();

        if (!mapRef.current) return;

        // Decode the polyline to get coordinates
        const path = window.google.maps.geometry.encoding.decodePath(route.overview_polyline);
        
        if (path.length === 0) {
          setError('לא ניתן לפענח את נתוני המסלול');
          return;
        }

        // Calculate bounds from the path
        const bounds = new window.google.maps.LatLngBounds();
        path.forEach((point: any) => bounds.extend(point));

        const mapInstance = new window.google.maps.Map(mapRef.current, {
          mapTypeId: window.google.maps.MapTypeId.ROADMAP,
          streetViewControl: false,
          mapTypeControl: true,
          fullscreenControl: false,
          language: 'he',
          gestureHandling: 'cooperative'
        });

        // Fit map to route bounds
        mapInstance.fitBounds(bounds);

        // Create polyline for the route
        const routeLine = new window.google.maps.Polyline({
          path: path,
          geodesic: true,
          strokeColor: '#1E40AF',
          strokeOpacity: 1.0,
          strokeWeight: 4
        });

        routeLine.setMap(mapInstance);

        // Add markers for start and end points
        const startMarker = new window.google.maps.Marker({
          position: path[0],
          map: mapInstance,
          title: `התחלה: ${originName}`,
          icon: {
            url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
              <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
                <path d="M16 0C7.2 0 0 7.2 0 16c0 16 16 24 16 24s16-8 16-24C32 7.2 24.8 0 16 0z" fill="#22C55E"/>
                <circle cx="16" cy="16" r="8" fill="white"/>
                <text x="16" y="20" text-anchor="middle" fill="#22C55E" font-size="12" font-weight="bold">א</text>
              </svg>
            `),
            scaledSize: new window.google.maps.Size(32, 40),
            anchor: new window.google.maps.Point(16, 40)
          }
        });

        const endMarker = new window.google.maps.Marker({
          position: path[path.length - 1],
          map: mapInstance,
          title: `יעד: ${destinationName}`,
          icon: {
            url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
              <svg width="32" height="40" viewBox="0 0 32 40" xmlns="http://www.w3.org/2000/svg">
                <path d="M16 0C7.2 0 0 7.2 0 16c0 16 16 24 16 24s16-8 16-24C32 7.2 24.8 0 16 0z" fill="#DC2626"/>
                <circle cx="16" cy="16" r="8" fill="white"/>
                <text x="16" y="20" text-anchor="middle" fill="#DC2626" font-size="12" font-weight="bold">ב</text>
              </svg>
            `),
            scaledSize: new window.google.maps.Size(32, 40),
            anchor: new window.google.maps.Point(16, 40)
          }
        });

        setMap(mapInstance);
        setIsLoaded(true);
        setError(null);

      } catch (err) {
        console.error('Error initializing map:', err);
        setError('שגיאה בטעינת המפה');
      }
    };

    initMap();
  }, [apiKey, route, originName, destinationName]);

  if (error) {
    return (
      <div className={`${className} bg-red-50 border border-red-200 rounded-lg flex items-center justify-center`}>
        <div className="text-center text-red-600">
          <i className="fas fa-exclamation-triangle text-2xl mb-2"></i>
          <p className="text-sm">{error}</p>
        </div>
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className={`${className} bg-gray-100 rounded-lg flex items-center justify-center`}>
        <div className="text-center text-gray-600">
          <i className="fas fa-spinner fa-spin text-2xl mb-2"></i>
          <p className="text-sm">טוען מפה...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <div ref={mapRef} className="w-full h-full rounded-lg" />
    </div>
  );
}