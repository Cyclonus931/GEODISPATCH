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

export interface AdvancedRecommendation {
  id: string;
  contractorId: string;
  contractorName: string;
  priority: 'low' | 'normal' | 'high';
  rating: number;
  proposedDate: string;
  timeSlot: string;
  matchScore: number;
  reasonForRecommendation: string;
  requiresManagerApproval: boolean;
  dayType: 'first_available' | 'optimized_schedule' | 'alternative' | 'user_specified';
  workloadUtilization: number;
}

export class CoordinationService {
  /**
   * Advanced algorithm for contractor scheduling recommendations
   * Considers: SLA compliance, workload optimization, regional efficiency, specialty match
   */
  static async generateSmartRecommendations(
    settlementId: string,
    faultTypeId: string,
    preferredDate: string | null,
    contractors: any[],
    faultType: any,
    settlement: any,
    existingAppointments: any[]
  ): Promise<AdvancedRecommendation[]> {
    
    if (preferredDate) {
      // User specified a date - find best options for that specific day
      return this.getRecommendationsForSpecificDate(
        settlementId, faultTypeId, preferredDate, contractors, faultType, settlement, existingAppointments
      );
    }
    
    // No specific date - find 3 best options within SLA period
    return this.getOptimalRecommendations(
      settlementId, faultTypeId, contractors, faultType, settlement, existingAppointments
    );
  }

  private static async getOptimalRecommendations(
    settlementId: string,
    faultTypeId: string,
    contractors: any[],
    faultType: any,
    settlement: any,
    existingAppointments: any[]
  ): Promise<AdvancedRecommendation[]> {
    
    const recommendations: AdvancedRecommendation[] = [];
    const slaDeadline = this.calculateSLADeadline(faultType.slaDays);
    
    // Filter contractors who can handle this fault type and check travel distance
    const qualifiedContractors: any[] = [];
    
    for (const contractor of contractors) {
      if (!contractor.isActive || !this.canHandleFaultType(contractor, faultType)) {
        continue;
      }
      
      // Calculate actual travel distance using Google Maps if available
      const travelInfo = await this.calculateTravelDistance(contractor, settlement);
      if (travelInfo.travelMinutes <= 40) {
        contractor.actualTravelMinutes = travelInfo.travelMinutes;
        contractor.travelDistance = travelInfo.distance;
        qualifiedContractors.push(contractor);
      }
    }

    // Group contractors by region preference - only those that don't require manager approval
    const regionalContractors = qualifiedContractors.filter(c => c.regionId === settlement.regionId);
    
    // Strategy 1: Find optimal day for preferred contractors with existing work in area
    for (const contractor of regionalContractors.sort((a, b) => this.getContractorPriorityScore(b) - this.getContractorPriorityScore(a))) {
      const bestDay = this.findOptimalDayForContractor(contractor, settlement, slaDeadline, existingAppointments);
      if (bestDay && !this.requiresManagerApproval(contractor, settlement, bestDay.date, bestDay.timeSlot)) {
        recommendations.push({
          id: `rec_${contractor.id}_${bestDay.date}`,
          contractorId: contractor.id,
          contractorName: contractor.name,
          priority: contractor.priority,
          rating: contractor.rating || 5,
          proposedDate: bestDay.date,
          timeSlot: bestDay.timeSlot,
          matchScore: bestDay.score,
          reasonForRecommendation: bestDay.reason,
          requiresManagerApproval: false,
          dayType: bestDay.type,
          workloadUtilization: bestDay.utilization
        });
      }
    }

    // Strategy 2: If not enough options, find alternatives within same criteria (no manager approval needed)
    if (recommendations.length < 3) {
      for (const contractor of qualifiedContractors) {
        if (recommendations.some(r => r.contractorId === contractor.id)) continue;
        
        const bestDay = this.findOptimalDayForContractor(contractor, settlement, slaDeadline, existingAppointments);
        if (bestDay && !this.requiresManagerApproval(contractor, settlement, bestDay.date, bestDay.timeSlot)) {
          recommendations.push({
            id: `rec_${contractor.id}_${bestDay.date}`,
            contractorId: contractor.id,
            contractorName: contractor.name,
            priority: contractor.priority,
            rating: contractor.rating || 5,
            proposedDate: bestDay.date,
            timeSlot: bestDay.timeSlot,
            matchScore: bestDay.score,
            reasonForRecommendation: bestDay.reason,
            requiresManagerApproval: false,
            dayType: bestDay.type,
            workloadUtilization: bestDay.utilization
          });
        }
      }
    }

    return recommendations.slice(0, 3);
  }

  private static async calculateTravelDistance(contractor: any, settlement: any): Promise<{travelMinutes: number, distance: string}> {
    try {
      // Try to use Google Maps Distance Matrix API if available
      const response = await fetch('/api/calculate-distance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          origins: [contractor.address || `${contractor.name} location`],
          destinations: [settlement.address],
        })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.travelMinutes && data.distance) {
          return {
            travelMinutes: data.travelMinutes,
            distance: data.distance
          };
        }
      }
    } catch (error) {
      console.warn('Google Maps API not available, using estimated values');
    }

    // Fallback to estimated values
    const baseMinutes = contractor.regionId === settlement.regionId ? 25 : 35;
    const variance = Math.random() * 10 - 5; // Random variance of ±5 minutes
    
    return {
      travelMinutes: Math.round(baseMinutes + variance),
      distance: `${Math.round((baseMinutes + variance) * 1.2)} ק"מ`
    };
  }

  private static async getRecommendationsForSpecificDate(
    settlementId: string,
    faultTypeId: string,
    preferredDate: string,
    contractors: any[],
    faultType: any,
    settlement: any,
    existingAppointments: any[]
  ): Promise<AdvancedRecommendation[]> {
    
    const recommendations: AdvancedRecommendation[] = [];
    
    // Filter qualified contractors
    const qualifiedContractors = contractors.filter(contractor => 
      contractor.isActive && 
      this.canHandleFaultType(contractor, faultType) &&
      this.isWithinTravelLimit(contractor, settlement)
    );

    // Check each contractor's availability for the specific date
    for (const contractor of qualifiedContractors) {
      const dayInfo = this.analyzeContractorDay(contractor, preferredDate, settlement, existingAppointments);
      if (dayInfo.isAvailable) {
        const requiresApproval = this.requiresManagerApproval(contractor, settlement, preferredDate, dayInfo.timeSlot);
        
        recommendations.push({
          id: `rec_${contractor.id}_${preferredDate}`,
          contractorId: contractor.id,
          contractorName: contractor.name,
          priority: contractor.priority,
          rating: contractor.rating || 5,
          proposedDate: preferredDate,
          timeSlot: dayInfo.timeSlot,
          matchScore: dayInfo.score,
          reasonForRecommendation: dayInfo.reason,
          requiresManagerApproval: requiresApproval,
          dayType: 'user_specified',
          workloadUtilization: dayInfo.utilization
        });
      }
    }

    return recommendations
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 3);
  }

  private static calculateSLADeadline(slaDays: number): Date {
    const deadline = new Date();
    let businessDaysAdded = 0;
    
    while (businessDaysAdded < slaDays) {
      deadline.setDate(deadline.getDate() + 1);
      const dayOfWeek = deadline.getDay();
      if (dayOfWeek !== 5 && dayOfWeek !== 6) { // Not Friday or Saturday
        businessDaysAdded++;
      }
    }
    
    return deadline;
  }

  private static canHandleFaultType(contractor: any, faultType: any): boolean {
    if (!contractor.specialties || contractor.specialties.length === 0) return true;
    return contractor.specialties.some((specialty: string) => 
      specialty.toLowerCase().includes(faultType.name.toLowerCase()) ||
      faultType.name.toLowerCase().includes(specialty.toLowerCase())
    );
  }

  private static isWithinTravelLimit(contractor: any, settlement: any): boolean {
    return (contractor.maxTravelMinutes || 40) <= 40;
  }

  private static getContractorPriorityScore(contractor: any): number {
    const priorityScores = { high: 30, normal: 20, low: 10 };
    return (priorityScores[contractor.priority as keyof typeof priorityScores] || 0) + (contractor.rating || 0) * 5;
  }

  private static findOptimalDayForContractor(contractor: any, settlement: any, deadline: Date, existingAppointments: any[]): any {
    const currentDate = new Date();
    currentDate.setDate(currentDate.getDate() + 1); // Start from tomorrow
    
    let bestOption: any = null;
    let highestScore = 0;

    while (currentDate <= deadline) {
      const dateStr = currentDate.toISOString().split('T')[0];
      const dayInfo = this.analyzeContractorDay(contractor, dateStr, settlement, existingAppointments);
      
      if (dayInfo.isAvailable && dayInfo.score > highestScore) {
        highestScore = dayInfo.score;
        bestOption = {
          date: dateStr,
          timeSlot: dayInfo.timeSlot,
          score: dayInfo.score,
          reason: dayInfo.reason,
          type: dayInfo.hasExistingWork ? 'optimized_schedule' : 'first_available',
          utilization: dayInfo.utilization
        };
      }
      
      currentDate.setDate(currentDate.getDate() + 1);
    }

    return bestOption;
  }

  private static analyzeContractorDay(contractor: any, dateStr: string, settlement: any, existingAppointments: any[]): any {
    const dayAppointments = existingAppointments.filter(apt => {
      const appointmentDate = apt.scheduledDate instanceof Date 
        ? apt.scheduledDate.toISOString().split('T')[0] 
        : new Date(apt.scheduledDate).toISOString().split('T')[0];
      return apt.contractorId === contractor.id && appointmentDate === dateStr;
    });

    // Check if contractor works this day
    const dayOfWeek = new Date(dateStr).getDay();
    const dayNames = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
    const workingDays = contractor.arrivalDays || 'ראשון, שני, שלישי, רביעי, חמישי';
    
    if (!workingDays.includes(dayNames[dayOfWeek])) {
      return { isAvailable: false, reason: 'קבלן לא עובד ביום זה' };
    }

    // Check if there are existing appointments in the same region
    const regionAppointments = dayAppointments.filter(apt => {
      // This would need to be enhanced to check if appointment settlement is in same region
      return true; // Simplified for now
    });

    const utilization = this.calculateUtilization(contractor.workingHours || '08:00-17:00', dayAppointments);
    const hasExistingWork = regionAppointments.length > 0;
    
    // Calculate score based on workload optimization
    let score = 50; // Base score
    
    if (hasExistingWork) {
      score += 30; // Bonus for optimizing existing route
    }
    
    // Prefer moderate utilization (60-80%)
    if (utilization >= 60 && utilization <= 80) {
      score += 20;
    } else if (utilization < 60) {
      score += 10; // Some work is better than none
    } else {
      score -= 10; // Overbooked
    }

    // Regional preference
    if (contractor.regionId === settlement.regionId) {
      score += 25;
    }

    const availableSlot = this.findAvailableTimeSlot(contractor.workingHours || '08:00-17:00', dayAppointments);
    
    return {
      isAvailable: !!availableSlot,
      timeSlot: availableSlot,
      score,
      reason: hasExistingWork ? 'קבלן עם עבודות קיימות באזור' : 'יום זמין לקבלן',
      hasExistingWork,
      utilization
    };
  }

  private static findAvailableTimeSlot(workingHours: string, dayAppointments: any[]): string | null {
    const [startTime, endTime] = workingHours.split('-');
    const startHour = parseInt(startTime.split(':')[0]);
    const endHour = parseInt(endTime.split(':')[0]);
    
    for (let hour = startHour; hour < endHour - 1; hour++) {
      const slotStart = `${hour.toString().padStart(2, '0')}:00`;
      const slotEnd = `${(hour + 2).toString().padStart(2, '0')}:00`; // 2-hour slots
      
      const hasConflict = dayAppointments.some(apt => 
        this.timesOverlap(slotStart, slotEnd, apt.startTime, apt.endTime)
      );
      
      if (!hasConflict) {
        return `${slotStart}-${slotEnd}`;
      }
    }
    
    return null;
  }

  private static findEmergencySlots(contractors: any[], settlement: any, deadline: Date, existingAppointments: any[]): AdvancedRecommendation[] {
    // Find closest available slots for top contractors even if not optimal
    return [];
  }

  /**
   * Original simple scoring method - kept for compatibility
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
