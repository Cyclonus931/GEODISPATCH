import { useState, useMemo } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronLeft, ChevronRight, Calendar, Filter } from "lucide-react";
import { format, startOfWeek, endOfWeek, eachDayOfInterval, addWeeks, subWeeks, isSameDay, parseISO } from 'date-fns';
import { he } from 'date-fns/locale';

interface Appointment {
  id: string;
  startTime: string;
  endTime: string;
  settlementName: string;
  contractorName: string;
  faultTypeName: string;
  description?: string;
  date: string;
  contractorId: string;
}

interface WeeklyCalendarProps {
  appointments: Appointment[];
  contractors: Array<{ id: string; name: string; }>;
  onAppointmentClick?: (appointment: Appointment) => void;
}

const HOUR_HEIGHT = 60; // Height per hour in pixels
const HOURS = Array.from({ length: 11 }, (_, i) => i + 8); // 8:00 to 18:00

// Generate distinct colors for contractors
const generateContractorColor = (contractorId: string): string => {
  const colors = [
    '#EF4444', '#F97316', '#F59E0B', '#EAB308', 
    '#84CC16', '#22C55E', '#10B981', '#14B8A6',
    '#06B6D4', '#3B82F6', '#6366F1', '#8B5CF6',
    '#A855F7', '#D946EF', '#EC4899', '#F43F5E'
  ];
  
  let hash = 0;
  for (let i = 0; i < contractorId.length; i++) {
    hash = contractorId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

export default function WeeklyCalendar({ appointments, contractors, onAppointmentClick }: WeeklyCalendarProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedContractors, setSelectedContractors] = useState<string[]>([]);

  // Calculate week range
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 0 }); // Sunday
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 0 });
  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });

  // Hebrew day names
  const dayNames = ['יום א\'', 'יום ב\'', 'יום ג\'', 'יום ד\'', 'יום ה\'', 'יום ו\'', 'שבת'];

  // Filter appointments by selected contractors
  const filteredAppointments = useMemo(() => {
    if (selectedContractors.length === 0) return appointments;
    return appointments.filter(apt => selectedContractors.includes(apt.contractorId));
  }, [appointments, selectedContractors]);

  // Group appointments by date
  const appointmentsByDate = useMemo(() => {
    const grouped: Record<string, Appointment[]> = {};
    filteredAppointments.forEach(apt => {
      if (!apt.date) return; // Skip appointments without date
      try {
        const dateKey = format(parseISO(apt.date), 'yyyy-MM-dd');
        if (!grouped[dateKey]) grouped[dateKey] = [];
        grouped[dateKey].push(apt);
      } catch (error) {
        console.warn('Invalid date format for appointment:', apt.date);
      }
    });
    return grouped;
  }, [filteredAppointments]);

  // Calculate appointment position and height
  const getAppointmentStyle = (appointment: Appointment) => {
    if (!appointment.startTime || !appointment.endTime) {
      return { top: '0px', height: '30px', backgroundColor: '#f3f4f6', borderLeft: '4px solid #9ca3af' };
    }
    
    const startHour = parseInt(appointment.startTime.split(':')[0]);
    const startMinute = parseInt(appointment.startTime.split(':')[1]);
    const endHour = parseInt(appointment.endTime.split(':')[0]);
    const endMinute = parseInt(appointment.endTime.split(':')[1]);
    
    const startOffset = (startHour - 8) * HOUR_HEIGHT + (startMinute / 60) * HOUR_HEIGHT;
    const duration = (endHour - startHour) + (endMinute - startMinute) / 60;
    const height = duration * HOUR_HEIGHT - 2; // -2 for border spacing
    
    const color = generateContractorColor(appointment.contractorId);
    
    return {
      top: `${startOffset}px`,
      height: `${Math.max(height, 30)}px`, // Minimum height of 30px
      backgroundColor: color + '20', // 20% opacity
      borderLeft: `4px solid ${color}`,
      color: color
    };
  };

  const navigateWeek = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => direction === 'prev' ? subWeeks(prev, 1) : addWeeks(prev, 1));
  };

  const toggleContractorFilter = (contractorId: string) => {
    setSelectedContractors(prev => 
      prev.includes(contractorId) 
        ? prev.filter(id => id !== contractorId)
        : [...prev, contractorId]
    );
  };

  return (
    <Card className="w-full">
      <CardHeader className="pb-4">
        {/* Header with navigation */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigateWeek('prev')}
              data-testid="button-prev-week"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
            
            <div className="text-lg font-semibold">
              {format(weekStart, 'd', { locale: he })} - {format(weekEnd, 'd MMM yyyy', { locale: he })}
            </div>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigateWeek('next')}
              data-testid="button-next-week"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm">
              <Calendar className="h-4 w-4 mr-1" />
              היום
            </Button>
            <div className="flex gap-1">
              <Button variant="outline" size="sm" className="bg-gray-100">שבוע</Button>
              <Button variant="ghost" size="sm">יום</Button>
              <Button variant="ghost" size="sm">חודש</Button>
            </div>
          </div>
        </div>

        {/* Contractor filters */}
        <div className="flex items-center gap-2 mt-4">
          <Filter className="h-4 w-4 text-gray-500" />
          <span className="text-sm text-gray-500">מקרו קבלנים:</span>
          <div className="flex gap-1 flex-wrap">
            {contractors.map(contractor => {
              const isSelected = selectedContractors.includes(contractor.id);
              const color = generateContractorColor(contractor.id);
              return (
                <Badge
                  key={contractor.id}
                  variant={isSelected ? "default" : "outline"}
                  className="cursor-pointer text-xs"
                  style={{
                    backgroundColor: isSelected ? color : 'transparent',
                    borderColor: color,
                    color: isSelected ? 'white' : color
                  }}
                  onClick={() => toggleContractorFilter(contractor.id)}
                  data-testid={`filter-contractor-${contractor.id}`}
                >
                  {contractor.name}
                </Badge>
              );
            })}
            {selectedContractors.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={() => setSelectedContractors([])}
              >
                נקה הכל
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-auto">
          <div className="flex">
            {/* Time column */}
            <div className="w-16 flex-shrink-0 border-r">
              <div className="h-12"></div> {/* Header space */}
              {HOURS.map(hour => (
                <div
                  key={hour}
                  className="h-15 flex items-start justify-end pr-2 text-xs text-gray-500 border-b"
                  style={{ height: `${HOUR_HEIGHT}px` }}
                >
                  {hour.toString().padStart(2, '0')}:00
                </div>
              ))}
            </div>

            {/* Days columns */}
            {weekDays.map((day, dayIndex) => {
              const dateKey = format(day, 'yyyy-MM-dd');
              const dayAppointments = appointmentsByDate[dateKey] || [];
              const isToday = isSameDay(day, new Date());

              return (
                <div key={dateKey} className="flex-1 min-w-32 border-r last:border-r-0">
                  {/* Day header */}
                  <div className={`h-12 flex flex-col items-center justify-center border-b ${
                    isToday ? 'bg-blue-50 text-blue-700' : 'bg-gray-50'
                  }`}>
                    <div className="text-xs font-medium">{dayNames[dayIndex]}</div>
                    <div className={`text-lg font-bold ${isToday ? 'text-blue-700' : ''}`}>
                      {format(day, 'd')}
                    </div>
                  </div>

                  {/* Hours grid with appointments */}
                  <div className="relative">
                    {/* Hour grid lines */}
                    {HOURS.map(hour => (
                      <div
                        key={hour}
                        className="border-b border-gray-100"
                        style={{ height: `${HOUR_HEIGHT}px` }}
                      />
                    ))}

                    {/* Appointments */}
                    {dayAppointments.map(appointment => (
                      <div
                        key={appointment.id}
                        className="absolute right-1 left-1 rounded-md p-1 cursor-pointer hover:opacity-80 transition-opacity text-xs"
                        style={getAppointmentStyle(appointment)}
                        onClick={() => onAppointmentClick?.(appointment)}
                        data-testid={`appointment-${appointment.id}`}
                      >
                        <div className="font-medium truncate">{appointment.contractorName}</div>
                        <div className="truncate">{appointment.settlementName}</div>
                        <div className="text-xs opacity-75">
                          {appointment.startTime} - {appointment.endTime}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}