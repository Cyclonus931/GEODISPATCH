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
    <div className="flex items-center space-x-4 p-4 border border-dashed border-gray-300 rounded-md bg-gray-50">
      <Input
        type="file"
        accept=".xlsx, .xls"
        onChange={handleFileChange}
        className="file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700"
      />
      <Button
        onClick={handleUpload}
        disabled={!file || uploadMutation.isPending}
        className="bg-blue-600 hover:bg-blue-700"
      >
        {uploadMutation.isPending ? 'מעלה...' : (
          <>
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            העלאת אקסל
          </>
        )}
      </Button>
      {file && <span className="text-sm text-gray-700">{file.name}</span>}
    </div>
  );
}