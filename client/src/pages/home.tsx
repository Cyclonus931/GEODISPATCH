import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import MapView from "@/components/map-view";
import CoordinationView from "@/components/coordination-view";
import ScheduleView from "@/components/schedule-view";
import ManagementView from "@/components/management-view";

type TabType = 'map' | 'coordination' | 'schedule' | 'management';

export default function Home() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('map');

  const tabs = [
    { id: 'map', label: 'מפה ונתונים', icon: 'fas fa-map', component: MapView },
    { id: 'coordination', label: 'תיאום טכנאים', icon: 'fas fa-users-cog', component: CoordinationView },
    { id: 'schedule', label: 'יומן וזמינות', icon: 'fas fa-calendar-alt', component: ScheduleView },
    { id: 'management', label: 'ניהול המערכת', icon: 'fas fa-cog', component: ManagementView, adminOnly: true },
  ];

  const ActiveComponent = tabs.find(tab => tab.id === activeTab)?.component || MapView;

  return (
    <div className="min-h-screen bg-gray-50" dir="rtl">
      {/* Header */}
      <header className="bg-white shadow-md border-b-2 border-blue-600">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                <i className="fas fa-map-marked-alt text-white text-lg"></i>
              </div>
              <h1 className="text-xl font-bold text-gray-800">מערכת תיאום גיאוגרפית</h1>
            </div>
            
            <div className="flex items-center gap-4">
              {/* User Role Badge */}
              <Badge variant={user?.role === 'admin' ? 'default' : 'secondary'}>
                <i className="fas fa-user-shield mr-2"></i>
                {user?.role === 'admin' ? 'מנהל מערכת' : 'משתמש'}
              </Badge>
              
              {/* User Info */}
              <div className="flex items-center gap-2">
                {user?.profileImageUrl ? (
                  <img 
                    src={user.profileImageUrl} 
                    alt="תמונת פרופיל" 
                    className="w-8 h-8 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center">
                    <span className="text-white text-sm font-bold">
                      {user?.firstName?.[0] || user?.email?.[0] || 'M'}
                    </span>
                  </div>
                )}
                <span className="text-sm font-medium">
                  {user?.firstName || user?.email}
                </span>
              </div>

              {/* Logout Button */}
              <Button 
                variant="ghost" 
                onClick={() => window.location.href = '/api/logout'}
                data-testid="button-logout"
              >
                <i className="fas fa-sign-out-alt mr-2"></i>
                יציאה
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="bg-white border-b">
        <div className="container mx-auto px-4">
          <div className="flex space-x-8 rtl:space-x-reverse">
            {tabs.map(tab => {
              // Hide admin-only tabs for non-admin users
              if (tab.adminOnly && user?.role !== 'admin') return null;
              
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  className={`py-4 px-2 border-b-2 font-medium text-sm focus:outline-none transition-colors ${
                    isActive 
                      ? 'border-blue-600 text-blue-600' 
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                  onClick={() => setActiveTab(tab.id as TabType)}
                  data-testid={`tab-${tab.id}`}
                >
                  <i className={`${tab.icon} mr-2`}></i>
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-6">
        <ActiveComponent />
      </main>
    </div>
  );
}
