import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export default function ExcelUpload() {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: async (fileData: string) => {
      const response = await apiRequest('POST', '/api/upload/settlements', {
        fileData
      });
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "העלאה הושלמה בהצלחה",
        description: `עובדו ${data.count} יישובים`,
        variant: "default",
      });
      setFile(null);
      // Refresh settlements data
      queryClient.invalidateQueries({ queryKey: ['/api/settlements'] });
    },
    onError: (error) => {
      toast({
        title: "שגיאה בהעלאת הקובץ",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (selectedFile: File) => {
    if (!selectedFile.name.match(/\.(xlsx|xls)$/)) {
      toast({
        title: "סוג קובץ לא נתמך",
        description: "אנא בחר קובץ Excel (.xlsx או .xls)",
        variant: "destructive",
      });
      return;
    }

    setFile(selectedFile);
  };

  const handleUpload = () => {
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const data = e.target?.result as ArrayBuffer;
      const base64 = btoa(
        new Uint8Array(data).reduce((data, byte) => data + String.fromCharCode(byte), '')
      );
      uploadMutation.mutate(base64);
    };
    reader.readAsArrayBuffer(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const droppedFiles = e.dataTransfer.files;
    if (droppedFiles.length > 0) {
      handleFileSelect(droppedFiles[0]);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      handleFileSelect(selectedFile);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center">
          <i className="fas fa-upload text-blue-600 mr-2"></i>
          טעינת נתונים
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!file ? (
          <div
            className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
              isDragging 
                ? 'border-blue-500 bg-blue-50' 
                : 'border-gray-300 hover:border-blue-500'
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            data-testid="upload-dropzone"
          >
            <i className="fas fa-file-excel text-4xl text-green-600 mb-3"></i>
            <p className="text-sm text-gray-600 mb-2">גרור קובץ Excel או לחץ לבחירה</p>
            <Button variant="outline" type="button">
              בחר קובץ
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileInputChange}
              className="hidden"
              data-testid="file-input"
            />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
              <i className="fas fa-file-excel text-green-600 text-xl"></i>
              <div className="flex-1">
                <p className="font-medium text-gray-900">{file.name}</p>
                <p className="text-sm text-gray-600">
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFile(null)}
                data-testid="button-remove-file"
              >
                <i className="fas fa-times text-red-600"></i>
              </Button>
            </div>

            <Button
              onClick={handleUpload}
              disabled={uploadMutation.isPending}
              className="w-full"
              data-testid="button-upload"
            >
              {uploadMutation.isPending ? (
                <>
                  <i className="fas fa-spinner fa-spin mr-2"></i>
                  מעלה קובץ...
                </>
              ) : (
                <>
                  <i className="fas fa-upload mr-2"></i>
                  העלה קובץ
                </>
              )}
            </Button>
          </div>
        )}

        <div className="mt-4 text-xs text-gray-500">
          <p className="font-medium mb-1">עמודות נדרשות בקובץ Excel:</p>
          <p>יישוב, אזור, תת-אזור, כתובת, קואורדינטות, ימי הגעה, קבלן 1, קבלן 2, סלוטים</p>
        </div>
      </CardContent>
    </Card>
  );
}
