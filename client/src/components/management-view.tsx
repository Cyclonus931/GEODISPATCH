import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Contractor, FaultType, Region } from "@shared/schema";
import SettlementsManagement from "@/components/settlements-management";
import FaultTypesExcelUpload from "@/components/fault-types-excel-upload";
import ContractorsExcelUpload from "@/components/contractors-excel-upload";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";


export default function ManagementView() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [contractorForm, setContractorForm] = useState({
    name: '',
    email: '',
    phone: '',
    regionId: '',
    priority: 'normal',
    workingHours: '08:00-17:00',
    faultTypes: [],
    contractorType: 'regular',
    availableSettlements: [] as string[],
    slotDuration: 120,
    slotsPerWeek: 2,
  });

  const [faultTypeForm, setFaultTypeForm] = useState({
    name: '',
    nameHebrew: '',
    durationMinutes: 60,
    slaDays: 1,
  });

  const [systemSettings, setSystemSettings] = useState({
    googleMapsApiKey: '',
    mapCenterLatitude: 31.7683,
    mapCenterLongitude: 35.2137,
    mapZoomLevel: 7,
  });

  const [showContractorDialog, setShowContractorDialog] = useState(false);
  const [showFaultTypeDialog, setShowFaultTypeDialog] = useState(false);
  const [editingFaultType, setEditingFaultType] = useState<any>(null);
  const [editingContractor, setEditingContractor] = useState<any>(null);

  // Only allow admin access
  if (user?.role !== 'admin') {
    return (
      <div className="text-center py-12">
        <i className="fas fa-lock text-6xl text-gray-400 mb-4"></i>
        <h2 className="text-2xl font-bold text-gray-700 mb-2">גישה מוגבלת</h2>
        <p className="text-gray-600">דף זה זמין למנהלי מערכת בלבד</p>
      </div>
    );
  }

  const { data: contractors = [] } = useQuery<Contractor[]>({
    queryKey: ['/api/contractors'],
  });

  const { data: faultTypes = [] } = useQuery<FaultType[]>({
    queryKey: ['/api/fault-types'],
  });

  const { data: regions = [] } = useQuery<Region[]>({
    queryKey: ['/api/regions'],
  });

  const { data: currentSettings } = useQuery({
    queryKey: ['/api/system-settings'],
  });

  // Update local state when data is fetched
  useEffect(() => {
    if (currentSettings && Object.keys(currentSettings).length > 0) {
      setSystemSettings(prev => ({ ...prev, ...currentSettings }));
    }
  }, [currentSettings]);

  const createContractorMutation = useMutation({
    mutationFn: async (data: any) => {
      const url = editingContractor ? `/api/contractors/${editingContractor.id}` : '/api/contractors';
      const method = editingContractor ? 'PUT' : 'POST';
      const response = await apiRequest(method, url, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/contractors'] });
      setShowContractorDialog(false);
      setContractorForm({
        name: '',
        email: '',
        phone: '',
        regionId: '',
        priority: 'normal',
        workingHours: '08:00-17:00',
        faultTypes: [],
        contractorType: 'regular',
        availableSettlements: [],
        slotDuration: 120,
        slotsPerWeek: 2,
      });
      setEditingContractor(null);
      toast({
        title: "הצלחה",
        description: editingContractor ? "קבלן עודכן בהצלחה" : "קבלן נוסף בהצלחה",
      });
    },
    onError: (error) => {
      toast({
        title: "שגיאה",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteContractorMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest('DELETE', `/api/contractors/${id}`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/contractors'] });
      toast({
        title: "קבלן הוסר בהצלחה",
        description: "הקבלן הוסר מהמערכת",
      });
    },
    onError: (error) => {
      toast({
        title: "שגיאה בהסרת קבלן",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const createFaultTypeMutation = useMutation({
    mutationFn: async (faultTypeData: any) => {
      const url = editingFaultType ? `/api/fault-types/${editingFaultType.id}` : '/api/fault-types';
      const method = editingFaultType ? 'PUT' : 'POST';
      const response = await apiRequest(method, url, faultTypeData);
      if (!response.ok) {
        throw new Error(await response.text());
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/fault-types'] });
      setFaultTypeForm({ name: '', nameHebrew: '', durationMinutes: 60, slaDays: 1 });
      setEditingFaultType(null);
      setShowFaultTypeDialog(false);
      toast({ title: "הצלחה", description: editingFaultType ? "סוג פק\"ע עודכן בהצלחה" : "סוג פק\"ע נוצר בהצלחה" });
    },
    onError: (error: any) => {
      toast({ title: "שגיאה", description: error.message, variant: "destructive" });
    },
  });

  const deleteFaultTypeMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest('DELETE', `/api/fault-types/${id}`);
      if (!response.ok) {
        throw new Error(await response.text());
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/fault-types'] });
      toast({ title: "הצלחה", description: "סוג פק\"ע נמחק בהצלחה" });
    },
    onError: (error: any) => {
      toast({ title: "שגיאה", description: error.message, variant: "destructive" });
    },
  });

  const handleEditFaultType = (faultType: any) => {
    setEditingFaultType(faultType);
    setFaultTypeForm({
      name: faultType.name || '',
      nameHebrew: faultType.nameHebrew || '',
      durationMinutes: faultType.durationMinutes || 60,
      slaDays: faultType.slaDays || 1,
    });
    setShowFaultTypeDialog(true);
  };

  const handleCloseFaultTypeDialog = () => {
    setShowFaultTypeDialog(false);
    setEditingFaultType(null);
    setFaultTypeForm({
      name: '',
      nameHebrew: '',
      durationMinutes: 60,
      slaDays: 1,
    });
  };

  const handleDeleteFaultType = (id: string) => {
    deleteFaultTypeMutation.mutate(id);
  };

  const handleEditContractor = (contractor: any) => {
    setEditingContractor(contractor);
    setContractorForm({
      name: contractor.name || '',
      email: contractor.email || '',
      phone: contractor.phone || '',
      regionId: contractor.regionId || '',
      priority: contractor.priority || 'normal',
      workingHours: contractor.workingHours || '08:00-17:00',
      faultTypes: contractor.faultTypes || [],
      contractorType: contractor.contractorType || 'regular',
      availableSettlements: contractor.availableSettlements || [],
      slotDuration: contractor.slotDuration || 120,
      slotsPerWeek: contractor.slotsPerWeek || 2,
    });
    setShowContractorDialog(true);
  };

  const handleCloseContractorDialog = () => {
    setShowContractorDialog(false);
    setEditingContractor(null);
    setContractorForm({
      name: '',
      email: '',
      phone: '',
      regionId: '',
      priority: 'normal',
      workingHours: '08:00-17:00',
      faultTypes: [],
      contractorType: 'regular',
      availableSettlements: [],
      slotDuration: 120,
      slotsPerWeek: 2,
    });
  };


  const systemSettingsMutation = useMutation({
    mutationFn: async (settings: any) => {
      const response = await apiRequest('PUT', '/api/system-settings', settings);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "הצלחה",
        description: "הגדרות המערכת עודכנו בהצלחה",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/system-settings'] });
    },
    onError: () => {
      toast({
        title: "שגיאה",
        description: "נכשל בעדכון הגדרות המערכת",
        variant: "destructive",
      });
    },
  });

  const handleExportData = (type: 'contractors' | 'fault-types' | 'settlements') => {
    let csvData: string;
    let headers: string;
    let fileName: string;

    switch (type) {
      case 'contractors':
        headers = 'שם,דוא"ל,טלפון,אזור,עדיפות,שעות עבודה,סוגי פקעים';
        csvData = contractors.map((contractor: any) => {
          const region = regions.find(r => r.id === contractor.regionId);
          return `${contractor.name},${contractor.email || ''},${contractor.phone || ''},${region?.nameHebrew || ''},${getPriorityLabel(contractor.priority)},${contractor.workingHours || ''},${contractor.faultTypes?.length || 0} סוגי פקעים`;
        }).join('\n');
        fileName = 'קבלנים-ייצוא.csv';
        break;

      case 'fault-types':
        headers = 'שם בעברית,משך בדקות,SLA בימים,תאריך יצירה';
        csvData = faultTypes.map((faultType: any) => {
          const createdDate = new Date(faultType.createdAt).toLocaleDateString('he-IL');
          return `${faultType.nameHebrew || faultType.name},${faultType.durationMinutes},${faultType.slaDays},${createdDate}`;
        }).join('\n');
        fileName = 'סוגי-פקעות-ייצוא.csv';
        break;

      case 'settlements':
        // Fetch settlements data
        fetch('/api/settlements', { credentials: "include" })
          .then(res => res.json())
          .then(settlements => {
            headers = 'שם יישוב,כתובת,אזור,תת-אזור,קואורדינטות,ימי הגעה,שעות עבודה,מספר סלוטים';
            csvData = settlements.map((settlement: any) => {
              const region = regions.find(r => r.id === settlement.regionId);
              return `${settlement.nameHebrew || settlement.name},${settlement.address || ''},${region?.nameHebrew || ''},${settlement.subRegionName || ''},${settlement.latitude && settlement.longitude ? `${settlement.latitude},${settlement.longitude}` : ''},${settlement.arrivalDays || ''},${settlement.workingHours || ''},${settlement.availableSlots || ''}`;
            }).join('\n');
            fileName = 'יישובים-ייצוא.csv';
            
            const blob = new Blob([`\uFEFF${headers}\n${csvData}`], { type: 'text/csv;charset=utf-8' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            a.click();
            window.URL.revokeObjectURL(url);

            toast({
              title: "נתונים יוצאו בהצלחה",
              description: `קובץ ${fileName} הורד למחשב`,
            });
          });
        return;
    }

    const blob = new Blob([`\uFEFF${headers}\n${csvData}`], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: "נתונים יוצאו בהצלחה",
      description: `קובץ ${fileName} הורד למחשב`,
    });
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'low': return 'bg-gray-100 text-gray-800';
      default: return 'bg-green-100 text-green-800';
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case 'high': return 'גבוהה';
      case 'low': return 'נמוכה';
      default: return 'רגילה';
    }
  };

  return (
    <div className="container mx-auto px-4 py-6">
      <Tabs defaultValue="management" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="management">ניהול נתונים</TabsTrigger>
          <TabsTrigger value="priorities">מטריצת עדיפויות</TabsTrigger>
        </TabsList>

        <TabsContent value="management">
          <div className="space-y-6">
            {/* Page Header */}
            <div className="mb-6">
              <h1 className="text-2xl font-bold text-gray-900 mb-2">ניהול מערכת</h1>
              <p className="text-gray-600">ניהול קבלנים, יישובים, סוגי פקעים והגדרות מערכת</p>
            </div>

            {/* Settlements Management Section */}
            <SettlementsManagement />

            {/* Rest of Management Components */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

      {/* Contractor Management */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center text-xl">
              <i className="fas fa-users text-blue-600 mr-2"></i>
              ניהול קבלנים
            </CardTitle>
            <Dialog open={showContractorDialog} onOpenChange={setShowContractorDialog}>
              <DialogTrigger asChild>
                <Button 
                  className="bg-blue-600 hover:bg-blue-700" 
                  data-testid="button-add-contractor"
                  onClick={() => setShowContractorDialog(true)}
                >
                  <i className="fas fa-plus mr-2"></i>
                  הוסף קבלן
                </Button>
              </DialogTrigger>
              <DialogContent dir="rtl">
                <DialogHeader>
                  <DialogTitle>{editingContractor ? 'עריכת קבלן' : 'הוספת קבלן חדש'}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="contractor-name">שם הקבלן</Label>
                    <Input
                      id="contractor-name"
                      value={contractorForm.name}
                      onChange={(e) => setContractorForm(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="הקלד שם מלא"
                      data-testid="input-contractor-name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="contractor-email">דוא\"ל</Label>
                    <Input
                      id="contractor-email"
                      type="email"
                      value={contractorForm.email}
                      onChange={(e) => setContractorForm(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="example@email.com"
                      data-testid="input-contractor-email"
                    />
                  </div>
                  <div>
                    <Label htmlFor="contractor-phone">טלפון</Label>
                    <Input
                      id="contractor-phone"
                      value={contractorForm.phone}
                      onChange={(e) => setContractorForm(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="050-1234567"
                      data-testid="input-contractor-phone"
                    />
                  </div>
                  <div>
                    <Label htmlFor="contractor-region">אזור</Label>
                    <Select value={contractorForm.regionId} onValueChange={(value) => setContractorForm(prev => ({ ...prev, regionId: value }))}>
                      <SelectTrigger data-testid="select-contractor-region">
                        <SelectValue placeholder="בחר אזור" />
                      </SelectTrigger>
                      <SelectContent>
                        {regions.map((region: any) => (
                          <SelectItem key={region.id} value={region.id}>
                            {region.nameHebrew}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="contractor-priority">עדיפות</Label>
                    <Select value={contractorForm.priority} onValueChange={(value) => setContractorForm(prev => ({ ...prev, priority: value }))}>
                      <SelectTrigger data-testid="select-contractor-priority">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">נמוכה</SelectItem>
                        <SelectItem value="normal">רגילה</SelectItem>
                        <SelectItem value="high">גבוהה</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label htmlFor="contractor-type">סוג קבלן</Label>
                    <Select value={contractorForm.contractorType} onValueChange={(value) => setContractorForm(prev => ({ ...prev, contractorType: value }))}>
                      <SelectTrigger data-testid="select-contractor-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="regular">קבלן רגיל</SelectItem>
                        <SelectItem value="nextcom">נקסטקום</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {contractorForm.contractorType === 'regular' && (
                    <>
                      <div>
                        <Label htmlFor="working-hours">שעות עבודה</Label>
                        <Input
                          id="working-hours"
                          value={contractorForm.workingHours}
                          onChange={(e) => setContractorForm(prev => ({ ...prev, workingHours: e.target.value }))}
                          placeholder="08:00-18:00"
                          data-testid="input-working-hours"
                        />
                      </div>
                      <div>
                        <Label htmlFor="fault-types">סוגי פקעים שהקבלן יכול לבצע</Label>
                        <Select value="" onValueChange={(value) => {
                          const currentTypes = contractorForm.faultTypes || [];
                          if (!currentTypes.includes(value)) {
                            setContractorForm(prev => ({ ...prev, faultTypes: [...currentTypes, value] }));
                          }
                        }}>
                          <SelectTrigger data-testid="select-fault-types">
                            <SelectValue placeholder="בחר סוגי פקעים" />
                          </SelectTrigger>
                          <SelectContent>
                            {faultTypes.map((type: any) => (
                              <SelectItem key={type.id} value={type.id}>
                                {type.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {contractorForm.faultTypes && contractorForm.faultTypes.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {contractorForm.faultTypes.map((typeId) => {
                              const type = faultTypes.find((t: any) => t.id === typeId);
                              return type ? (
                                <Badge key={typeId} variant="secondary" className="text-xs">
                                  {type.name}
                                  <button
                                    onClick={() => {
                                      const newTypes = contractorForm.faultTypes?.filter(t => t !== typeId) || [];
                                      setContractorForm(prev => ({ ...prev, faultTypes: newTypes }));
                                    }}
                                    className="ml-1 hover:text-red-600"
                                  >
                                    ×
                                  </button>
                                </Badge>
                              ) : null;
                            })}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {contractorForm.contractorType === 'nextcom' && (
                    <>
                      <div>
                        <Label htmlFor="slot-duration">משך סלוט (דקות)</Label>
                        <Select value={contractorForm.slotDuration.toString()} onValueChange={(value) => setContractorForm(prev => ({ ...prev, slotDuration: parseInt(value) }))}>
                          <SelectTrigger data-testid="select-slot-duration">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="120">2 שעות</SelectItem>
                            <SelectItem value="180">3 שעות</SelectItem>
                            <SelectItem value="240">4 שעות</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="slots-per-week">מספר סלוטים בשבוע</Label>
                        <Input
                          id="slots-per-week"
                          type="number"
                          value={contractorForm.slotsPerWeek}
                          onChange={(e) => setContractorForm(prev => ({ ...prev, slotsPerWeek: parseInt(e.target.value) }))}
                          placeholder="2"
                          min="1"
                          max="7"
                          data-testid="input-slots-per-week"
                        />
                      </div>
                      <div>
                        <Label htmlFor="available-settlements">יישובים זמינים (מופרדים בפסיק)</Label>
                        <Textarea
                          id="available-settlements"
                          value={contractorForm.availableSettlements.join(', ')}
                          onChange={(e) => setContractorForm(prev => ({ 
                            ...prev, 
                            availableSettlements: e.target.value.split(',').map(s => s.trim()).filter(Boolean)
                          }))}
                          placeholder="אדרת, אל רום, אפיק"
                          data-testid="textarea-available-settlements"
                          rows={3}
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          רשום שמות יישובים מופרדים בפסיק. לדוגמה: אדרת, אל רום, אפיק
                        </p>
                      </div>
                    </>
                  )}
                  <Button
                    onClick={() => createContractorMutation.mutate(contractorForm)}
                    disabled={createContractorMutation.isPending}
                    className="w-full"
                    data-testid="button-submit-contractor"
                  >
                    {createContractorMutation.isPending ? 'שומר...' : (editingContractor ? 'עדכן קבלן' : 'שמור קבלן')}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {/* Excel Upload for Contractors */}
          <div className="mb-6">
            <h3 className="text-lg font-medium mb-3">העלאת קובץ Excel - קבלנים</h3>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <h4 className="text-sm font-medium text-blue-800 mb-2">מבנה קובץ פשוט:</h4>
              <div className="text-xs text-blue-700 space-y-2">
                <div>
                  <p className="font-semibold">🔸 גיליון לכל קבלן:</p>
                  <p className="mr-3">עמודות: שם יישוב, אזור + שעות עבודה בתאים נפרדים (כמו 08:00-14:00)</p>
                </div>
                <div>
                  <p className="font-semibold">🔸 פרטי קבלן:</p>
                  <p className="mr-3 text-green-700">שם, טלפון, מייל ועדיפויות ניתן לערוך ידנית בתוך היישום!</p>
                </div>
                <div>
                  <p className="font-semibold">🔸 חשוב:</p>
                  <p className="mr-3 text-red-700">השעות בפורמט HH:MM-HH:MM בתאים הנפרדים</p>
                </div>
              </div>
            </div>
            <ContractorsExcelUpload onUploadComplete={() => queryClient.invalidateQueries({ queryKey: ['/api/contractors'] })} />
          </div>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">סה"כ קבלנים פעילים</span>
              <Badge variant="secondary" className="text-lg px-3 py-1">
                {contractors.length}
              </Badge>
            </div>

            {/* Contractor List */}
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {contractors.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <i className="fas fa-users text-4xl mb-4"></i>
                  <p>אין קבלנים במערכת</p>
                </div>
              ) : (
                contractors.map((contractor: any) => (
                  <div key={contractor.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
                        {contractor.name[0]}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{contractor.name}</p>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className={getPriorityColor(contractor.priority)}>
                            {getPriorityLabel(contractor.priority)}
                          </Badge>
                          <span className="text-sm text-gray-600">{contractor.email}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEditContractor(contractor)}
                        data-testid={`button-edit-contractor-${contractor.id}`}
                        className="text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                      >
                        ✏️ עריכה
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteContractorMutation.mutate(contractor.id)}
                        disabled={deleteContractorMutation.isPending}
                        data-testid={`button-delete-contractor-${contractor.id}`}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        🗑️ מחיקה
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Fault Types Management */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center text-xl">
              <i className="fas fa-tools text-green-600 mr-2"></i>
              ניהול סוגי פק"עות
            </CardTitle>
            <Dialog open={showFaultTypeDialog} onOpenChange={setShowFaultTypeDialog}>
              <DialogTrigger asChild>
                <Button 
                  className="bg-green-600 hover:bg-green-700" 
                  data-testid="button-add-fault-type"
                  onClick={() => setShowFaultTypeDialog(true)}
                >
                  <i className="fas fa-plus mr-2"></i>
                  הוסף סוג פק"ע
                </Button>
              </DialogTrigger>
              <DialogContent dir="rtl">
                <DialogHeader>
                  <DialogTitle>{editingFaultType ? 'עריכת סוג פק"ע' : 'הוספת סוג פק"ע חדש'}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="fault-name-hebrew">שם בעברית</Label>
                    <Input
                      id="fault-name-hebrew"
                      value={faultTypeForm.nameHebrew}
                      onChange={(e) => setFaultTypeForm(prev => ({ ...prev, nameHebrew: e.target.value }))}
                      placeholder="הקלד שם בעברית"
                      data-testid="input-fault-name-hebrew"
                    />
                  </div>
                  <div>
                    <Label htmlFor="fault-name-english">שם באנגלית</Label>
                    <Input
                      id="fault-name-english"
                      value={faultTypeForm.name}
                      onChange={(e) => setFaultTypeForm(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter English name"
                      data-testid="input-fault-name-english"
                    />
                  </div>
                  <div>
                    <Label htmlFor="fault-duration">משך בדקות</Label>
                    <Input
                      id="fault-duration"
                      type="number"
                      value={faultTypeForm.durationMinutes}
                      onChange={(e) => setFaultTypeForm(prev => ({ ...prev, durationMinutes: parseInt(e.target.value) }))}
                      data-testid="input-fault-duration"
                    />
                  </div>
                  <div>
                    <Label htmlFor="fault-sla">SLA (ימי עסקים)</Label>
                    <Input
                      id="fault-sla"
                      type="number"
                      value={faultTypeForm.slaDays}
                      onChange={(e) => setFaultTypeForm(prev => ({ ...prev, slaDays: parseInt(e.target.value) }))}
                      data-testid="input-fault-sla"
                    />
                  </div>
                  <Button
                    onClick={() => createFaultTypeMutation.mutate(faultTypeForm)}
                    disabled={createFaultTypeMutation.isPending}
                    className="w-full"
                    data-testid="button-submit-fault-type"
                  >
                    {createFaultTypeMutation.isPending ? 'שומר...' : (editingFaultType ? 'עדכן סוג פק"ע' : 'שמור סוג פק"ע')}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {/* Excel Upload for Fault Types */}
          <div className="mb-6">
            <h3 className="text-lg font-medium mb-3">העלאת קובץ Excel - סוגי פק"עות</h3>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
              <h4 className="text-sm font-medium text-blue-800 mb-2">פורמט קובץ נדרש:</h4>
              <div className="text-xs text-blue-700 space-y-1">
                <p>עמודות נדרשות: <strong>סוג פק"ע</strong> (או Name), <strong>משך בדקות</strong> (או Duration), <strong>SLA ימים</strong> (או SLA)</p>
                <p>דוגמה: תקלת אינטרנט | 60 | 1</p>
              </div>
            </div>
            <FaultTypesExcelUpload onUploadComplete={() => queryClient.invalidateQueries({ queryKey: ['/api/fault-types'] })} />
          </div>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">סה"כ סוגי פק"עות</span>
              <Badge variant="secondary" className="text-lg px-3 py-1">
                {faultTypes.length}
              </Badge>
            </div>

            {/* Fault Types List */}
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {faultTypes.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <i className="fas fa-tools text-4xl mb-4"></i>
                  <p>אין סוגי פק"עות במערכת</p>
                </div>
              ) : (
                faultTypes.map((faultType: any) => (
                  <div key={faultType.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                    <div>
                      <p className="font-medium text-gray-900">{faultType.nameHebrew || faultType.name}</p>
                      <div className="flex gap-4 text-sm text-gray-600 mt-1">
                        <span>{faultType.durationMinutes} דקות</span>
                        <span>SLA: {faultType.slaDays} ימים</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEditFaultType(faultType)}
                        data-testid={`button-edit-fault-type-${faultType.id}`}
                        className="text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                      >
                        ✏️ עריכה
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteFaultType(faultType.id)}
                        disabled={deleteFaultTypeMutation.isPending}
                        data-testid={`button-delete-fault-type-${faultType.id}`}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        🗑️ מחיקה
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* System Settings */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center text-xl">
            <i className="fas fa-cog text-orange-600 mr-2"></i>
            הגדרות מערכת
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* General Settings */}
            <div className="space-y-4">
              <h4 className="font-medium text-gray-800 border-b pb-2">הגדרות כלליות</h4>

              <div>
                <Label htmlFor="google-maps-api-key">מפתח Google Maps API</Label>
                <Input
                  id="google-maps-api-key"
                  type="password"
                  value={systemSettings.googleMapsApiKey}
                  onChange={(e) => setSystemSettings(prev => ({ ...prev, googleMapsApiKey: e.target.value }))}
                  placeholder="הזן מפתח API"
                  data-testid="input-google-maps-api-key"
                />
                <p className="text-xs text-gray-500 mt-1">נדרש לפונקציונליות המפה וחישוב מרחקים</p>
              </div>

              <div>
                <Label htmlFor="map-center-lat">מרכז מפה - קו רוחב</Label>
                <Input
                  id="map-center-lat"
                  type="number"
                  step="0.000001"
                  value={systemSettings.mapCenterLatitude}
                  onChange={(e) => setSystemSettings(prev => ({ ...prev, mapCenterLatitude: parseFloat(e.target.value) }))}
                  data-testid="input-map-center-lat"
                />
              </div>

              <div>
                <Label htmlFor="map-center-lng">מרכז מפה - קו אורך</Label>
                <Input
                  id="map-center-lng"
                  type="number"
                  step="0.000001"
                  value={systemSettings.mapCenterLongitude}
                  onChange={(e) => setSystemSettings(prev => ({ ...prev, mapCenterLongitude: parseFloat(e.target.value) }))}
                  data-testid="input-map-center-lng"
                />
              </div>

              <div>
                <Label htmlFor="map-zoom">רמת זום ברירת מחדל</Label>
                <Input
                  id="map-zoom"
                  type="number"
                  min="1"
                  max="20"
                  value={systemSettings.mapZoomLevel}
                  onChange={(e) => setSystemSettings(prev => ({ ...prev, mapZoomLevel: parseInt(e.target.value) }))}
                  data-testid="input-map-zoom"
                />
              </div>
            </div>

            {/* Data Management */}
            <div className="space-y-4">
              <h4 className="font-medium text-gray-800 border-b pb-2">ניהול נתונים</h4>

              <div className="space-y-2">
                <Button
                  onClick={() => handleExportData('contractors')}
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  data-testid="button-export-contractors"
                >
                  <i className="fas fa-users mr-2"></i>
                  ייצוא קבלנים
                </Button>

                <Button
                  onClick={() => handleExportData('fault-types')}
                  className="w-full bg-green-600 hover:bg-green-700"
                  data-testid="button-export-fault-types"
                >
                  <i className="fas fa-tools mr-2"></i>
                  ייצוא סוגי פק"עות
                </Button>

                <Button
                  onClick={() => handleExportData('settlements')}
                  className="w-full bg-purple-600 hover:bg-purple-700"
                  data-testid="button-export-settlements"
                >
                  <i className="fas fa-map-marker-alt mr-2"></i>
                  ייצוא יישובים
                </Button>
              </div>

              <Button
                variant="outline"
                className="w-full border-orange-500 text-orange-600 hover:bg-orange-50"
                data-testid="button-backup-data"
              >
                <i className="fas fa-save mr-2"></i>
                גיבוי נתונים
              </Button>

              <Button
                variant="destructive"
                className="w-full"
                data-testid="button-reset-data"
              >
                <i className="fas fa-trash mr-2"></i>
                איפוס נתונים
              </Button>

              <div className="text-xs text-gray-500 mt-2 space-y-1">
                <p>גיבוי אחרון: {new Date().toLocaleDateString('he-IL')} {new Date().toLocaleTimeString('he-IL')}</p>
                <p>גודל בסיס נתונים: 2.4 MB</p>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t">
            <Button
              onClick={() => systemSettingsMutation.mutate(systemSettings)}
              disabled={systemSettingsMutation.isPending}
              className="bg-green-600 hover:bg-green-700"
              data-testid="button-save-settings"
            >
              <i className="fas fa-check mr-2"></i>
              {systemSettingsMutation.isPending ? 'שומר...' : 'שמור הגדרות'}
            </Button>
          </div>
        </CardContent>
      </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="priorities" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center text-xl">
                <i className="fas fa-star text-orange-600 mr-2"></i>
                עדיפויות קבלנים
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
                <i className="fas fa-info-circle text-blue-600 text-2xl mb-2"></i>
                <h3 className="text-lg font-semibold text-blue-800 mb-2">
                  עדיפויות קבלנים מנוהלות במסך העריכה
                </h3>
                <p className="text-blue-700 mb-4">
                  לביצוע שינוי בעדיפות קבלן, יש ללחוץ על "ערוך" בכרטיס הקבלן בטאב "קבלנים"
                </p>
                <p className="text-sm text-blue-600">
                  העדיפויות משמשות לחישוב ההצעות האוטומטיות לתיאום ביקורי שירות
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}