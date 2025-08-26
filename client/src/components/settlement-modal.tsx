import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { Settlement, Region, SubRegion, Contractor } from "@shared/schema";

interface SettlementModalProps {
  settlement: Settlement;
  onClose: () => void;
}

export default function SettlementModal({ settlement, onClose }: SettlementModalProps) {
  const { data: regions } = useQuery<Region[]>({
    queryKey: ['/api/regions'],
  });

  const { data: subRegions } = useQuery<SubRegion[]>({
    queryKey: ['/api/sub-regions'],
  });

  const { data: contractors } = useQuery({
    queryKey: ['/api/contractors', 'settlement', settlement.id],
    queryFn: () => 
      fetch(`/api/contractors?settlementId=${settlement.id}`, { credentials: "include" })
        .then(res => res.json()),
  });

  const region = regions?.find((r) => r.id === settlement.regionId);
  const subRegion = subRegions?.find((sr) => sr.id === settlement.subRegionId);

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="flex items-center text-xl">
            <i className="fas fa-map-marker-alt text-blue-600 mr-2"></i>
            פרטי יישוב
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Basic Info */}
            <div>
              <h4 className="font-medium text-gray-800 mb-3 border-b pb-2">מידע בסיסי</h4>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">שם יישוב:</span>
                  <span className="font-medium" data-testid="text-settlement-name">
                    {settlement.nameHebrew || settlement.name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">אזור:</span>
                  <span className="font-medium">
                    {region?.nameHebrew || region?.name || '-'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">תת-אזור:</span>
                  <div className="flex items-center gap-2">
                    {subRegion && (
                      <>
                        <div 
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: subRegion.color }}
                        ></div>
                        <span className="font-medium">
                          {subRegion.nameHebrew}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">כתובת:</span>
                  <span className="font-medium text-left">
                    {settlement.address || '-'}
                  </span>
                </div>
                {settlement.latitude && settlement.longitude && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">קואורדינטות:</span>
                    <span className="font-medium font-mono text-sm">
                      {settlement.latitude.toFixed(6)}, {settlement.longitude.toFixed(6)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Operational Details */}
            <div>
              <h4 className="font-medium text-gray-800 mb-3 border-b pb-2">פרטי תפעול</h4>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">ימי הגעה:</span>
                  <Badge variant="outline">
                    {settlement.arrivalDays || '-'}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">שעות פעילות:</span>
                  <Badge variant="outline">
                    {settlement.workingHours || '-'}
                  </Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">סלוטים זמינים:</span>
                  <Badge variant="secondary">
                    {settlement.availableSlots}
                  </Badge>
                </div>
              </div>
            </div>
          </div>

          {/* Assigned Contractors */}
          {contractors && contractors.length > 0 && (
            <div>
              <h4 className="font-medium text-gray-800 mb-3 border-b pb-2">קבלנים מוקצים</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {contractors.map((contractor: any) => (
                  <div key={contractor.id} className="p-3 border border-gray-200 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
                        {contractor.name[0]}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{contractor.name}</p>
                        <p className="text-sm text-gray-600">
                          עדיפות {contractor.priority === 'high' ? 'גבוהה' : 
                                   contractor.priority === 'low' ? 'נמוכה' : 'רגילה'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-6 border-t">
          <Button className="flex-1" data-testid="button-edit-settlement">
            <i className="fas fa-edit mr-2"></i>
            ערוך יישוב
          </Button>
          <Button variant="outline" onClick={onClose} data-testid="button-close-modal">
            סגור
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
