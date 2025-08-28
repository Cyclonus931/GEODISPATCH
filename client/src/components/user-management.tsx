import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface User {
  id: string;
  username: string;
  fullName?: string;
  role: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function UserManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [userForm, setUserForm] = useState({
    username: '',
    password: '',
    fullName: '',
    role: 'user',
    isActive: true,
  });

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['/api/users'],
  });

  const filteredUsers = users.filter((user: User) => 
    !searchTerm || 
    user.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.fullName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const createUserMutation = useMutation({
    mutationFn: async (data: any) => {
      const url = selectedUser ? `/api/users/${selectedUser.id}` : '/api/users';
      const method = selectedUser ? 'PUT' : 'POST';
      return apiRequest(method, url, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      setIsCreateModalOpen(false);
      setSelectedUser(null);
      setUserForm({
        username: '',
        password: '',
        fullName: '',
        role: 'user',
        isActive: true,
      });
      toast({
        title: "הצלחה",
        description: selectedUser ? "משתמש עודכן בהצלחה" : "משתמש נוצר בהצלחה",
      });
    },
    onError: (error: any) => {
      toast({
        title: "שגיאה",
        description: error.message || "נכשל ביצירת/עדכון משתמש",
        variant: "destructive",
      });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/users/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
      toast({
        title: "הצלחה",
        description: "משתמש נמחק בהצלחה",
      });
    },
    onError: (error: any) => {
      toast({
        title: "שגיאה",
        description: error.message || "נכשל במחיקת משתמש",
        variant: "destructive",
      });
    },
  });

  const handleEditUser = (user: User) => {
    setSelectedUser(user);
    setUserForm({
      username: user.username,
      password: '', // Don't pre-fill password
      fullName: user.fullName || '',
      role: user.role,
      isActive: user.isActive,
    });
    setIsCreateModalOpen(true);
  };

  const handleCreateNew = () => {
    setSelectedUser(null);
    setUserForm({
      username: '',
      password: '',
      fullName: '',
      role: 'user',
      isActive: true,
    });
    setIsCreateModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-2xl font-bold">ניהול משתמשים</CardTitle>
            <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
              <DialogTrigger asChild>
                <Button onClick={handleCreateNew} className="bg-green-600 hover:bg-green-700">
                  <i className="fas fa-user-plus mr-2"></i>
                  הוסף משתמש חדש
                </Button>
              </DialogTrigger>
              <DialogContent dir="rtl" className="max-w-md">
                <DialogHeader>
                  <DialogTitle>
                    {selectedUser ? 'עריכת משתמש' : 'הוסף משתמש חדש'}
                  </DialogTitle>
                </DialogHeader>

                <div className="space-y-4">
                  <div>
                    <Label htmlFor="username">שם משתמש <span className="text-red-500">*</span></Label>
                    <Input
                      id="username"
                      value={userForm.username}
                      onChange={(e) => setUserForm(prev => ({ ...prev, username: e.target.value }))}
                      placeholder="הזן שם משתמש"
                      data-testid="input-username"
                    />
                  </div>

                  <div>
                    <Label htmlFor="password">
                      סיסמה {selectedUser ? '(השאר ריק אם לא רוצה לשנות)' : <span className="text-red-500">*</span>}
                    </Label>
                    <Input
                      id="password"
                      type="password"
                      value={userForm.password}
                      onChange={(e) => setUserForm(prev => ({ ...prev, password: e.target.value }))}
                      placeholder="הזן סיסמה"
                      data-testid="input-password"
                    />
                  </div>

                  <div>
                    <Label htmlFor="fullName">שם מלא</Label>
                    <Input
                      id="fullName"
                      value={userForm.fullName}
                      onChange={(e) => setUserForm(prev => ({ ...prev, fullName: e.target.value }))}
                      placeholder="הזן שם מלא"
                      data-testid="input-fullname"
                    />
                  </div>

                  <div>
                    <Label htmlFor="role">תפקיד <span className="text-red-500">*</span></Label>
                    <Select 
                      value={userForm.role} 
                      onValueChange={(value) => setUserForm(prev => ({ ...prev, role: value }))}
                    >
                      <SelectTrigger data-testid="select-role">
                        <SelectValue placeholder="בחר תפקיד" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="user">משתמש רגיל</SelectItem>
                        <SelectItem value="admin">מנהל מערכת</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id="isActive"
                      checked={userForm.isActive}
                      onChange={(e) => setUserForm(prev => ({ ...prev, isActive: e.target.checked }))}
                      data-testid="checkbox-active"
                    />
                    <Label htmlFor="isActive">משתמש פעיל</Label>
                  </div>

                  <Button
                    onClick={() => createUserMutation.mutate(userForm)}
                    disabled={createUserMutation.isPending || !userForm.username || (!selectedUser && !userForm.password)}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    data-testid="button-submit-user"
                  >
                    {createUserMutation.isPending ? 'שומר...' : (selectedUser ? 'עדכן משתמש' : 'צור משתמש')}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Search Bar */}
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <Input
                  placeholder="חפש משתמש..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full"
                  data-testid="input-search-users"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">סה"כ משתמשים:</span>
                <Badge variant="secondary" className="text-lg px-3 py-1">
                  {filteredUsers.length}
                </Badge>
              </div>
            </div>

            {/* Users List */}
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {filteredUsers.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <i className="fas fa-users text-4xl mb-4"></i>
                  <p>{searchTerm ? 'לא נמצאו משתמשים תואמים' : 'אין משתמשים במערכת'}</p>
                </div>
              ) : (
                filteredUsers.map((user: User) => (
                  <div key={user.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-white text-sm font-bold">
                        {(user.fullName && user.fullName[0]) || (user.username && user.username[0]) || '?'}
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{user.fullName || user.username}</p>
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <span>@{user.username}</span>
                          <Badge 
                            variant={user.role === 'admin' ? 'default' : 'secondary'}
                            className={user.role === 'admin' ? 'bg-purple-600 hover:bg-purple-700' : ''}
                          >
                            {user.role === 'admin' ? 'מנהל' : 'משתמש'}
                          </Badge>
                          <Badge 
                            variant={user.isActive ? 'default' : 'destructive'}
                            className={user.isActive ? 'bg-green-600' : ''}
                          >
                            {user.isActive ? 'פעיל' : 'לא פעיל'}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEditUser(user)}
                        data-testid={`button-edit-user-${user.id}`}
                        className="text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                      >
                        ✏️ עריכה
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            data-testid={`button-delete-user-${user.id}`}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            🗑️ מחיקה
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent dir="rtl">
                          <AlertDialogHeader>
                            <AlertDialogTitle>האם אתה בטוח?</AlertDialogTitle>
                            <AlertDialogDescription>
                              פעולה זו תמחק את המשתמש "{user.fullName || user.username}" באופן סופי.
                              לא ניתן לבטל פעולה זו.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>ביטול</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteUserMutation.mutate(user.id)}
                              className="bg-red-600 hover:bg-red-700"
                              data-testid="button-confirm-delete-user"
                            >
                              כן, מחק משתמש
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}