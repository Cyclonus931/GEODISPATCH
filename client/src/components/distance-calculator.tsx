import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";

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

export default function DistanceCalculator({ settlements }: DistanceCalculatorProps) {
  const { user } = useAuth();
  const [origin, setOrigin] = useState<string>("");
  const [destination, setDestination] = useState<string>("");
  const [result, setResult] = useState<DistanceResult | null>(null);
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

  // Only show for admin users since it requires Google Maps API
  if (user?.role !== 'admin') {
    return null;
  }

  return (
    <Card className="w-full">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-xl font-semibold text-gray-900">
          <i className="fas fa-route text-blue-600"></i>
          חישוב מרחק וזמן נסיעה
        </CardTitle>
        <p className="text-sm text-gray-600 mt-2">
          בחר יישוב מקור ויישוב יעד לחישוב המרחק והזמן בין הנקודות
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Origin Settlement Selection */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">יישוב מקור</label>
          <Select value={origin} onValueChange={setOrigin}>
            <SelectTrigger className="w-full" data-testid="select-origin">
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

        {/* Destination Settlement Selection */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-700">יישוב יעד</label>
          <Select value={destination} onValueChange={setDestination}>
            <SelectTrigger className="w-full" data-testid="select-destination">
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

        {/* Calculate Button */}
        <Button
          onClick={handleCalculate}
          disabled={calculateMutation.isPending || !origin || !destination}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white"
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
              חשב מרחק וזמן
            </>
          )}
        </Button>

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
      </CardContent>
    </Card>
  );
}