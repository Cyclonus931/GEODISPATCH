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
import { FileSpreadsheet } from "lucide-react"; // Using FileSpreadsheet icon for Excel files

// Placeholder for the new component that will handle Excel uploads for fault types
// In a real scenario, this component would be in its own file (e.g., components/FaultTypesExcelUpload.tsx)
// and imported above. For this example, we'll define it inline.
const FaultTypesExcelUpload = ({ onUploadComplete }: { onUploadComplete: () => void }) => {
  const [file, setFile] = useState<File | null>(null);
  const { toast } = useToast();

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await apiRequest('POST', '/api/fault-types/upload-excel', formData);
      if (!response.ok) {
        throw new Error(await response.text());
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "העלאת קבצים הצליחה",
        description: "סוגי הפקעות עודכנו בהצלחה מקובץ האקסל.",
      });
      setFile(null); // Clear the selected file
      onUploadComplete(); // Invalidate queries or refresh data
    },
    onError: (error: any) => {
      toast({
        title: "שגיאה בהעלאת קבצים",
        description: error.message || "נא לנסות שוב",
        variant: "destructive",
      });
    },
  });

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
    }
  };

  const handleUpload = () => {
    if (!file) {
      toast({
        title: "שגיאה",
        description: "בחר קובץ להעלאה",
        variant: "destructive",
      });
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    uploadMutation.mutate(formData);
  };

  return (
    <div className="flex items-center space-x-4 p-4 border border-dashed border-gray-300 rounded-md bg-gray-50">
      <Input
        type="file"
        accept=".xlsx, .xls"
        onChange={handleFileChange}
        className="file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700"
      />
      <Button
        onClick={handleUpload}
        disabled={!file || uploadMutation.isPending}
        className="bg-blue-600 hover:bg-blue-700"
      >
        {uploadMutation.isPending ? 'מעלה...' : (
          <>
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            העלאת אקסל
          </>
        )}
      </Button>
      {file && <span className="text-sm text-gray-700">{file.name}</span>}
    </div>
  );
};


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
    maxTravelMinutes: 40,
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
      const response = await apiRequest('POST', '/api/contractors', data);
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
        maxTravelMinutes: 40,
      });
      toast({
        title: "קבלן נוסף בהצלחה",
        description: "הקבלן החדש נוסף למערכת",
      });
    },
    onError: (error) => {
      toast({
        title: "שגיאה בהוספת קבלן",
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
    mutationFn: async (data: any) => {
      if (editingFaultType) {
        const response = await apiRequest('PUT', `/api/fault-types/${editingFaultType.id}`, data);
        return response.json();
      } else {
        const response = await apiRequest('POST', '/api/fault-types', data);
        return response.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/fault-types'] });
      setShowFaultTypeDialog(false);
      setEditingFaultType(null);
      setFaultTypeForm({
        name: '',
        nameHebrew: '',
        durationMinutes: 60,
        slaDays: 1,
      });
      toast({
        title: editingFaultType ? "סוג פק\"ע עודכן בהצלחה" : "סוג פק\"ע נוסף בהצלחה",
        description: editingFaultType ? "סוג הפק\"ע עודכן במערכת" : "סוג הפק\"ע החדש נוסף למערכת",
      });
    },
    onError: (error) => {
      toast({
        title: editingFaultType ? "שגיאה בעדכון סוג פק\"ע" : "שגיאה בהוספת סוג פק\"ע",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteFaultTypeMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest('DELETE', `/api/fault-types/${id}`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/fault-types'] });
      toast({
        title: "סוג פק\"ע הוסר בהצלחה",
        description: "סוג הפק\"ע הוסר מהמערכת",
      });
    },
    onError: (error) => {
      toast({
        title: "שגיאה בהסרת סוג פק\"ע",
        description: error.message,
        variant: "destructive",
      });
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

  const handleExportData = () => {
    // Create a simple CSV export
    const csvData = contractors.map((contractor: any) =>
      `${contractor.name},${contractor.email || ''},${contractor.phone || ''},${contractor.priority}`
    ).join('\n');

    const blob = new Blob([`Name,Email,Phone,Priority\n${csvData}`], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'contractors-export.csv';
    a.click();
    window.URL.revokeObjectURL(url);

    toast({
      title: "נתונים יוצאו בהצלחה",
      description: "קובץ הנתונים הורד למחשב",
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
                <Button className="bg-blue-600 hover:bg-blue-700" data-testid="button-add-contractor">
                  <i className="fas fa-plus mr-2"></i>
                  הוסף קבלן
                </Button>
              </DialogTrigger>
              <DialogContent dir="rtl">
                <DialogHeader>
                  <DialogTitle>הוספת קבלן חדש</DialogTitle>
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
                  <Button
                    onClick={() => createContractorMutation.mutate(contractorForm)}
                    disabled={createContractorMutation.isPending}
                    className="w-full"
                    data-testid="button-submit-contractor"
                  >
                    {createContractorMutation.isPending ? 'שומר...' : 'שמור קבלן'}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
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
                        data-testid={`button-edit-contractor-${contractor.id}`}
                      >
                        <i className="fas fa-edit text-orange-600"></i>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteContractorMutation.mutate(contractor.id)}
                        disabled={deleteContractorMutation.isPending}
                        data-testid={`button-delete-contractor-${contractor.id}`}
                      >
                        <i className="fas fa-trash text-red-600"></i>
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
            <Dialog open={showFaultTypeDialog} onOpenChange={handleCloseFaultTypeDialog}>
              <DialogTrigger asChild>
                <Button className="bg-green-600 hover:bg-green-700" data-testid="button-add-fault-type">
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
                      >
                        <i className="fas fa-edit text-orange-600"></i>
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => deleteFaultTypeMutation.mutate(faultType.id)}
                        disabled={deleteFaultTypeMutation.isPending}
                        data-testid={`button-delete-fault-type-${faultType.id}`}
                      >
                        <i className="fas fa-trash text-red-600"></i>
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

              <Button
                onClick={handleExportData}
                className="w-full bg-blue-600 hover:bg-blue-700"
                data-testid="button-export-data"
              >
                <i className="fas fa-download mr-2"></i>
                ייצוא נתונים
              </Button>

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
  );
}