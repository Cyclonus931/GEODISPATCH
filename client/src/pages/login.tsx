import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { LoginData } from "@shared/schema";

export default function LoginPage() {
  const [formData, setFormData] = useState<LoginData>({
    username: "",
    password: "",
  });
  const { toast } = useToast();

  const loginMutation = useMutation({
    mutationFn: async (data: LoginData) => {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "שגיאה בהתחברות");
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "התחברת בהצלחה",
        description: "ברוך הבא למערכת הניהול הגיאוגרפית",
      });
      window.location.href = "/";
    },
    onError: (error: any) => {
      toast({
        title: "שגיאה בהתחברות",
        description: error.message || "אנא בדוק את הפרטים ונסה שנית",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.username || !formData.password) {
      toast({
        title: "שגיאה",
        description: "אנא מלא את כל השדות",
        variant: "destructive",
      });
      return;
    }
    loginMutation.mutate(formData);
  };

  const handleInputChange = (field: keyof LoginData) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [field]: e.target.value }));
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold text-blue-900 dark:text-blue-100">
            מערכת ניהול גיאוגרפית
          </CardTitle>
          <CardDescription className="text-gray-600 dark:text-gray-400">
            התחבר עם שם המשתמש והסיסמה שלך
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username" className="text-right">שם משתמש</Label>
              <Input
                id="username"
                type="text"
                value={formData.username}
                onChange={handleInputChange("username")}
                placeholder="הכנס שם משתמש"
                disabled={loginMutation.isPending}
                className="text-right"
                data-testid="input-username"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-right">סיסמה</Label>
              <Input
                id="password"
                type="password"
                value={formData.password}
                onChange={handleInputChange("password")}
                placeholder="הכנס סיסמה"
                disabled={loginMutation.isPending}
                className="text-right"
                data-testid="input-password"
              />
            </div>
            <Button
              type="submit"
              className="w-full"
              disabled={loginMutation.isPending}
              data-testid="button-login"
            >
              {loginMutation.isPending ? "מתחבר..." : "התחבר"}
            </Button>
          </form>
          <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
            <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
              <strong>משתמש ברירת מחדל:</strong><br />
              שם משתמש: admin<br />
              סיסמה: password
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}