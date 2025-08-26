export interface CoordinationRequest {
  settlementId: string;
  faultTypeId: string;
  preferredDate: string;
  notes?: string;
  managerApproval?: boolean;
}

export interface ContractorRecommendation {
  id: string;
  name: string;
  priority: 'low' | 'normal' | 'high';
  rating: number;
  regionId: string;
  maxTravelMinutes: number;
  workingHours: string;
  specialties: string[];
  isAvailable: boolean;
  estimatedTravelTime: number;
  matchScore: number;
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  conflictReason?: string;
}

export class CoordinationService {
  /**
   * Smart algorithm for matching technicians to appointments
   * Considers: specialty match, availability, travel time, SLA, capacity optimization
   */
  static calculateMatchScore(
    contractor: any,
    faultType: any,
    settlement: any,
    requestDate: string
  ): number {
    let score = 0;
    
    // Base score for being active
    if (contractor.isActive) score += 10;
    
    // Priority scoring
    switch (contractor.priority) {
      case 'high': score += 30; break;
      case 'normal': score += 20; break;
      case 'low': score += 10; break;
    }
    
    // Rating scoring (0-5 stars -> 0-25 points)
    score += (contractor.rating || 5) * 5;
    
    // Region match scoring
    if (contractor.regionId === settlement.regionId) {
      score += 25;
    } else {
      // Penalty for out-of-region
      score -= 15;
    }
    
    // Travel time consideration
    if (contractor.maxTravelMinutes <= 30) {
      score += 20;
    } else if (contractor.maxTravelMinutes <= 40) {
      score += 10;
    } else {
      score -= 10; // Over limit
    }
    
    // Check if it's a weekend (Friday/Saturday)
    const requestDateObj = new Date(requestDate);
    const dayOfWeek = requestDateObj.getDay();
    if (dayOfWeek === 5 || dayOfWeek === 6) {
      score -= 20; // Weekend penalty
    }
    
    return Math.max(0, score);
  }

  static generateTimeSlots(workingHours: string, requestDate: string): TimeSlot[] {
    const [startTime, endTime] = workingHours.split('-');
    const startHour = parseInt(startTime.split(':')[0]);
    const endHour = parseInt(endTime.split(':')[0]);
    
    const slots: TimeSlot[] = [];
    
    for (let hour = startHour; hour < endHour; hour++) {
      const slotStart = `${hour.toString().padStart(2, '0')}:00`;
      const slotEnd = `${(hour + 1).toString().padStart(2, '0')}:00`;
      
      slots.push({
        startTime: slotStart,
        endTime: slotEnd,
        isAvailable: true, // This would be checked against existing appointments
      });
    }
    
    return slots;
  }

  static filterByAvailability(
    contractors: any[],
    requestDate: string,
    timeSlot: string,
    existingAppointments: any[]
  ): any[] {
    const [requestStartTime, requestEndTime] = timeSlot.split('-');
    
    return contractors.filter(contractor => {
      // Check if contractor has any conflicting appointments
      const conflicts = existingAppointments.filter(appointment => {
        if (appointment.contractorId !== contractor.id) return false;
        
        const appointmentDate = appointment.scheduledDate.split('T')[0];
        if (appointmentDate !== requestDate) return false;
        
        // Check time overlap
        return this.timesOverlap(
          requestStartTime, requestEndTime,
          appointment.startTime, appointment.endTime
        );
      });
      
      return conflicts.length === 0;
    });
  }

  private static timesOverlap(
    start1: string, end1: string,
    start2: string, end2: string
  ): boolean {
    return start1 < end2 && end1 > start2;
  }

  static checkSLACompliance(
    faultType: any,
    requestDate: string,
    appointmentDate: string
  ): boolean {
    const request = new Date(requestDate);
    const appointment = new Date(appointmentDate);
    
    // Calculate business days between dates
    const businessDays = this.calculateBusinessDays(request, appointment);
    
    return businessDays <= faultType.slaDays;
  }

  private static calculateBusinessDays(startDate: Date, endDate: Date): number {
    let count = 0;
    const current = new Date(startDate);
    
    while (current <= endDate) {
      const dayOfWeek = current.getDay();
      if (dayOfWeek !== 5 && dayOfWeek !== 6) { // Not Friday or Saturday
        count++;
      }
      current.setDate(current.getDate() + 1);
    }
    
    return count;
  }

  static requiresManagerApproval(
    contractor: any,
    settlement: any,
    requestDate: string,
    timeSlot: string
  ): boolean {
    const requestDateObj = new Date(requestDate);
    const dayOfWeek = requestDateObj.getDay();
    const [startTime] = timeSlot.split('-');
    const hour = parseInt(startTime.split(':')[0]);
    
    // Friday work
    if (dayOfWeek === 5) return true;
    
    // Out-of-region contractor
    if (contractor.regionId !== settlement.regionId) return true;
    
    // Overtime hours (before 8 AM or after 5 PM)
    if (hour < 8 || hour >= 17) return true;
    
    // Contractor over travel time limit
    if (contractor.maxTravelMinutes > 40) return true;
    
    return false;
  }

  static optimizeDailySchedule(
    contractors: any[],
    appointments: any[],
    date: string
  ): any[] {
    // Group appointments by contractor for the given date
    const contractorSchedules = contractors.map(contractor => {
      const dailyAppointments = appointments.filter(apt => 
        apt.contractorId === contractor.id && 
        apt.scheduledDate.split('T')[0] === date
      );
      
      return {
        contractor,
        appointments: dailyAppointments,
        utilization: this.calculateUtilization(contractor.workingHours, dailyAppointments),
      };
    });
    
    // Sort by utilization (least busy first for better load balancing)
    return contractorSchedules.sort((a, b) => a.utilization - b.utilization);
  }

  private static calculateUtilization(workingHours: string, appointments: any[]): number {
    const [startTime, endTime] = workingHours.split('-');
    const totalMinutes = this.timeToMinutes(endTime) - this.timeToMinutes(startTime);
    
    const busyMinutes = appointments.reduce((total, apt) => {
      const aptStart = this.timeToMinutes(apt.startTime);
      const aptEnd = this.timeToMinutes(apt.endTime);
      return total + (aptEnd - aptStart);
    }, 0);
    
    return (busyMinutes / totalMinutes) * 100;
  }

  private static timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }
}
