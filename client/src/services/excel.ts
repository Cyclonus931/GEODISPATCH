import * as XLSX from 'xlsx';

export interface SettlementData {
  יישוב: string;
  אזור: string;
  'תת-אזור': string;
  כתובת: string;
  קואורדינטות: string;
  'ימי הגעה': string;
  'קבלן 1': string;
  'קבלן 2': string;
  סלוטים: string;
}

export interface ParsedSettlement {
  nameHebrew: string;
  name: string;
  region: string;
  subRegion: string;
  address: string;
  latitude?: number;
  longitude?: number;
  arrivalDays: string;
  contractor1: string;
  contractor2: string;
  slots: number;
}

export class ExcelService {
  static parseSettlementsFile(fileBuffer: ArrayBuffer): ParsedSettlement[] {
    try {
      const workbook = XLSX.read(fileBuffer, { type: 'array' });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const data: SettlementData[] = XLSX.utils.sheet_to_json(worksheet);

      return data.map(row => {
        const coordinates = this.parseCoordinates(row.קואורדינטות);
        
        return {
          nameHebrew: row.יישוב || '',
          name: row.יישוב || '', // Use Hebrew name as fallback
          region: row.אזור || '',
          subRegion: row['תת-אזור'] || '',
          address: row.כתובת || '',
          latitude: coordinates?.latitude,
          longitude: coordinates?.longitude,
          arrivalDays: row['ימי הגעה'] || '',
          contractor1: row['קבלן 1'] || '',
          contractor2: row['קבלן 2'] || '',
          slots: this.parseSlots(row.סלוטים),
        };
      });
    } catch (error) {
      console.error('Excel parsing error:', error);
      throw new Error('שגיאה בפירוק קובץ האקסל');
    }
  }

  private static parseCoordinates(coordinatesStr: string): { latitude: number; longitude: number } | null {
    if (!coordinatesStr) return null;
    
    try {
      // Support multiple formats: "lat,lng" or "lat, lng" or "lat lng"
      const parts = coordinatesStr.split(/[,\s]+/).map(part => part.trim());
      
      if (parts.length >= 2) {
        const latitude = parseFloat(parts[0]);
        const longitude = parseFloat(parts[1]);
        
        if (!isNaN(latitude) && !isNaN(longitude)) {
          return { latitude, longitude };
        }
      }
      
      return null;
    } catch (error) {
      console.error('Coordinate parsing error:', error);
      return null;
    }
  }

  private static parseSlots(slotsStr: string): number {
    if (!slotsStr) return 8; // Default value
    
    const parsed = parseInt(slotsStr.toString());
    return isNaN(parsed) ? 8 : parsed;
  }

  static validateSettlementsData(settlements: ParsedSettlement[]): string[] {
    const errors: string[] = [];
    
    settlements.forEach((settlement, index) => {
      if (!settlement.nameHebrew.trim()) {
        errors.push(`שורה ${index + 2}: שם יישוב חסר`);
      }
      
      if (!settlement.region.trim()) {
        errors.push(`שורה ${index + 2}: אזור חסר`);
      }
      
      if (!settlement.subRegion.trim()) {
        errors.push(`שורה ${index + 2}: תת-אזור חסר`);
      }
      
      if (settlement.slots < 1 || settlement.slots > 24) {
        errors.push(`שורה ${index + 2}: מספר סלוטים לא תקין (1-24)`);
      }
    });
    
    return errors;
  }

  static exportSettlementsToExcel(settlements: any[]): Blob {
    const exportData = settlements.map(settlement => ({
      'יישוב': settlement.nameHebrew || settlement.name,
      'אזור': settlement.region?.nameHebrew || settlement.region?.name || '',
      'תת-אזור': settlement.subRegion?.nameHebrew || settlement.subRegion?.name || '',
      'כתובת': settlement.address || '',
      'קואורדינטות': settlement.latitude && settlement.longitude 
        ? `${settlement.latitude},${settlement.longitude}` 
        : '',
      'ימי הגעה': settlement.arrivalDays || '',
      'שעות עבודה': settlement.workingHours || '',
      'סלוטים זמינים': settlement.availableSlots || 0,
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'יישובים');

    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  static downloadExcelFile(blob: Blob, filename: string) {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
}
