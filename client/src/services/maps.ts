// Google Maps API service for Admin-only functionality
export interface MapCoordinates {
  latitude: number;
  longitude: number;
}

export interface DistanceResult {
  distance: string;
  duration: string;
  status: string;
}

export class MapsService {
  private static apiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || '';

  static async geocodeAddress(address: string): Promise<MapCoordinates | null> {
    if (!this.apiKey) {
      throw new Error('Google Maps API key not configured');
    }

    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${this.apiKey}`
      );
      
      const data = await response.json();
      
      if (data.status === 'OK' && data.results.length > 0) {
        const location = data.results[0].geometry.location;
        return {
          latitude: location.lat,
          longitude: location.lng,
        };
      }
      
      return null;
    } catch (error) {
      console.error('Geocoding error:', error);
      return null;
    }
  }

  static async calculateDistance(
    origin: MapCoordinates,
    destination: MapCoordinates
  ): Promise<DistanceResult | null> {
    if (!this.apiKey) {
      throw new Error('Google Maps API key not configured');
    }

    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${origin.latitude},${origin.longitude}&destinations=${destination.latitude},${destination.longitude}&units=metric&language=he&key=${this.apiKey}`
      );
      
      const data = await response.json();
      
      if (data.status === 'OK' && data.rows.length > 0 && data.rows[0].elements.length > 0) {
        const element = data.rows[0].elements[0];
        
        if (element.status === 'OK') {
          return {
            distance: element.distance.text,
            duration: element.duration.text,
            status: 'OK',
          };
        }
      }
      
      return null;
    } catch (error) {
      console.error('Distance calculation error:', error);
      return null;
    }
  }

  static async getDirections(
    origin: MapCoordinates,
    destination: MapCoordinates
  ): Promise<any> {
    if (!this.apiKey) {
      throw new Error('Google Maps API key not configured');
    }

    try {
      const response = await fetch(
        `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.latitude},${origin.longitude}&destination=${destination.latitude},${destination.longitude}&language=he&key=${this.apiKey}`
      );
      
      return await response.json();
    } catch (error) {
      console.error('Directions error:', error);
      return null;
    }
  }

  static generateStaticMapUrl(
    coordinates: MapCoordinates[],
    width: number = 800,
    height: number = 600
  ): string {
    if (!this.apiKey || coordinates.length === 0) {
      return '';
    }

    const markers = coordinates
      .map((coord, index) => `markers=color:red%7Clabel:${index + 1}%7C${coord.latitude},${coord.longitude}`)
      .join('&');

    return `https://maps.googleapis.com/maps/api/staticmap?${markers}&size=${width}x${height}&maptype=roadmap&key=${this.apiKey}`;
  }
}
