import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { FileSpreadsheet } from "lucide-react";

interface FaultTypesExcelUploadProps {
  onUploadComplete: () => void;
}

export default function FaultTypesExcelUpload({ onUploadComplete }: FaultTypesExcelUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const { toast } = useToast();

  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch('/api/fault-types/upload-excel', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText);
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "העלאת קבצים הצליחה",
        description: "סוגי הפקעות עודכנו בהצלחה מקובץ האקסל.",
      });
      setFile(null);
      onUploadComplete();
    },
    onError: (error: any) => {
      toast({
        title: "שגיאה בהעלאת קבצים",
        description: error.message || "נא לנסות שוב",
        variant: "destructive",
      });
    },
  });

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      setFile(event.target.files[0]);
    }
  };

  const handleUpload = () => {
    if (!file) {
      toast({
        title: "שגיאה",
        description: "בחר קובץ להעלאה",
        variant: "destructive",
      });
      return;
    }
    const formData = new FormData();
    formData.append('file', file);
    uploadMutation.mutate(formData);
  };

  return (
    <div className="space-y-4">
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-green-400 transition-colors">
        <div className="space-y-3">
          <i className="fas fa-file-excel text-3xl text-green-600"></i>
          <div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">העלאת קובץ סוגי פקעות</h3>
            <p className="text-sm text-gray-600 mb-4">
              גרור קובץ Excel לכאן או לחץ לבחירת קובץ
            </p>
            <label htmlFor="fault-types-file-upload" className="inline-flex items-center px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-md hover:bg-green-700 cursor-pointer transition-colors">
              <i className="fas fa-upload mr-2"></i>
              בחר קובץ Excel
            </label>
            <input
              id="fault-types-file-upload"
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
          <p className="text-xs text-gray-500">
            פורמטים נתמכים: .xlsx, .xls
          </p>
          {file && (
            <p className="text-sm text-blue-600 font-medium">
              קובץ נבחר: {file.name}
            </p>
          )}
        </div>
      </div>
      
      {file && (
        <div className="flex justify-center">
          <Button
            onClick={handleUpload}
            disabled={uploadMutation.isPending}
            className="bg-green-600 hover:bg-green-700"
          >
            {uploadMutation.isPending ? (
              <div className="flex items-center space-x-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>מעלה...</span>
              </div>
            ) : (
              <>
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                העלה קובץ
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}