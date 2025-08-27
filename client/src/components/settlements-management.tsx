import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import SettlementEditModal from "@/components/settlement-edit-modal";
import ExcelUpload from "@/components/excel-upload";
import { Settlement, Region, SubRegion } from "@shared/schema";

export default function SettlementsManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedSettlement, setSelectedSettlement] = useState<Settlement | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const { data: settlements = [] } = useQuery<Settlement[]>({
    queryKey: ['/api/settlements'],
  });

  const { data: regions = [] } = useQuery<Region[]>({
    queryKey: ['/api/regions'],
  });

  const { data: subRegions = [] } = useQuery<SubRegion[]>({
    queryKey: ['/api/sub-regions'],
  });

  const bulkGeocodeMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", "/api/settlements/geocode-all");
    },
    onSuccess: (data: any) => {
      toast({
        title: "הצלחה",
        description: `עובדו ${data.successCount} יישובים בהצלחה. ${data.errorCount} שגיאות.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/settlements"] });
    },
    onError: () => {
      toast({
        title: "שגיאה",
        description: "שגיאה בעיבוד קואורדינטות בכמות",
        variant: "destructive",
      });
    },
  });

  const resetTableMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("DELETE", "/api/settlements/reset");
    },
    onSuccess: () => {
      toast({
        title: "הצלחה",
        description: "טבלת היישובים אופסה בהצלחה",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/settlements"] });
    },
    onError: () => {
      toast({
        title: "שגיאה",
        description: "שגיאה באיפוס טבלת היישובים",
        variant: "destructive",
      });
    },
  });

  const handleEditSettlement = (settlement: Settlement) => {
    setSelectedSettlement(settlement);
    setIsEditModalOpen(true);
  };

  const settlementsWithoutCoords = settlements.filter(s => !s.latitude || !s.longitude);

  return (
    <div className="space-y-6">
      {/* Excel Upload Section */}
      <ExcelUpload 
        onUploadComplete={() => {
          queryClient.invalidateQueries({ queryKey: ['/api/settlements'] });
          queryClient.invalidateQueries({ queryKey: ['/api/regions'] });
          queryClient.invalidateQueries({ queryKey: ['/api/sub-regions'] });
        }}
      />
      
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <i className="fas fa-cogs text-blue-600 mr-2"></i>
            ניהול יישובים - פעולות אדמין
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          
          {/* Statistics */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-blue-600">{settlements.length}</div>
              <div className="text-sm text-gray-600">סה"כ יישובים</div>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-green-600">
                {settlements.filter(s => s.latitude && s.longitude).length}
              </div>
              <div className="text-sm text-gray-600">עם קואורדינטות</div>
            </div>
            <div className="bg-orange-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-orange-600">
                {settlementsWithoutCoords.length}
              </div>
              <div className="text-sm text-gray-600">ללא קואורדינטות</div>
            </div>
            <div className="bg-purple-50 p-4 rounded-lg">
              <div className="text-2xl font-bold text-purple-600">
                {settlements.filter(s => s.regionId && s.subRegionId).length}
              </div>
              <div className="text-sm text-gray-600">משויכים לאזורים</div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => bulkGeocodeMutation.mutate()}
              disabled={bulkGeocodeMutation.isPending || settlementsWithoutCoords.length === 0}
              className="flex items-center gap-2"
              data-testid="button-bulk-geocode"
            >
              {bulkGeocodeMutation.isPending ? (
                <i className="fas fa-spinner fa-spin"></i>
              ) : (
                <i className="fas fa-map-marked-alt"></i>
              )}
              הוסף קואורדינטות לכל היישובים
              {settlementsWithoutCoords.length > 0 && (
                <Badge variant="secondary">{settlementsWithoutCoords.length}</Badge>
              )}
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button 
                  variant="destructive" 
                  className="flex items-center gap-2"
                  data-testid="button-reset-table"
                >
                  <i className="fas fa-trash-alt"></i>
                  איפוס טבלת יישובים
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent dir="rtl">
                <AlertDialogHeader>
                  <AlertDialogTitle>האם אתה בטוח?</AlertDialogTitle>
                  <AlertDialogDescription>
                    פעולה זו תמחק את כל היישובים מהטבלה באופן סופי. 
                    לא ניתן לבטל פעולה זו.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>ביטול</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => resetTableMutation.mutate()}
                    className="bg-red-600 hover:bg-red-700"
                    data-testid="button-confirm-reset"
                  >
                    {resetTableMutation.isPending ? (
                      <>
                        <i className="fas fa-spinner fa-spin mr-2"></i>
                        מוחק...
                      </>
                    ) : (
                      "כן, מחק הכל"
                    )}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent>
      </Card>

      {/* Settlements List */}
      <Card>
        <CardHeader>
          <CardTitle>רשימת יישובים לעריכה</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {settlements.slice(0, 20).map((settlement) => {
              const region = regions.find(r => r.id === settlement.regionId);
              const subRegion = subRegions.find(sr => sr.id === settlement.subRegionId);
              const hasCoords = settlement.latitude && settlement.longitude;
              
              return (
                <div 
                  key={settlement.id} 
                  className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-medium">{settlement.nameHebrew || settlement.name}</h4>
                      <div className="text-sm text-gray-600 space-y-1">
                        {region && <div>אזור: {region.nameHebrew}</div>}
                        {subRegion && (
                          <div className="flex items-center gap-2">
                            <div 
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: subRegion.color }}
                            ></div>
                            {subRegion.nameHebrew}
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <i className={`fas fa-map-marker-alt ${hasCoords ? 'text-green-600' : 'text-gray-400'}`}></i>
                          {hasCoords ? 'יש קואורדינטות' : 'אין קואורדינטות'}
                        </div>
                      </div>
                    </div>
                    
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleEditSettlement(settlement)}
                      data-testid={`button-edit-${settlement.id}`}
                    >
                      <i className="fas fa-edit"></i>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
          
          {settlements.length > 20 && (
            <div className="text-center mt-4 text-gray-600">
              מוצגים 20 יישובים ראשונים מתוך {settlements.length}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Modal */}
      <SettlementEditModal
        settlement={selectedSettlement}
        regions={regions}
        subRegions={subRegions}
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedSettlement(null);
        }}
      />
    </div>
  );
}