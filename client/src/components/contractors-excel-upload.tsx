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
    <div className="space-y-2">
      <Input
        type="file"
        accept=".xlsx,.xls"
        onChange={handleFileUpload}
        disabled={uploading}
        className="text-sm"
      />
      {uploading && (
        <p className="text-sm text-blue-600">מעבד קובץ...</p>
      )}
    </div>
  );
}