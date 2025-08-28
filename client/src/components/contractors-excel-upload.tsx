import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';

interface ContractorsExcelUploadProps {
  onUploadComplete: () => void;
}

export default function ContractorsExcelUpload({ onUploadComplete }: ContractorsExcelUploadProps) {
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast({
        title: "שגיאה",
        description: "אנא בחר קובץ Excel (.xlsx או .xls)",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/contractors/upload-excel', {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'שגיאה בעיבוד הקובץ');
      }

      toast({
        title: "הצלחה!",
        description: `${result.processedCount} קבלנים עובדו בהצלחה`,
      });

      onUploadComplete();
      
      // Reset file input
      event.target.value = '';
    } catch (error: any) {
      console.error('Upload error:', error);
      toast({
        title: "שגיאה",
        description: error.message || "שגיאה בהעלאת הקובץ",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-400 transition-colors">
        <div className="space-y-3">
          <i className="fas fa-file-excel text-3xl text-green-600"></i>
          <div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">העלאת קובץ קבלנים</h3>
            <p className="text-sm text-gray-600 mb-4">
              גרור קובץ Excel לכאן או לחץ לבחירת קובץ
            </p>
            <label htmlFor="contractors-file-upload" className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 cursor-pointer transition-colors">
              <i className="fas fa-upload mr-2"></i>
              בחר קובץ Excel
            </label>
            <input
              id="contractors-file-upload"
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileUpload}
              disabled={uploading}
              className="hidden"
            />
          </div>
          <p className="text-xs text-gray-500">
            פורמטים נתמכים: .xlsx, .xls
          </p>
        </div>
      </div>
      
      {uploading && (
        <div className="flex items-center justify-center space-x-2 text-blue-600">
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
          <p className="text-sm">מעבד קובץ קבלנים...</p>
        </div>
      )}
    </div>
  );
}