import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { format, addWeeks, subWeeks, startOfWeek, addDays } from "date-fns";
import { he } from "date-fns/locale";
import { Appointment, Contractor, ActivityLog } from "@shared/schema";

export default function ScheduleView() {
  const [currentWeek, setCurrentWeek] = useState(new Date());
  const [viewMode, setViewMode] = useState<'week' | 'day'>('week');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Calculate week range
  const weekStart = startOfWeek(currentWeek, { weekStartsOn: 0 }); // Start on Sunday
  const weekEnd = addDays(weekStart, 6);

  const { data: appointments = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/appointments', format(weekStart, 'yyyy-MM-dd'), format(weekEnd, 'yyyy-MM-dd')],
    queryFn: ({ queryKey }) => {
      const [base, startDate, endDate] = queryKey;
      return fetch(`${base}?startDate=${startDate}&endDate=${endDate}`, { 
        credentials: "include" 
      }).then(res => res.json());
    },
  });

  const { data: contractors = [] } = useQuery<Contractor[]>({
    queryKey: ['/api/contractors'],
  });

  const { data: activityLog = [] } = useQuery<ActivityLog[]>({
    queryKey: ['/api/activity-log'],
  });

  const updateAppointmentMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const response = await apiRequest('PUT', `/api/appointments/${id}`, { status });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/appointments'] });
      queryClient.invalidateQueries({ queryKey: ['/api/activity-log'] });
      toast({
        title: "הפעולה בוצעה בהצלחה",
        description: "סטטוס התיאום עודכן",
      });
    },
    onError: (error) => {
      toast({
        title: "שגיאה בעדכון התיאום",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteAppointmentMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest('DELETE', `/api/appointments/${id}`, {});
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/appointments'] });
      queryClient.invalidateQueries({ queryKey: ['/api/activity-log'] });
      toast({
        title: "התיאום בוטל בהצלחה",
        description: "התיאום הוסר מהיומן",
      });
    },
    onError: (error) => {
      toast({
        title: "שגיאה בביטול התיאום",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Group appointments by date and time - ensure appointments is an array
  const validAppointments = Array.isArray(appointments) ? appointments : [];
  const appointmentsByDay = validAppointments.reduce((acc: Record<string, any[]>, appointment: any) => {
    if (appointment && appointment.scheduledDate) {
      const date = appointment.scheduledDate.split('T')[0];
      if (!acc[date]) acc[date] = [];
      acc[date].push(appointment);
    }
    return acc;
  }, {});

  // Contractor color mapping - distinct and vibrant colors
  const contractorColors = [
    'bg-red-200 text-red-900 border-red-300',
    'bg-blue-200 text-blue-900 border-blue-300', 
    'bg-green-200 text-green-900 border-green-300',
    'bg-yellow-200 text-yellow-900 border-yellow-300',
    'bg-purple-200 text-purple-900 border-purple-300',
    'bg-pink-200 text-pink-900 border-pink-300',
    'bg-indigo-200 text-indigo-900 border-indigo-300',
    'bg-teal-200 text-teal-900 border-teal-300',
    'bg-orange-200 text-orange-900 border-orange-300',
    'bg-cyan-200 text-cyan-900 border-cyan-300',
    'bg-lime-200 text-lime-900 border-lime-300',
    'bg-emerald-200 text-emerald-900 border-emerald-300',
  ];

  const getContractorColor = (contractorName: string) => {
    if (!contractorName) return contractorColors[0];
    
    // Enhanced hash function for better distribution
    let hash = 0;
    const name = contractorName.toLowerCase().trim();
    
    // Use multiple hash rounds for better distribution
    for (let i = 0; i < name.length; i++) {
      const char = name.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = Math.imul(hash, 0x5bd1e995); // Additional mixing
      hash ^= hash >>> 15;
    }
    
    // Add extra randomization based on name length and first/last chars
    if (name.length > 0) {
      hash += name.charCodeAt(0) * 31;
      hash += name.charCodeAt(name.length - 1) * 17;
      hash += name.length * 13;
    }
    
    const index = Math.abs(hash) % contractorColors.length;
    return contractorColors[index];
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-500';
      case 'in_progress': return 'bg-blue-500';
      case 'confirmed': return 'bg-green-400';
      case 'cancelled': return 'bg-red-500';
      case 'rescheduled': return 'bg-orange-500';
      default: return 'bg-gray-500';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'scheduled': return 'מתוכנן';
      case 'confirmed': return 'אושר';
      case 'in_progress': return 'בביצוע';
      case 'completed': return 'הושלם';
      case 'cancelled': return 'בוטל';
      case 'rescheduled': return 'נדחה';
      default: return status;
    }
  };

  const getActivityIcon = (action: string) => {
    switch (action) {
      case 'CREATE_APPOINTMENT': return 'fas fa-plus text-green-600';
      case 'UPDATE_APPOINTMENT': return 'fas fa-edit text-orange-600';
      case 'DELETE_APPOINTMENT': return 'fas fa-times text-red-600';
      default: return 'fas fa-circle text-gray-500';
    }
  };

  const weekDays = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

  return (
    <div className="space-y-6">
      
      {/* Schedule Controls */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <CardTitle className="flex items-center text-xl">
              <i className="fas fa-calendar-alt text-blue-600 mr-2"></i>
              יומן תיאומים
            </CardTitle>
            
            <div className="flex items-center gap-4">
              {/* Date Navigation */}
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentWeek(subWeeks(currentWeek, 1))}
                  data-testid="button-previous-week"
                >
                  <i className="fas fa-chevron-right"></i>
                </Button>
                <span className="font-medium text-gray-800 min-w-[150px] text-center">
                  {format(weekStart, 'd', { locale: he })} - {format(weekEnd, 'd MMMM yyyy', { locale: he })}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentWeek(addWeeks(currentWeek, 1))}
                  data-testid="button-next-week"
                >
                  <i className="fas fa-chevron-left"></i>
                </Button>
              </div>
              
              {/* View Toggle */}
              <div className="flex bg-gray-100 rounded-lg p-1">
                <button
                  className={`px-3 py-1 rounded-md text-sm transition-colors ${
                    viewMode === 'week' 
                      ? 'bg-blue-600 text-white' 
                      : 'text-gray-600 hover:text-gray-800'
                  }`}
                  onClick={() => setViewMode('week')}
                  data-testid="button-view-week"
                >
                  שבועי
                </button>
                <button
                  className={`px-3 py-1 rounded-md text-sm transition-colors ${
                    viewMode === 'day' 
                      ? 'bg-blue-600 text-white' 
                      : 'text-gray-600 hover:text-gray-800'
                  }`}
                  onClick={() => setViewMode('day')}
                  data-testid="button-view-day"
                >
                  יומי
                </button>
              </div>
            </div>
          </div>
          
          {/* Contractor Legend */}
          <div className="flex flex-wrap gap-2 mb-4">
            {contractors.slice(0, 6).map((contractor: any, index: number) => (
              <div key={contractor.id} className="flex items-center gap-2 text-sm">
                <div className={`w-3 h-3 rounded-full ${contractorColors[index]?.split(' ')[0] || 'bg-gray-500'}`}></div>
                <span>{contractor.name}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
      
      {/* Calendar Grid */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center">
              <i className="fas fa-spinner fa-spin text-2xl text-blue-600 mb-4"></i>
              <p>טוען יומן...</p>
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-px bg-gray-200">
              {/* Header Row */}
              {weekDays.map((day) => (
                <div key={day} className="bg-gray-50 p-4 font-bold text-center border-b">
                  {day}
                </div>
              ))}
              
              {/* Calendar Days */}
              {Array.from({ length: 7 }).map((_, dayIndex) => {
                const date = addDays(weekStart, dayIndex);
                const dateStr = format(date, 'yyyy-MM-dd');
                const dayAppointments = appointmentsByDay[dateStr] || [];
                const isWeekend = dayIndex >= 5; // Friday and Saturday
                
                return (
                  <div
                    key={dayIndex}
                    className={`min-h-[120px] p-3 ${
                      isWeekend ? 'bg-gray-100' : 'bg-white'
                    }`}
                  >
                    <div className={`font-medium mb-2 ${
                      isWeekend ? 'text-gray-500' : 'text-gray-900'
                    }`}>
                      {format(date, 'd')}
                    </div>
                    
                    {/* Appointment Slots */}
                    <div className="space-y-1">
                      {dayAppointments.map((appointment: any) => (
                        <div
                          key={appointment.id}
                          className={`text-xs p-2 rounded border cursor-pointer transition-all hover:transform hover:-translate-y-0.5 hover:shadow-sm ${
                            getContractorColor(appointment.contractorName || '')
                          }`}
                          onClick={() => {
                            // Handle appointment click - could open edit modal
                          }}
                          data-testid={`appointment-${appointment.id}`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-medium">{appointment.startTime}</span>
                            <div className={`w-2 h-2 rounded-full ${getStatusColor(appointment.status)}`}></div>
                          </div>
                          <div className="font-medium truncate">{appointment.contractorName || 'לא זמין'}</div>
                          <div className="text-xs opacity-75 truncate">
                            {appointment.settlementName || 'יישוב לא זמין'} - {appointment.faultTypeName || 'תקלה לא זמינה'}
                          </div>
                          {appointment.salesforceTicketNumber && (
                            <div className="text-xs opacity-60 mt-1">
                              #{appointment.salesforceTicketNumber}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    
                    {isWeekend && (
                      <div className="text-xs text-gray-500 mt-2">
                        {dayIndex === 5 ? 'יום שישי' : 'שבת'}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Appointment Log */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center text-xl">
            <i className="fas fa-history text-blue-600 mr-2"></i>
            יומן פעילות
          </CardTitle>
        </CardHeader>
        <CardContent>
          {activityLog.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <i className="fas fa-clipboard-list text-4xl mb-4"></i>
              <p className="text-lg font-medium">אין פעילות להצגה</p>
              <p className="text-sm">פעילויות תיאום יוצגו כאן</p>
            </div>
          ) : (
            <div className="space-y-3">
              {activityLog.slice(0, 10).map((activity: any) => (
                <div key={activity.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${
                      activity.action.includes('CREATE') ? 'bg-green-500' :
                      activity.action.includes('UPDATE') ? 'bg-orange-500' : 'bg-red-500'
                    }`}></div>
                    <div>
                      <p className="font-medium text-gray-900">
                        {activity.action === 'CREATE_APPOINTMENT' && 'תיאום חדש נוצר'}
                        {activity.action === 'UPDATE_APPOINTMENT' && 'תיאום עודכן'}
                        {activity.action === 'DELETE_APPOINTMENT' && 'תיאום בוטל'}
                        {!activity.action.includes('APPOINTMENT') && activity.action}
                      </p>
                      <p className="text-sm text-gray-600">
                        {format(new Date(activity.createdAt), 'dd/MM/yyyy HH:mm')}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      data-testid={`button-view-activity-${activity.id}`}
                    >
                      <i className="fas fa-eye text-blue-600"></i>
                    </Button>
                    {activity.entityType === 'appointment' && activity.entityId && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => updateAppointmentMutation.mutate({ 
                            id: activity.entityId, 
                            status: 'rescheduled' 
                          })}
                          disabled={updateAppointmentMutation.isPending}
                          data-testid={`button-reschedule-${activity.entityId}`}
                        >
                          <i className="fas fa-edit text-orange-600"></i>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => deleteAppointmentMutation.mutate(activity.entityId)}
                          disabled={deleteAppointmentMutation.isPending}
                          data-testid={`button-cancel-${activity.entityId}`}
                        >
                          <i className="fas fa-times text-red-600"></i>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
