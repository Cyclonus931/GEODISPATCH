import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { Settlement, Region, SubRegion } from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";

interface SettlementEditModalProps {
  settlement: Settlement | null;
  regions: Region[];
  subRegions: SubRegion[];
  isOpen: boolean;
  onClose: () => void;
}

const WORK_DAYS = [
  { id: 'sunday', label: 'א', value: 'ראשון' },
  { id: 'monday', label: 'ב', value: 'שני' },
  { id: 'tuesday', label: 'ג', value: 'שלישי' },
  { id: 'wednesday', label: 'ד', value: 'רביעי' },
  { id: 'thursday', label: 'ה', value: 'חמישי' },
  { id: 'friday', label: 'ו', value: 'שישי' },
  { id: 'saturday', label: 'ש', value: 'שבת' },
];

const WORK_HOURS_OPTIONS = [
  "06:00-14:00",
  "07:00-15:00",
  "08:00-16:00",
  "08:00-17:00",
  "08:00-18:00",
  "09:00-17:00",
  "10:00-18:00",
  "מותאם אישית"
];

interface SettlementFormData {
  name: string;
  nameHebrew: string;
  regionId: string;
  subRegionId: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  arrivalDays: string;
  workingHours: string;
  availableSlots?: number;
  customWorkingHours?: string;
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

  const [formData, setFormData] = useState<SettlementFormData>({
    name: settlement?.name || "",
    nameHebrew: settlement?.nameHebrew || "",
    regionId: settlement?.regionId || "",
    subRegionId: settlement?.subRegionId || "",
    address: settlement?.address || "",
    latitude: settlement?.latitude ?? null,
    longitude: settlement?.longitude ?? null,
    arrivalDays: settlement?.arrivalDays || "",
    workingHours: settlement?.workingHours || "08:00-18:00",
    availableSlots: settlement?.availableSlots || 8,
    customWorkingHours: "",
  });

  const [selectedWorkDays, setSelectedWorkDays] = useState<string[]>([]);

  // Parse existing arrival days and set initial form data
  useEffect(() => {
    if (settlement) {
      setFormData({
        name: settlement.name || '',
        nameHebrew: settlement.nameHebrew || '',
        regionId: settlement.regionId || '',
        subRegionId: settlement.subRegionId || '',
        address: settlement.address || '',
        latitude: settlement.latitude ?? null,
        longitude: settlement.longitude ?? null,
        arrivalDays: settlement.arrivalDays || '',
        workingHours: settlement.workingHours || '08:00-18:00',
        availableSlots: settlement.availableSlots || 8,
        customWorkingHours: settlement.workingHours === "מותאם אישית" ? "" : settlement.workingHours || "",
      });
      if (settlement.arrivalDays) {
        const days = settlement.arrivalDays.split(',').map(d => d.trim());
        setSelectedWorkDays(days);
      } else {
        setSelectedWorkDays(['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי']);
      }
    } else {
      setFormData({
        name: '',
        nameHebrew: '',
        regionId: '',
        subRegionId: '',
        address: '',
        latitude: null,
        longitude: null,
        arrivalDays: '',
        workingHours: '08:00-18:00',
        availableSlots: 8,
        customWorkingHours: "",
      });
      setSelectedWorkDays(['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי']);
    }
  }, [settlement]);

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
      };

      return apiRequest("PUT", `/api/settlements/${settlement.id}`, updateData);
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

      return apiRequest("POST", "/api/settlements/geocode", {
        settlementId: settlement.id,
        address: formData.address || `${formData.nameHebrew}, Israel`,
      });
    },
    onSuccess: (data: any) => {
      setFormData(prev => ({
        ...prev,
        latitude: data.coordinates.lat.toFixed(6).toString(),
        longitude: data.coordinates.lng.toFixed(6).toString(),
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!settlement) return;

    try {
      const workingHours = formData.workingHours === "מותאם אישית"
        ? formData.customWorkingHours
        : formData.workingHours;

      const updateData = {
        ...formData,
        latitude: formData.latitude ? parseFloat(formData.latitude.toString()) : null,
        longitude: formData.longitude ? parseFloat(formData.longitude.toString()) : null,
        arrivalDays: selectedWorkDays.join(', '),
        workingHours: workingHours,
      };

      // Remove fields we don't want to send
      const { availableSlots, customWorkingHours, ...cleanUpdateData } = updateData;

      const response = await fetch(`/api/settlements/${settlement.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(cleanUpdateData),
      });

      if (!response.ok) throw new Error('Failed to update settlement');

      await queryClient.invalidateQueries({ queryKey: ['/api/settlements'] });

      toast({
        title: "היישוב עודכן בהצלחה",
        description: "השינויים נשמרו במערכת",
      });

      onClose();
    } catch (error) {
      toast({
        title: "שגיאה בעדכון היישוב",
        description: "אנא נסה שוב",
        variant: "destructive",
      });
    }
  };

  const handleInputChange = (field: keyof SettlementFormData, value: string | number | null) => {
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

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="latitude">קו רוחב (Latitude)</Label>
                <Input
                  id="latitude"
                  name="latitude"
                  type="number"
                  step="0.000001"
                  value={formData.latitude === null ? '' : formData.latitude}
                  onChange={(e) => handleInputChange('latitude', e.target.value ? parseFloat(e.target.value) : null)}
                  placeholder="31.500000"
                  data-testid="input-latitude"
                />
              </div>
              <div>
                <Label htmlFor="longitude">קו אורך (Longitude)</Label>
                <Input
                  id="longitude"
                  name="longitude"
                  type="number"
                  step="0.000001"
                  value={formData.longitude === null ? '' : formData.longitude}
                  onChange={(e) => handleInputChange('longitude', e.target.value ? parseFloat(e.target.value) : null)}
                  placeholder="34.750000"
                  data-testid="input-longitude"
                />
              </div>
            </div>

            <div>
              <Label>ימי עבודה</Label>
              <div className="grid grid-cols-7 gap-2 mt-2">
                {WORK_DAYS.map((day) => (
                  <div key={day.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={day.id}
                      checked={selectedWorkDays.includes(day.value)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setSelectedWorkDays(prev => [...prev, day.value]);
                        } else {
                          setSelectedWorkDays(prev => prev.filter(d => d !== day.value));
                        }
                      }}
                    />
                    <Label htmlFor={day.id} className="text-sm font-medium">
                      {day.label}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <Label htmlFor="workingHours">שעות עבודה</Label>
              <Select
                value={formData.workingHours}
                onValueChange={(value) => {
                  handleInputChange('workingHours', value);
                  if (value !== "מותאם אישית") {
                    setFormData(prev => ({ ...prev, customWorkingHours: "" }));
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="בחר שעות עבודה" />
                </SelectTrigger>
                <SelectContent>
                  {WORK_HOURS_OPTIONS.map((hours) => (
                    <SelectItem key={hours} value={hours}>
                      {hours}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {formData.workingHours === "מותאם אישית" && (
                <Input
                  className="mt-2"
                  value={formData.customWorkingHours}
                  onChange={(e) => setFormData(prev => ({ ...prev, customWorkingHours: e.target.value }))}
                  placeholder="08:30-16:30"
                />
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel">
              ביטול
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending || geocodeMutation.isPending}
              data-testid="button-save"
            >
              {updateMutation.isPending || geocodeMutation.isPending ? (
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