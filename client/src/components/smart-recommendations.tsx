import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Contractor {
  id: string;
  name: string;
  priority: string;
  rating: number;
  regionId: string;
  maxTravelMinutes: number;
  workingHours: string;
}

interface SmartRecommendationsProps {
  recommendations: Contractor[];
  onSelectTechnician: (contractor: Contractor, timeSlot: string) => void;
  isLoading?: boolean;
}

export default function SmartRecommendations({ 
  recommendations, 
  onSelectTechnician, 
  isLoading = false 
}: SmartRecommendationsProps) {
  
  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'bg-green-100 border-green-200 text-green-800';
      case 'low': return 'bg-gray-100 border-gray-200 text-gray-800';
      default: return 'bg-blue-100 border-blue-200 text-blue-800';
    }
  };

  const getPriorityLabel = (priority: string) => {
    switch (priority) {
      case 'high': return 'עדיפות גבוהה';
      case 'low': return 'עדיפות נמוכה';
      default: return 'עדיפות רגילה';
    }
  };

  const renderStars = (rating: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <i 
          key={i} 
          className={`fas fa-star text-sm ${
            i <= rating ? 'text-yellow-500' : 'text-gray-300'
          }`}
        />
      );
    }
    return stars;
  };

  // Generate available time slots (8:00 AM to 5:00 PM, hourly)
  const generateTimeSlots = (workingHours: string) => {
    const slots = [];
    const [start, end] = workingHours.split('-');
    const startHour = parseInt(start.split(':')[0]);
    const endHour = parseInt(end.split(':')[0]);
    
    for (let hour = startHour; hour < endHour; hour++) {
      const startTime = `${hour.toString().padStart(2, '0')}:00`;
      const endTime = `${(hour + 1).toString().padStart(2, '0')}:00`;
      slots.push(`${startTime}-${endTime}`);
    }
    
    return slots.slice(0, 3); // Show first 3 available slots
  };

  return (
    <div className="space-y-4">
      {recommendations.map((contractor, index) => {
        const isTopRecommendation = index === 0;
        const timeSlots = generateTimeSlots(contractor.workingHours || '08:00-17:00');
        
        return (
          <div
            key={contractor.id}
            className={`rounded-lg p-4 relative transition-all ${
              isTopRecommendation 
                ? 'border-2 border-green-500 bg-green-50' 
                : 'border border-gray-300 bg-white'
            }`}
          >
            {isTopRecommendation && (
              <div className="absolute top-2 left-2">
                <Badge className="bg-green-600 text-white text-xs">
                  המלצה עליונה
                </Badge>
              </div>
            )}

            <div className="mt-2">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-bold text-gray-800 text-lg">{contractor.name}</h4>
                <div className="flex items-center gap-2">
                  <div className="flex">
                    {renderStars(contractor.rating || 5)}
                  </div>
                  <Badge variant="outline" className={getPriorityColor(contractor.priority)}>
                    {getPriorityLabel(contractor.priority)}
                  </Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <i className="fas fa-map-marker-alt text-blue-600 text-xs"></i>
                    <span className="text-gray-700">אזור מתאים</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <i className="fas fa-clock text-blue-600 text-xs"></i>
                    <span className="text-gray-700">
                      זמינות: {contractor.workingHours || '08:00-17:00'}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <i className="fas fa-route text-blue-600 text-xs"></i>
                    <span className="text-gray-700">
                      מרחק: {contractor.maxTravelMinutes || 30} דקות
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <i className="fas fa-tools text-blue-600 text-xs"></i>
                    <span className="text-gray-700">מומחה בתחום</span>
                  </div>
                </div>
              </div>

              {/* Available Time Slots */}
              <div className="mb-3">
                <p className="text-sm font-medium text-gray-700 mb-2">זמנים זמינים:</p>
                <div className="flex flex-wrap gap-2">
                  {timeSlots.map((slot) => (
                    <Badge key={slot} variant="secondary" className="text-xs">
                      {slot}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                {timeSlots.map((slot) => (
                  <Button
                    key={slot}
                    onClick={() => onSelectTechnician(contractor, slot)}
                    disabled={isLoading}
                    className={`flex-1 text-sm py-2 transition-colors ${
                      isTopRecommendation 
                        ? 'bg-green-600 hover:bg-green-700 text-white' 
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                    data-testid={`button-select-contractor-${contractor.id}-${slot}`}
                  >
                    {isLoading ? (
                      <i className="fas fa-spinner fa-spin"></i>
                    ) : (
                      <>בחר {slot}</>
                    )}
                  </Button>
                ))}
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full mt-2 text-xs"
                data-testid={`button-view-profile-${contractor.id}`}
              >
                <i className="fas fa-user mr-1"></i>
                הצג פרופיל מלא
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
