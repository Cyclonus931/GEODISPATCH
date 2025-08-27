import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface ExcelUploadProps {
  onUploadComplete?: () => void;
}

interface UploadResult {
  message: string;
  processed: number;
  geocoding: {
    success: number;
    failed: number;
  };
  errors: string[];
}

function ExcelUpload({ onUploadComplete }: ExcelUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const uploadMutation = useMutation({
    mutationFn: async (file: File): Promise<UploadResult> => {
      const formData = new FormData();
      formData.append('excel', file);

      setUploadProgress(20);

      const response = await fetch('/api/upload/settlements', {
        method: 'POST',
        body: formData,
      });

      setUploadProgress(60);

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'שגיאה בהעלאת הקובץ');
      }

      setUploadProgress(100);
      return response.json();
    },
    onSuccess: (result) => {
      if (result.errors && result.errors.length > 0) {
        toast({
          title: "שגיאות בעיבוד",
          description: (
            <div className="space-y-1">
              <p>{result.message}</p>
              <div className="text-sm max-h-32 overflow-y-auto">
                {result.errors.map((error: string, index: number) => (
                  <div key={index} className="text-red-200">• {error}</div>
                ))}
              </div>
            </div>
          ),
          variant: "destructive",
        });
      } else {
        toast({
          title: "הועלה בהצלחה!",
          description: result.message,
        });
      }

      setSelectedFile(null);
      setUploadProgress(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ["/api/settlements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/regions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/sub-regions"] });

      onUploadComplete?.();
    },
    onError: (error: Error) => {
      toast({
        title: "שגיאה",
        description: error.message,
        variant: "destructive",
      });
      setUploadProgress(0);
    },
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      const validTypes = [
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel'
      ];

      if (!validTypes.includes(file.type)) {
        toast({
          title: "סוג קובץ לא תקין",
          description: "אנא בחר קובץ Excel (.xlsx או .xls)",
          variant: "destructive",
        });
        return;
      }

      // Validate file size (10MB limit)
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: "קובץ גדול מדי",
          description: "גודל הקובץ לא יכול לחרוג מ-10MB",
          variant: "destructive",
        });
        return;
      }

      setSelectedFile(file);
    }
  };

  const handleUpload = () => {
    if (selectedFile) {
      uploadMutation.mutate(selectedFile);
    }
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <i className="fas fa-file-excel text-green-600"></i>
          העלאת קובץ Excel - יישובים
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="text-sm text-gray-600 space-y-2">
          <p><strong>פורמט הקובץ (בדיוק לפי הסדר):</strong></p>
          <ul className="list-disc list-inside space-y-1 mr-4">
            <li>עמודה A: "יישוב" - שם היישוב</li>
            <li>עמודה B: "אזור" - שם האזור</li>
            <li>עמודה C: "תת-אזור" - שם תת האזור</li>
            <li>עמודה D: "כתובת" - כתובת (אופציונלי)</li>
            <li>עמודה E: "קואורדינטות" - קווי רוחב ואורך (אופציונלי)</li>
            <li>עמודה F: "ימי הגעה" - ימי עבודה (אופציונלי)</li>
            <li>עמודה G: "קבלן 1" - קבלן ראשי (אופציונלי)</li>
            <li>עמודה H: "קבלן 2" - קבלן משני (אופציונלי)</li>
            <li>עמודה I: "סלוטים" - מספר סלוטים זמינים (אופציונלי)</li>
          </ul>
          <p className="text-xs text-gray-500">
            המערכת תוסיף קואורדינטות אוטומטית באמצעות Google Maps API אם לא סופקו
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileSelect}
              className="hidden"
              data-testid="input-excel-file"
            />
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadMutation.isPending}
              className="w-full"
              variant="outline"
              data-testid="button-select-file"
            >
              <i className="fas fa-folder-open ml-2"></i>
              בחר קובץ Excel
            </Button>
          </div>

          {selectedFile && (
            <div className="bg-blue-50 p-3 rounded-lg space-y-2">
              <div className="flex justify-between items-center">
                <div>
                  <p className="font-medium text-sm">{selectedFile.name}</p>
                  <p className="text-xs text-gray-500">
                    {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
                <Badge variant="secondary">Excel</Badge>
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={handleUpload}
                  disabled={uploadMutation.isPending}
                  className="flex-1"
                  data-testid="button-upload-file"
                >
                  {uploadMutation.isPending ? (
                    <>
                      <i className="fas fa-spinner fa-spin ml-2"></i>
                      מעלה קובץ...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-upload ml-2"></i>
                      העלה קובץ
                    </>
                  )}
                </Button>
                <Button
                  onClick={handleClearFile}
                  disabled={uploadMutation.isPending}
                  variant="outline"
                  data-testid="button-clear-file"
                >
                  <i className="fas fa-times"></i>
                </Button>
              </div>
            </div>
          )}

          {uploadMutation.isPending && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>מעבד קובץ...</span>
                <span>{uploadProgress}%</span>
              </div>
              <Progress value={uploadProgress} className="w-full" />
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default ExcelUpload;