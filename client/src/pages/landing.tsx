import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function Landing() {
  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-blue-50 to-green-50" dir="rtl">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto text-center">
          {/* Hero Section */}
          <div className="mb-12">
            <div className="w-20 h-20 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <i className="fas fa-map-marked-alt text-white text-3xl"></i>
            </div>
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              מערכת תיאום גיאוגרפית אינטראקטיבית
            </h1>
            <p className="text-xl text-gray-600 mb-8">
              פתרון מתקדם לניהול טכנאים ותיאום שירותי שטח עם יכולות גיאוגרפיות מתקדמות
            </p>
          </div>

          {/* Features Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
            <Card className="p-6 hover:shadow-lg transition-shadow">
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-map text-blue-600 text-xl"></i>
              </div>
              <h3 className="font-bold text-gray-900 mb-2">מפות אינטראקטיביות</h3>
              <p className="text-sm text-gray-600">
                הצגת יישובים במפה עם צבעי תתי-אזורים דינמיים
              </p>
            </Card>

            <Card className="p-6 hover:shadow-lg transition-shadow">
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-users-cog text-green-600 text-xl"></i>
              </div>
              <h3 className="font-bold text-gray-900 mb-2">תיאום חכם</h3>
              <p className="text-sm text-gray-600">
                אלגוריתם מתקדם להתאמת טכנאים לפי זמינות ומיומנות
              </p>
            </Card>

            <Card className="p-6 hover:shadow-lg transition-shadow">
              <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-calendar-alt text-orange-600 text-xl"></i>
              </div>
              <h3 className="font-bold text-gray-900 mb-2">יומן מתקדם</h3>
              <p className="text-sm text-gray-600">
                ניהול זמינות ותיאומים עם אפשרויות עריכה ביטול
              </p>
            </Card>

            <Card className="p-6 hover:shadow-lg transition-shadow">
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-shield-alt text-purple-600 text-xl"></i>
              </div>
              <h3 className="font-bold text-gray-900 mb-2">ניהול הרשאות</h3>
              <p className="text-sm text-gray-600">
                מערכת הרשאות דו-שכבתית עם בקרת גישה מלאה
              </p>
            </Card>
          </div>

          {/* Main CTA */}
          <Card className="max-w-md mx-auto">
            <CardContent className="pt-6">
              <div className="text-center">
                <h2 className="text-2xl font-bold text-gray-900 mb-4">
                  כניסה למערכת
                </h2>
                <p className="text-gray-600 mb-6">
                  התחבר עם חשבון הרפליט שלך להתחיל לעבוד
                </p>
                <Button 
                  onClick={() => window.location.href = '/api/login'}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 text-lg"
                  data-testid="button-login"
                >
                  <i className="fas fa-sign-in-alt ml-2"></i>
                  כניסה למערכת
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Footer */}
          <div className="mt-12 text-center text-gray-500 text-sm">
            <p>מערכת תיאום גיאוגרפית מתקדמת לניהול טכנאים ושירותי שטח</p>
          </div>
        </div>
      </div>
    </div>
  );
}
