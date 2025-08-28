import { useEffect, useRef, useState } from 'react';
import { Loader } from '@googlemaps/js-api-loader';
import { Settlement, SubRegion } from '@shared/schema';

declare global {
  interface Window {
    google: any;
  }
}

// Type definitions for Google Maps
interface GoogleMapsAPI {
  maps: {
    Map: any;
    Marker: any;
    SymbolPath: any;
    MapTypeId: any;
  };
}

interface GoogleMapProps {
  settlements: Settlement[];
  subRegions: SubRegion[];
  onSettlementClick?: (settlement: Settlement) => void;
  className?: string;
  colorMode?: 'subregion' | 'region';
  showLegend?: boolean;
  mapCenter?: { lat: number; lng: number };
  zoomLevel?: number;
}

export default function GoogleMap({ 
  settlements, 
  subRegions, 
  onSettlementClick,
  className = "w-full h-96",
  colorMode = 'subregion',
  showLegend = true,
  mapCenter = { lat: 31.5, lng: 34.75 },
  zoomLevel = 7
}: GoogleMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState<string>('');
  const markersRef = useRef<any[]>([]);

  // Create color mapping for sub-regions
  const subRegionColorMap = subRegions.reduce((acc: Record<string, string>, subRegion) => {
    acc[subRegion.id] = subRegion.color;
    return acc;
  }, {});

  // Create region color mapping
  const regionColorMap = {
    'region-south': '#FF6B6B',
    'region-north': '#4ECDC4', 
    'region-center': '#45B7D1'
  };

  // Fetch API key from server
  useEffect(() => {
    fetch('/api/config')
      .then(res => res.json())
      .then(config => setApiKey(config.googleMapsApiKey))
      .catch(err => console.error('Failed to fetch config:', err));
  }, []);

  // Initialize Google Maps
  useEffect(() => {
    if (!apiKey) return;
    
    const initMap = async () => {
      try {
        const loader = new Loader({
          apiKey: apiKey,
          version: 'weekly',
          libraries: ['places', 'geometry']
        });

        await loader.load();
        
        if (mapRef.current) {
          const mapInstance = new (window as any).google.maps.Map(mapRef.current, {
            center: mapCenter,
            zoom: zoomLevel,
            mapTypeId: (window as any).google.maps.MapTypeId.ROADMAP,
            mapTypeControl: true,
            streetViewControl: false,
            fullscreenControl: true,
            zoomControl: true,
          });

          setMap(mapInstance);
          setIsLoaded(true);
        }
      } catch (err) {
        console.error('Error loading Google Maps:', err);
        setError('שגיאה בטעינת המפה');
      }
    };

    initMap();
  }, [apiKey]);

  // Update markers when settlements change
  useEffect(() => {
    if (!map || !isLoaded) return;

    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    // Add new markers for settlements
    settlements.forEach((settlement) => {
      // Default coordinates for Israeli cities if not provided
      const defaultCoords = getDefaultCoordinates(settlement.nameHebrew || settlement.name);
      
      const lat = settlement.latitude || defaultCoords.lat;
      const lng = settlement.longitude || defaultCoords.lng;
      
      if (lat && lng) {
        // Determine color based on color mode
        let color = '#3B82F6'; // Default blue
        if (colorMode === 'subregion' && settlement.subRegionId) {
          color = subRegionColorMap[settlement.subRegionId] || '#3B82F6';
        } else if (colorMode === 'region' && settlement.regionId) {
          color = regionColorMap[settlement.regionId as keyof typeof regionColorMap] || '#3B82F6';
        }
        
        const marker = new (window as any).google.maps.Marker({
          position: { lat: Number(lat), lng: Number(lng) },
          map: map,
          title: settlement.nameHebrew || settlement.name,
          icon: {
            path: (window as any).google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: color,
            fillOpacity: 0.8,
            strokeColor: '#ffffff',
            strokeWeight: 2,
          },
        });

        // Add click listener
        marker.addListener('click', () => {
          if (onSettlementClick) {
            onSettlementClick(settlement);
          }
        });

        markersRef.current.push(marker);
      }
    });
  }, [map, settlements, subRegionColorMap, regionColorMap, colorMode, onSettlementClick, isLoaded]);

  // Helper function to get default coordinates for Israeli settlements
  function getDefaultCoordinates(name: string): { lat: number; lng: number } {
    const coordinates: Record<string, { lat: number; lng: number }> = {
      'תל אביב': { lat: 32.0853, lng: 34.7818 },
      'ירושלים': { lat: 31.7683, lng: 35.2137 },
      'חיפה': { lat: 32.7940, lng: 34.9896 },
      'באר שבע': { lat: 31.2518, lng: 34.7915 },
      'פתח תקווה': { lat: 32.0870, lng: 34.8876 },
      'נתניה': { lat: 32.3215, lng: 34.8532 },
      'אשדוד': { lat: 31.7940, lng: 34.6426 },
      'רמת גן': { lat: 32.0820, lng: 34.8130 },
      'בני ברק': { lat: 32.0930, lng: 34.8326 },
      'הרצליה': { lat: 32.1667, lng: 34.8333 },
      'כפר סבא': { lat: 32.1744, lng: 34.9077 },
      'רעננה': { lat: 32.1847, lng: 34.8706 },
      'אילת': { lat: 29.5581, lng: 34.9482 },
      'צפת': { lat: 32.9658, lng: 35.4956 },
      'טבריה': { lat: 32.7922, lng: 35.5311 },
      'עכו': { lat: 32.9266, lng: 35.0830 },
      'נהריה': { lat: 33.0072, lng: 35.0955 },
      'קריית שמונה': { lat: 33.2074, lng: 35.5692 },
      'דימונה': { lat: 31.0687, lng: 35.0332 },
      'ערד': { lat: 31.2590, lng: 35.2129 },
    };

    // Try to find exact match or partial match
    const exactMatch = coordinates[name];
    if (exactMatch) return exactMatch;

    // Look for partial matches
    for (const [key, coords] of Object.entries(coordinates)) {
      if (name.includes(key) || key.includes(name)) {
        return coords;
      }
    }

    // Default to center of Israel if no match found
    return { lat: 31.5 + (Math.random() - 0.5) * 2, lng: 34.75 + (Math.random() - 0.5) * 2 };
  }

  if (error) {
    return (
      <div className={`${className} bg-red-50 border border-red-200 rounded-lg flex items-center justify-center`}>
        <div className="text-center text-red-600">
          <i className="fas fa-exclamation-triangle text-2xl mb-2"></i>
          <p>{error}</p>
          <p className="text-sm mt-1">ודא שה-API key של Google Maps תקין</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className={className}>
        <div ref={mapRef} className="w-full h-full rounded-lg" />
        {!isLoaded && (
          <div className="absolute inset-0 bg-blue-50 rounded-lg flex items-center justify-center">
            <div className="text-center text-blue-600">
              <i className="fas fa-spinner fa-spin text-2xl mb-2"></i>
              <p>טוען מפה...</p>
            </div>
          </div>
        )}
      </div>
      
      {/* Color Legend */}
      {showLegend && isLoaded && (
        <div className="absolute top-4 right-4 bg-white rounded-lg shadow-lg p-4 max-w-xs">
          <h3 className="font-semibold text-sm mb-3 text-gray-800">
            {colorMode === 'region' ? 'אזורים' : 'תת-אזורים'}
          </h3>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {colorMode === 'region' ? (
              Object.entries(regionColorMap).map(([regionId, color]) => {
                const region = settlements.find(s => s.regionId === regionId);
                const regionName = region ? (regionId === 'region-south' ? 'דרום' : 
                                           regionId === 'region-north' ? 'צפון' : 'מרכז') : regionId;
                return (
                  <div key={regionId} className="flex items-center text-xs">
                    <div 
                      className="w-3 h-3 rounded-full mr-2 border border-white shadow-sm"
                      style={{ backgroundColor: color }}
                    />
                    <span className="text-gray-700">{regionName}</span>
                  </div>
                );
              })
            ) : (
              subRegions.map((subRegion) => (
                <div key={subRegion.id} className="flex items-center text-xs">
                  <div 
                    className="w-3 h-3 rounded-full mr-2 border border-white shadow-sm"
                    style={{ backgroundColor: subRegion.color }}
                  />
                  <span className="text-gray-700" title={subRegion.nameHebrew}>
                    {(() => {
                      const cleanName = subRegion.nameHebrew.replace('תת-אזור', '').replace('-', '').trim();
                      return cleanName.length > 20 
                        ? `${cleanName.substring(0, 17)}...` 
                        : cleanName;
                    })()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}