import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Appointment, Contractor } from "@shared/schema";
import WeeklyCalendar from "./weekly-calendar";

export default function ScheduleView() {
  const { toast } = useToast();
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);

  const { data: appointments = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/appointments'],
    queryFn: () => fetch('/api/appointments', { credentials: "include" }).then(res => res.json()),
  });

  const { data: contractors = [] } = useQuery<Contractor[]>({
    queryKey: ['/api/contractors'],
  });

  const handleAppointmentClick = (appointment: any) => {
    setSelectedAppointment(appointment);
    toast({
      title: `תיאום עם ${appointment.contractorName}`,
      description: `${appointment.settlementName} - ${appointment.startTime} עד ${appointment.endTime}`,
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-center">
          <i className="fas fa-spinner fa-spin text-2xl text-gray-400 mb-2"></i>
          <p className="text-gray-600">טוען יומן...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WeeklyCalendar
        appointments={appointments}
        contractors={contractors}
        onAppointmentClick={handleAppointmentClick}
      />
      
      {selectedAppointment && (
        <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <h3 className="font-medium text-blue-800 mb-2">פרטי התיאום שנבחר</h3>
          <div className="text-sm text-blue-700">
            <p><strong>קבלן:</strong> {selectedAppointment.contractorName}</p>
            <p><strong>יישוב:</strong> {selectedAppointment.settlementName}</p>
            <p><strong>זמן:</strong> {selectedAppointment.startTime} - {selectedAppointment.endTime}</p>
            <p><strong>סוג תקלה:</strong> {selectedAppointment.faultTypeName}</p>
            {selectedAppointment.description && (
              <p><strong>הערות:</strong> {selectedAppointment.description}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}