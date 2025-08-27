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
      
      // Parse with header row included to see exact column names
      const data = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

      console.log('Excel columns found:', Object.keys(data[0] || {}));
      console.log('First few rows:', data.slice(0, 3));

      return data.map((row: any) => {
        // Handle various possible column names
        const settlementName = String(row['יישוב'] || row['שם יישוב'] || row['Settlement Name'] || '').trim();
        const regionName = String(row['אזור'] || row['איזור'] || row['Region'] || '').trim();
        const subRegionName = String(row['תת-אזור'] || row['תת איזור'] || row['Sub Region'] || '').trim();
        const address = String(row['כתובת'] || row['Address'] || '').trim();
        const coordinates = this.parseCoordinates(row['קואורדינטות'] || row['Coordinates'] || '');
        const arrivalDays = String(row['ימי הגעה'] || row['Arrival Days'] || '').trim();
        const contractor1 = String(row['קבלן 1'] || row['Contractor 1'] || '').trim();
        const contractor2 = String(row['קבלן 2'] || row['Contractor 2'] || '').trim();
        const slots = this.parseSlots(row['סלוטים'] || row['Slots'] || row['Available Slots'] || '8');
        
        return {
          nameHebrew: settlementName,
          name: settlementName,
          region: regionName,
          subRegion: subRegionName,
          address: address,
          latitude: coordinates?.latitude,
          longitude: coordinates?.longitude,
          arrivalDays: arrivalDays,
          contractor1: contractor1,
          contractor2: contractor2,
          slots: slots,
        };
      }).filter(settlement => settlement.name.trim() !== ''); // Filter out empty rows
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
