import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Settlement, Region, SubRegion } from "@shared/schema";

interface SettlementEditModalProps {
  settlement: Settlement | null;
  regions: Region[];
  subRegions: SubRegion[];
  isOpen: boolean;
  onClose: () => void;
}

export default function SettlementEditModal({
  settlement,
  regions,
  subRegions,
  isOpen,
  onClose,
}: SettlementEditModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [formData, setFormData] = useState({
    nameHebrew: settlement?.nameHebrew || "",
    name: settlement?.name || "",
    regionId: settlement?.regionId || "",
    subRegionId: settlement?.subRegionId || "",
    address: settlement?.address || "",
    latitude: settlement?.latitude?.toString() || "",
    longitude: settlement?.longitude?.toString() || "",
    arrivalDays: settlement?.arrivalDays || "",
    workingHours: settlement?.workingHours || "08:00-17:00",
    availableSlots: settlement?.availableSlots?.toString() || "8",
  });

  // Filter sub-regions by selected region
  const filteredSubRegions = subRegions.filter(sr => sr.regionId === formData.regionId);

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      if (!settlement) return;
      
      // Convert string numbers back to numbers
      const updateData = {
        ...data,
        latitude: data.latitude ? parseFloat(data.latitude) : null,
        longitude: data.longitude ? parseFloat(data.longitude) : null,
        availableSlots: parseInt(data.availableSlots),
      };
      
      return apiRequest(`/api/settlements/${settlement.id}`, {
        method: "PUT",
        body: JSON.stringify(updateData),
      });
    },
    onSuccess: () => {
      toast({
        title: "הצלחה",
        description: "פרטי היישוב עודכנו בהצלחה",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/settlements"] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "שגיאה",
        description: "שגיאה בעדכון פרטי היישוב",
        variant: "destructive",
      });
    },
  });

  const geocodeMutation = useMutation({
    mutationFn: async () => {
      if (!settlement || !formData.address) return;
      
      return apiRequest("/api/settlements/geocode", {
        method: "POST",
        body: JSON.stringify({
          settlementId: settlement.id,
          address: formData.address || `${formData.nameHebrew}, Israel`,
        }),
      });
    },
    onSuccess: (data: any) => {
      setFormData(prev => ({
        ...prev,
        latitude: data.coordinates.lat.toString(),
        longitude: data.coordinates.lng.toString(),
        address: data.settlement.address,
      }));
      toast({
        title: "הצלחה",
        description: "קואורדינטות נוספו בהצלחה",
      });
    },
    onError: (error: any) => {
      toast({
        title: "שגיאה",
        description: "לא ניתן למצוא קואורדינטות עבור הכתובת",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Reset sub-region when region changes
    if (field === 'regionId') {
      setFormData(prev => ({ ...prev, subRegionId: '' }));
    }
  };

  const handleGeocode = () => {
    geocodeMutation.mutate();
  };

  if (!settlement) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold">
            עריכת יישוב: {settlement.nameHebrew || settlement.name}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="nameHebrew">שם בעברית *</Label>
              <Input
                id="nameHebrew"
                value={formData.nameHebrew}
                onChange={(e) => handleInputChange('nameHebrew', e.target.value)}
                required
                data-testid="input-name-hebrew"
              />
            </div>

            <div>
              <Label htmlFor="name">שם באנגלית</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                data-testid="input-name-english"
              />
            </div>

            <div>
              <Label htmlFor="regionId">אזור *</Label>
              <Select value={formData.regionId} onValueChange={(value) => handleInputChange('regionId', value)}>
                <SelectTrigger data-testid="select-region">
                  <SelectValue placeholder="בחר אזור" />
                </SelectTrigger>
                <SelectContent>
                  {regions.map(region => (
                    <SelectItem key={region.id} value={region.id}>
                      {region.nameHebrew || region.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="subRegionId">תת-אזור *</Label>
              <Select value={formData.subRegionId} onValueChange={(value) => handleInputChange('subRegionId', value)}>
                <SelectTrigger data-testid="select-subregion">
                  <SelectValue placeholder="בחר תת-אזור" />
                </SelectTrigger>
                <SelectContent>
                  {filteredSubRegions.map(subRegion => (
                    <SelectItem key={subRegion.id} value={subRegion.id}>
                      <div className="flex items-center gap-2">
                        <div 
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: subRegion.color }}
                        ></div>
                        {subRegion.nameHebrew || subRegion.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="md:col-span-2">
              <Label htmlFor="address">כתובת</Label>
              <div className="flex gap-2">
                <Input
                  id="address"
                  value={formData.address}
                  onChange={(e) => handleInputChange('address', e.target.value)}
                  placeholder="כתובת מלאה ליישוב"
                  className="flex-1"
                  data-testid="input-address"
                />
                <Button
                  type="button"
                  onClick={handleGeocode}
                  disabled={geocodeMutation.isPending}
                  variant="outline"
                  data-testid="button-geocode"
                >
                  {geocodeMutation.isPending ? (
                    <i className="fas fa-spinner fa-spin"></i>
                  ) : (
                    <i className="fas fa-map-marker-alt"></i>
                  )}
                  מצא קואורדינטות
                </Button>
              </div>
            </div>

            <div>
              <Label htmlFor="latitude">קו רוחב (Latitude)</Label>
              <Input
                id="latitude"
                value={formData.latitude}
                onChange={(e) => handleInputChange('latitude', e.target.value)}
                placeholder="31.5"
                type="number"
                step="any"
                data-testid="input-latitude"
              />
            </div>

            <div>
              <Label htmlFor="longitude">קו אורך (Longitude)</Label>
              <Input
                id="longitude"
                value={formData.longitude}
                onChange={(e) => handleInputChange('longitude', e.target.value)}
                placeholder="34.75"
                type="number"
                step="any"
                data-testid="input-longitude"
              />
            </div>

            <div>
              <Label htmlFor="arrivalDays">ימי הגעה</Label>
              <Input
                id="arrivalDays"
                value={formData.arrivalDays}
                onChange={(e) => handleInputChange('arrivalDays', e.target.value)}
                placeholder="ראשון-חמישי"
                data-testid="input-arrival-days"
              />
            </div>

            <div>
              <Label htmlFor="workingHours">שעות עבודה</Label>
              <Input
                id="workingHours"
                value={formData.workingHours}
                onChange={(e) => handleInputChange('workingHours', e.target.value)}
                placeholder="08:00-17:00"
                data-testid="input-working-hours"
              />
            </div>

            <div>
              <Label htmlFor="availableSlots">מספר סלוטים זמינים</Label>
              <Input
                id="availableSlots"
                value={formData.availableSlots}
                onChange={(e) => handleInputChange('availableSlots', e.target.value)}
                type="number"
                min="1"
                data-testid="input-available-slots"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel">
              ביטול
            </Button>
            <Button 
              type="submit" 
              disabled={updateMutation.isPending}
              data-testid="button-save"
            >
              {updateMutation.isPending ? (
                <>
                  <i className="fas fa-spinner fa-spin mr-2"></i>
                  שומר...
                </>
              ) : (
                <>
                  <i className="fas fa-save mr-2"></i>
                  שמור שינויים
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}