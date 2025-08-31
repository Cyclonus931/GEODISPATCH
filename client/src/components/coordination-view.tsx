import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import SmartRecommendations from "@/components/smart-recommendations";
import { Settlement, FaultType } from "@shared/schema";

interface CoordinationForm {
  settlementId: string;
  faultTypeId: string;
  preferredDate: string;
  salesforceTicketNumber: string;
  notes: string;
  managerApproval: boolean;
}

export default function CoordinationView() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [form, setForm] = useState<CoordinationForm>({
    settlementId: '',
    faultTypeId: '',
    preferredDate: '',
    salesforceTicketNumber: '',
    notes: '',
    managerApproval: false,
  });

  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [showRecommendations, setShowRecommendations] = useState(false);

  const { data: settlements } = useQuery<Settlement[]>({
    queryKey: ['/api/settlements'],
  });

  const { data: faultTypes } = useQuery<FaultType[]>({
    queryKey: ['/api/fault-types'],
  });

  const recommendationMutation = useMutation({
    mutationFn: async (data: { settlementId: string; faultTypeId: string; preferredDate?: string }) => {
      const response = await apiRequest('POST', '/api/coordination/recommend', data);
      return response.json();
    },
    onSuccess: (data) => {
      setRecommendations(data.recommendations || []);
      setShowRecommendations(true);
      toast({
        title: "המלצות נוצרו בהצלחה",
        description: `נמצאו ${data.totalAvailable} טכנאים זמינים`,
      });
    },
    onError: (error) => {
      toast({
        title: "שגיאה בחיפוש טכנאים",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const appointmentMutation = useMutation({
    mutationFn: async (appointmentData: any) => {
      const response = await apiRequest('POST', '/api/appointments', appointmentData);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "תיאום נוצר בהצלחה",
        description: "הפגישה נקבעה ונוספה ליומן",
      });
      // Reset form
      setForm({
        settlementId: '',
        faultTypeId: '',
        preferredDate: '',
        notes: '',
        managerApproval: false,
      });
      setShowRecommendations(false);
      setRecommendations([]);
      // Refresh appointments
      queryClient.invalidateQueries({ queryKey: ['/api/appointments'] });
    },
    onError: (error) => {
      toast({
        title: "שגיאה ביצירת התיאום",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFindTechnicians = () => {
    if (!form.settlementId || !form.faultTypeId) {
      toast({
        title: "שדות חסרים", 
        description: "אנא בחר יישוב וסוג תקלה",
        variant: "destructive",
      });
      return;
    }

    recommendationMutation.mutate({
      settlementId: form.settlementId,
      faultTypeId: form.faultTypeId,
      preferredDate: form.preferredDate || undefined, // Allow empty preferred date
    });
  };

  const handleSelectTechnician = (contractor: any, timeSlot: string) => {
    const [startTime, endTime] = timeSlot.split('-');
    
    // Use the proposed date from contractor if available, otherwise use form date
    let appointmentDate = form.preferredDate;
    if (contractor.proposedDate) {
      appointmentDate = contractor.proposedDate;
    }
    
    // Validate date
    if (!appointmentDate || appointmentDate === 'Invalid Date') {
      toast({
        title: "שגיאה בתאריך",
        description: "תאריך התיאום לא תקין",
        variant: "destructive",
      });
      return;
    }
    
    appointmentMutation.mutate({
      settlementId: form.settlementId,
      contractorId: contractor.id,
      faultTypeId: form.faultTypeId,
      scheduledDate: new Date(appointmentDate).toISOString(),
      startTime,
      endTime,
      notes: form.notes,
      salesforceTicketNumber: form.salesforceTicketNumber,
      managerApproval: form.managerApproval,
      status: 'scheduled',
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      
      {/* Coordination Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center text-xl">
            <i className="fas fa-users-cog text-blue-600 mr-2"></i>
            תיאום טכנאי חדש
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">בחירת יישוב</label>
            <Select value={form.settlementId} onValueChange={(value) => setForm(prev => ({ ...prev, settlementId: value }))}>
              <SelectTrigger data-testid="select-settlement">
                <SelectValue placeholder="בחר יישוב" />
              </SelectTrigger>
              <SelectContent>
                {settlements?.map((settlement: any) => (
                  <SelectItem key={settlement.id} value={settlement.id}>
                    {settlement.nameHebrew || settlement.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">סוג פק"ע</label>
            <Select value={form.faultTypeId} onValueChange={(value) => setForm(prev => ({ ...prev, faultTypeId: value }))}>
              <SelectTrigger data-testid="select-fault-type">
                <SelectValue placeholder="בחר סוג פקע" />
              </SelectTrigger>
              <SelectContent>
                {faultTypes?.map((faultType: any) => (
                  <SelectItem key={faultType.id} value={faultType.id}>
                    {faultType.nameHebrew || faultType.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">מספר פניה ב-Salesforce</label>
            <Input
              type="number"
              placeholder="הזן מספר פניה"
              value={form.salesforceTicketNumber}
              onChange={(e) => setForm(prev => ({ ...prev, salesforceTicketNumber: e.target.value }))}
              data-testid="input-salesforce-ticket"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">תאריך מועדף (אופציונלי)</label>
            <Input
              type="date"
              value={form.preferredDate}
              onChange={(e) => setForm(prev => ({ ...prev, preferredDate: e.target.value }))}
              min={new Date().toISOString().split('T')[0]}
              data-testid="input-preferred-date"
            />
            <p className="text-xs text-gray-500 mt-1">השאר ריק למערכת תמצא את האפשרויות הטובות ביותר</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">הערות נוספות</label>
            <Textarea
              rows={3}
              placeholder="הערות או דרישות מיוחדות..."
              value={form.notes}
              onChange={(e) => setForm(prev => ({ ...prev, notes: e.target.value }))}
              data-testid="textarea-notes"
            />
          </div>

          {/* Manager Approval for Exceptions */}
          <div className="border border-orange-500 rounded-lg p-4 bg-orange-50">
            <div className="flex items-center gap-2 mb-2">
              <Checkbox
                id="manager-approval"
                checked={form.managerApproval}
                onCheckedChange={(checked) => setForm(prev => ({ ...prev, managerApproval: !!checked }))}
                data-testid="checkbox-manager-approval"
              />
              <label htmlFor="manager-approval" className="text-sm font-medium text-gray-700">
                דרוש אישור מנהל
              </label>
            </div>
            <p className="text-xs text-gray-600">
              יש לסמן במקרה של עבודה ביום שישי, שעות חריגות, או קבלן מחוץ לאזור
            </p>
          </div>

          <Button
            onClick={handleFindTechnicians}
            disabled={recommendationMutation.isPending}
            className="w-full bg-blue-600 hover:bg-blue-700 text-lg font-medium py-3"
            data-testid="button-find-technicians"
          >
            {recommendationMutation.isPending ? (
              <>
                <i className="fas fa-spinner fa-spin mr-2"></i>
                מחפש טכנאים...
              </>
            ) : (
              <>
                <i className="fas fa-search mr-2"></i>
                חפש טכנאים מתאימים
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Smart Recommendations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center text-xl">
            <i className="fas fa-brain text-green-600 mr-2"></i>
            המלצות חכמות
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!showRecommendations ? (
            <div className="text-center py-12 text-gray-500">
              <i className="fas fa-search text-4xl mb-4"></i>
              <p className="text-lg font-medium">חפש טכנאים מתאימים</p>
              <p className="text-sm">מלא את הטופס ולחץ על "חפש טכנאים מתאימים"</p>
            </div>
          ) : recommendations.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <i className="fas fa-exclamation-triangle text-4xl mb-4 text-orange-500"></i>
              <p className="text-lg font-medium">לא נמצאו טכנאים זמינים</p>
              <p className="text-sm">נסה תאריך אחר או הגדרות שונות</p>
            </div>
          ) : (
            <SmartRecommendations
              recommendations={recommendations}
              onSelectTechnician={handleSelectTechnician}
              isLoading={appointmentMutation.isPending}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
