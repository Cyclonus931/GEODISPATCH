import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import RouteMap from "./route-map";

interface Settlement {
  id: string;
  name: string;
  nameHebrew: string;
}

interface DistanceCalculatorProps {
  settlements: Settlement[];
}

interface DistanceResult {
  distance: string;
  duration: string;
  status: string;
  originName?: string;
  destinationName?: string;
}

interface RouteResult {
  route: {
    overview_polyline: string;
    distance: string;
    duration: string;
    start_address: string;
    end_address: string;
    steps: Array<{
      distance: string;
      duration: string;
      instructions: string;
      polyline: string;
    }>;
  };
  status: string;
  originName: string;
  destinationName: string;
}

export default function DistanceCalculator({ settlements }: DistanceCalculatorProps) {
  const { user } = useAuth();
  const [origin, setOrigin] = useState<string>("");
  const [destination, setDestination] = useState<string>("");
  const [result, setResult] = useState<DistanceResult | null>(null);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [showMap, setShowMap] = useState<boolean>(false);
  const { toast } = useToast();

  const calculateMutation = useMutation({
    mutationFn: async ({ origin, destination }: { origin: string; destination: string }) => {
      const response = await apiRequest('POST', '/api/distance/calculate', {
        origin,
        destination
      });
      return response.json();
    },
    onSuccess: (data) => {
      setResult(data);
      toast({
        title: "חישוב הושלם",
        description: "המרחק וזמן הנסיעה חושבו בהצלחה",
        variant: "default",
      });
    },
    onError: (error) => {
      toast({
        title: "שגיאה בחישוב המרחק",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const routeMutation = useMutation({
    mutationFn: async ({ origin, destination }: { origin: string; destination: string }) => {
      const response = await apiRequest('POST', '/api/route/calculate', {
        origin,
        destination
      });
      return response.json();
    },
    onSuccess: (data) => {
      setRoute(data);
      setShowMap(true);
      toast({
        title: "מסלול חושב בהצלחה",
        description: "המסלול מוצג על המפה",
        variant: "default",
      });
    },
    onError: (error) => {
      toast({
        title: "שגיאה בחישוב המסלול",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCalculate = () => {
    if (!origin || !destination) {
      toast({
        title: "שדות חסרים",
        description: "אנא בחר יישוב מקור ויישוב יעד",
        variant: "destructive",
      });
      return;
    }

    if (origin === destination) {
      toast({
        title: "בחירה לא תקינה",
        description: "יישוב המקור והיעד חייבים להיות שונים",
        variant: "destructive",
      });
      return;
    }

    calculateMutation.mutate({ origin, destination });
  };

  const handleCalculateRoute = () => {
    if (!origin || !destination) {
      toast({
        title: "שדות חסרים",
        description: "אנא בחר יישוב מקור ויישוב יעד",
        variant: "destructive",
      });
      return;
    }

    if (origin === destination) {
      toast({
        title: "בחירה לא תקינה",
        description: "יישוב המקור והיעד חייבים להיות שונים",
        variant: "destructive",
      });
      return;
    }

    routeMutation.mutate({ origin, destination });
  };

  // Only show for admin users since it requires Google Maps API
  if (user?.role !== 'admin') {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <i className="fas fa-route text-blue-600 mr-2"></i>
          חישוב מרחק
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">יישוב מקור</label>
          <Select value={origin} onValueChange={setOrigin}>
            <SelectTrigger data-testid="select-origin">
              <SelectValue placeholder="בחר יישוב מקור" />
            </SelectTrigger>
            <SelectContent>
              {settlements.map((settlement) => (
                <SelectItem key={settlement.id} value={settlement.id}>
                  {settlement.nameHebrew || settlement.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">יישוב יעד</label>
          <Select value={destination} onValueChange={setDestination}>
            <SelectTrigger data-testid="select-destination">
              <SelectValue placeholder="בחר יישוב יעד" />
            </SelectTrigger>
            <SelectContent>
              {settlements.map((settlement) => (
                <SelectItem key={settlement.id} value={settlement.id}>
                  {settlement.nameHebrew || settlement.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          <Button
            onClick={handleCalculate}
            disabled={calculateMutation.isPending || !origin || !destination}
            className="bg-green-600 hover:bg-green-700"
            data-testid="button-calculate-distance"
          >
            {calculateMutation.isPending ? (
              <>
                <i className="fas fa-spinner fa-spin mr-2"></i>
                מחשב...
              </>
            ) : (
              <>
                <i className="fas fa-calculator mr-2"></i>
                חשב מרחק
              </>
            )}
          </Button>

          <Button
            onClick={handleCalculateRoute}
            disabled={routeMutation.isPending || !origin || !destination}
            className="bg-blue-600 hover:bg-blue-700"
            data-testid="button-calculate-route"
          >
            {routeMutation.isPending ? (
              <>
                <i className="fas fa-spinner fa-spin mr-2"></i>
                מחשב מסלול...
              </>
            ) : (
              <>
                <i className="fas fa-route mr-2"></i>
                הצג מסלול
              </>
            )}
          </Button>
        </div>

        {/* Distance Results */}
        {result && (
          <div className="p-4 bg-gray-50 rounded-lg">
            <h4 className="font-medium text-gray-800 mb-3">תוצאות החישוב</h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">מרחק:</span>
                <Badge variant="outline" className="text-blue-600 border-blue-200">
                  <i className="fas fa-road mr-1"></i>
                  {result.distance}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">זמן נסיעה:</span>
                <Badge variant="outline" className="text-green-600 border-green-200">
                  <i className="fas fa-clock mr-1"></i>
                  {result.duration}
                </Badge>
              </div>
            </div>
          </div>
        )}

        {/* Route Map */}
        {showMap && route && (
          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="flex justify-between items-center mb-3">
              <h4 className="font-medium text-gray-800">מסלול הנסיעה</h4>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowMap(false)}
                data-testid="button-close-map"
              >
                <i className="fas fa-times mr-1"></i>
                סגור מפה
              </Button>
            </div>
            
            <div className="space-y-2 mb-4">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">מקור:</span>
                <span className="text-blue-600 font-medium">{route.originName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">יעד:</span>
                <span className="text-green-600 font-medium">{route.destinationName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">מרחק:</span>
                <Badge variant="outline" className="text-blue-600 border-blue-200">
                  <i className="fas fa-road mr-1"></i>
                  {route.route.distance}
                </Badge>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">זמן נסיעה:</span>
                <Badge variant="outline" className="text-green-600 border-green-200">
                  <i className="fas fa-clock mr-1"></i>
                  {route.route.duration}
                </Badge>
              </div>
            </div>

            {/* Route Summary */}
            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="text-center">
                <div className="text-blue-800 font-medium mb-2">
                  <i className="fas fa-route mr-2"></i>
                  מסלול מחושב בהצלחה
                </div>
                <div className="text-sm text-blue-600">
                  מ{route.originName} ל{route.destinationName}
                </div>
                <div className="text-xs text-blue-500 mt-1">
                  מרחק: {route.route.distance} | זמן נסיעה: {route.route.duration}
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
