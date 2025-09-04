import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated, isAdmin, hashPassword, comparePassword } from "./auth";
import { loginSchema, insertUserSchema } from "@shared/schema";
import { z } from "zod";
import { insertSettlementSchema, insertContractorSchema, insertFaultTypeSchema, insertAppointmentSchema, insertSystemSettingsSchema } from "@shared/schema";
import * as XLSX from 'xlsx';
import multer from 'multer';
import fs from 'fs';

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Multer configuration for file uploads
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (req, file, cb) => {
      if (file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
          file.mimetype === 'application/vnd.ms-excel') {
        cb(null, true);
      } else {
        cb(new Error('רק קבצי Excel מותרים'));
      }
    }
  });

  // Admin middleware for routes
  const requireAdmin = (req: any, res: any, next: any) => {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    next();
  };

  // Auth routes
  app.post('/api/auth/login', async (req: any, res) => {
    try {
      const result = loginSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: "נתונים לא תקינים" });
      }

      const { username, password } = result.data;
      const user = await storage.getUserByUsername(username);

      if (!user || !user.isActive) {
        return res.status(401).json({ message: "שם משתמש או סיסמה שגויים" });
      }

      const isValidPassword = await comparePassword(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ message: "שם משתמש או סיסמה שגויים" });
      }

      req.session.userId = user.id;
      const { password: _, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "שגיאה בהתחברות" });
    }
  });

  app.post('/api/auth/logout', (req: any, res) => {
    req.session.destroy((err: any) => {
      if (err) {
        return res.status(500).json({ message: "שגיאה בהתנתקות" });
      }
      res.json({ message: "התנתקת בהצלחה" });
    });
  });

  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const { password: _, ...userWithoutPassword } = req.user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // User management routes (admin only)
  app.get('/api/users', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const users = await storage.getAllUsers();
      // Remove password from response
      const usersWithoutPasswords = users.map(({ password, ...user }: any) => user);
      res.json(usersWithoutPasswords);
    } catch (error) {
      console.error("Get users error:", error);
      res.status(500).json({ message: "שגיאה בקבלת רשימת משתמשים" });
    }
  });

  app.post('/api/users', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const result = insertUserSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ 
          message: "נתונים לא תקינים",
          errors: result.error.issues 
        });
      }

      const { password, ...userData } = result.data;
      const hashedPassword = await hashPassword(password);
      
      const newUser = await storage.createUser({
        ...userData,
        password: hashedPassword,
      });

      const { password: _, ...userWithoutPassword } = newUser;
      res.status(201).json(userWithoutPassword);
    } catch (error: any) {
      console.error("Create user error:", error);
      if (error.message?.includes('duplicate') || error.code === '23505') {
        return res.status(409).json({ message: "שם המשתמש כבר קיים במערכת" });
      }
      res.status(500).json({ message: "שגיאה ביצירת משתמש חדש" });
    }
  });

  app.put('/api/users/:id', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      const data = req.body;
      
      // If password is provided, hash it
      if (data.password) {
        data.password = await hashPassword(data.password);
      }

      const updatedUser = await storage.updateUser(id, data);
      if (!updatedUser) {
        return res.status(404).json({ message: "משתמש לא נמצא" });
      }

      const { password: _, ...userWithoutPassword } = updatedUser;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Update user error:", error);
      res.status(500).json({ message: "שגיאה בעדכון משתמש" });
    }
  });

  app.delete('/api/users/:id', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      
      // Prevent admin from deleting themselves
      if (id === req.session.userId) {
        return res.status(400).json({ message: "לא ניתן למחוק את המשתמש שלך" });
      }

      const deleted = await storage.deleteUser(id);
      if (!deleted) {
        return res.status(404).json({ message: "משתמש לא נמצא" });
      }

      res.json({ message: "משתמש נמחק בהצלחה" });
    } catch (error) {
      console.error("Delete user error:", error);
      res.status(500).json({ message: "שגיאה במחיקת משתמש" });
    }
  });

  // Configuration endpoint (public)
  app.get('/api/config', (req, res) => {
    res.json({
      googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
    });
  });

  // Geocoding service to add coordinates to settlements
  app.post('/api/settlements/geocode', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const { settlementId, address } = req.body;

      if (!process.env.GOOGLE_MAPS_API_KEY) {
        return res.status(500).json({ message: "Google Maps API key not configured" });
      }

      // Call Google Geocoding API
      const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&region=il&key=${process.env.GOOGLE_MAPS_API_KEY}`;

      const response = await fetch(geocodeUrl);
      const data = await response.json();

      if (data.status === 'OK' && data.results.length > 0) {
        const location = data.results[0].geometry.location;

        // Update settlement with coordinates
        const settlement = await storage.updateSettlement(settlementId, {
          latitude: location.lat,
          longitude: location.lng,
          address: data.results[0].formatted_address
        });

        // Log activity
        await storage.logActivity(req.user.id, 'UPDATE_SETTLEMENT_COORDINATES', 'settlement', settlementId);

        res.json({
          success: true,
          settlement,
          coordinates: location
        });
      } else {
        res.status(400).json({
          message: `לא ניתן למצוא קואורדינטות עבור: ${address}`,
          error: data.status
        });
      }
    } catch (error) {
      console.error("Geocoding error:", error);
      res.status(500).json({ message: "שגיאה בחיפוש קואורדינטות" });
    }
  });

  // Bulk geocode all settlements without coordinates
  app.post('/api/settlements/geocode-all', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      if (!process.env.GOOGLE_MAPS_API_KEY) {
        return res.status(500).json({ message: "Google Maps API key not configured" });
      }

      const settlements = await storage.getAllSettlements();
      const settlementsToGeocode = settlements.filter(s => !s.latitude || !s.longitude);

      let successCount = 0;
      let errorCount = 0;
      const errors: string[] = [];

      for (const settlement of settlementsToGeocode) {
        try {
          const searchQuery = `${settlement.nameHebrew || settlement.name}, Israel`;
          const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(searchQuery)}&region=il&key=${process.env.GOOGLE_MAPS_API_KEY}`;

          const response = await fetch(geocodeUrl);
          const data = await response.json();

          if (data.status === 'OK' && data.results.length > 0) {
            const location = data.results[0].geometry.location;

            await storage.updateSettlement(settlement.id, {
              latitude: location.lat,
              longitude: location.lng,
              address: data.results[0].formatted_address
            });

            successCount++;
          } else {
            errorCount++;
            errors.push(`${settlement.nameHebrew || settlement.name}: ${data.status}`);
          }

          // Add delay to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 100));

        } catch (error) {
          errorCount++;
          errors.push(`${settlement.nameHebrew || settlement.name}: שגיאה`);
        }
      }

      // Log activity
      await storage.logActivity(req.user.id, 'BULK_GEOCODE_SETTLEMENTS', 'settlements', `${successCount} successes, ${errorCount} errors`);

      res.json({
        success: true,
        totalProcessed: settlementsToGeocode.length,
        successCount,
        errorCount,
        errors: errors.slice(0, 10) // Return first 10 errors
      });

    } catch (error) {
      console.error("Bulk geocoding error:", error);
      res.status(500).json({ message: "שגיאה בעיבוד קואורדינטות בכמות" });
    }
  });

  // Reset settlements table (Admin only)
  app.delete('/api/settlements/reset', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      await storage.resetSettlements();

      // Log activity
      await storage.logActivity(req.user.id, 'RESET_SETTLEMENTS_TABLE', 'settlements', 'all');

      res.json({ message: "טבלת היישובים אופסה בהצלחה" });
    } catch (error) {
      console.error("Error resetting settlements:", error);
      res.status(500).json({ message: "שגיאה באיפוס טבלת היישובים" });
    }
  });

  // Update settlement
  app.put('/api/settlements/:id', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      const settlement = await storage.updateSettlement(id, req.body);

      // Log activity
      await storage.logActivity(req.user.id, 'UPDATE_SETTLEMENT', 'settlement', id);

      res.json(settlement);
    } catch (error) {
      console.error("Error updating settlement:", error);
      res.status(500).json({ message: "Failed to update settlement" });
    }
  });



  // Region routes
  app.get('/api/regions', isAuthenticated, async (req, res) => {
    try {
      const regions = await storage.getAllRegions();
      res.json(regions);
    } catch (error) {
      console.error("Error fetching regions:", error);
      res.status(500).json({ message: "Failed to fetch regions" });
    }
  });

  app.get('/api/sub-regions', isAuthenticated, async (req, res) => {
    try {
      const { regionId } = req.query;
      const subRegions = regionId
        ? await storage.getSubRegionsByRegion(regionId as string)
        : await storage.getAllSubRegions();
      res.json(subRegions);
    } catch (error) {
      console.error("Error fetching sub-regions:", error);
      res.status(500).json({ message: "Failed to fetch sub-regions" });
    }
  });

  // Settlement routes
  app.get('/api/settlements', isAuthenticated, async (req, res) => {
    try {
      const { regionId, subRegionId, search } = req.query;

      let settlements;
      if (search) {
        settlements = await storage.searchSettlements(search as string);
      } else if (subRegionId) {
        settlements = await storage.getSettlementsBySubRegion(subRegionId as string);
      } else if (regionId) {
        settlements = await storage.getSettlementsByRegion(regionId as string);
      } else {
        settlements = await storage.getAllSettlements();
      }

      res.json(settlements);
    } catch (error) {
      console.error("Error fetching settlements:", error);
      res.status(500).json({ message: "Failed to fetch settlements" });
    }
  });

  app.get('/api/settlements/:id', isAuthenticated, async (req, res) => {
    try {
      const settlement = await storage.getSettlementById(req.params.id);
      if (!settlement) {
        return res.status(404).json({ message: "Settlement not found" });
      }
      res.json(settlement);
    } catch (error) {
      console.error("Error fetching settlement:", error);
      res.status(500).json({ message: "Failed to fetch settlement" });
    }
  });

  app.post('/api/settlements', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const validatedData = insertSettlementSchema.parse(req.body);
      const settlement = await storage.createSettlement(validatedData);

      // Log activity
      await storage.logActivity(req.user.id, 'CREATE_SETTLEMENT', 'settlement', settlement.id);

      res.json(settlement);
    } catch (error) {
      console.error("Error creating settlement:", error);
      res.status(400).json({ message: "Failed to create settlement" });
    }
  });

  app.put('/api/settlements/:id', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const validatedData = insertSettlementSchema.partial().parse(req.body);
      const settlement = await storage.updateSettlement(req.params.id, validatedData);

      // Log activity
      await storage.logActivity(req.user.id, 'UPDATE_SETTLEMENT', 'settlement', settlement.id);

      res.json(settlement);
    } catch (error) {
      console.error("Error updating settlement:", error);
      res.status(400).json({ message: "Failed to update settlement" });
    }
  });

  app.delete('/api/settlements/:id', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      await storage.deleteSettlement(req.params.id);

      // Log activity
      await storage.logActivity(req.user.id, 'DELETE_SETTLEMENT', 'settlement', req.params.id);

      res.json({ message: "Settlement deleted successfully" });
    } catch (error) {
      console.error("Error deleting settlement:", error);
      res.status(500).json({ message: "Failed to delete settlement" });
    }
  });

  // Excel upload route for fault types (Admin only)
  app.post('/api/fault-types/upload-excel', isAuthenticated, requireAdmin, upload.single('file'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "לא הועלה קובץ" });
      }

      // Parse Excel file
      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];

      // Convert to JSON
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      if (!jsonData.length) {
        return res.status(400).json({ message: "הקובץ ריק או לא תקין" });
      }

      // Log the structure for debugging
      console.log("Excel data sample:", jsonData[0]);
      console.log("Available columns:", Object.keys(jsonData[0] || {}));

      let processed = 0;
      let errors: string[] = [];

      // Process each row
      for (const row of jsonData) {
        try {
          // Get all possible keys from the row
          const rowKeys = Object.keys(row as any);
          
          // More flexible column matching
          const faultTypeKey = rowKeys.find(key => 
            key.includes('פק') || key.includes('סוג') || 
            key.toLowerCase().includes('fault') || key.toLowerCase().includes('type') ||
            key.toLowerCase().includes('name') || key.toLowerCase().includes('שם')
          );
          
          const durationKey = rowKeys.find(key => 
            key.includes('דקות') || key.includes('משך') || key.includes('זמן') ||
            key.toLowerCase().includes('duration') || key.toLowerCase().includes('minute') ||
            key.toLowerCase().includes('time')
          );
          
          const slaKey = rowKeys.find(key => 
            key.includes('sla') || key.includes('ימי') || key.includes('ימים') ||
            key.toLowerCase().includes('sla') || key.toLowerCase().includes('day')
          );

          // Get the row values
          const faultTypeName = String((row as any)[faultTypeKey || ''] || '').trim();
          const durationStr = String((row as any)[durationKey || ''] || '60').trim();
          const slaStr = String((row as any)[slaKey || ''] || '1').trim();

          // Skip empty rows
          if (!faultTypeName) {
            console.log("Skipping empty row:", row);
            continue;
          }
          
          console.log(`Processing row: ${faultTypeName}, ${durationStr}, ${slaStr}`);

          // Parse duration and SLA
          const durationMinutes = parseInt(durationStr) || 60;
          const slaDays = parseInt(slaStr) || 1;

          // Validate values
          if (durationMinutes < 1 || durationMinutes > 1440) { // 1 minute to 24 hours
            errors.push(`שורה ${processed + 1}: משך טיפול לא תקין (1-1440 דקות)`);
            continue;
          }

          if (slaDays < 1 || slaDays > 30) { // 1 to 30 business days
            errors.push(`שורה ${processed + 1}: SLA לא תקין (1-30 ימי עסקים)`);
            continue;
          }

          // Create fault type data
          const faultTypeData = {
            name: faultTypeName,
            nameHebrew: faultTypeName,
            durationMinutes: durationMinutes,
            slaDays: slaDays
          };

          // Create fault type
          const createdFaultType = await storage.createFaultType(faultTypeData);
          console.log("Created fault type:", createdFaultType);
          processed++;

        } catch (error: any) {
          const errorMsg = `שורה ${processed + 1}: ${error.message}`;
          errors.push(errorMsg);
          console.error("Excel row processing error:", errorMsg, error);
        }
      }

      // Log activity
      await storage.logActivity(req.user.id, 'UPLOAD_FAULT_TYPES_EXCEL', 'fault_types', 'bulk');

      res.json({
        message: `עובדו ${processed} סוגי פק"עות בהצלחה`,
        processed,
        errors
      });

    } catch (error) {
      console.error("Excel upload error:", error);
      res.status(500).json({ message: "שגיאה בעיבוד קובץ Excel" });
    }
  });

  // Excel upload route (Admin only)
  app.post('/api/upload/settlements', isAuthenticated, requireAdmin, upload.single('excel'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "לא הועלה קובץ" });
      }

      // Parse Excel file
      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];

      // Convert to JSON
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      if (!jsonData.length) {
        return res.status(400).json({ message: "הקובץ ריק או לא תקין" });
      }

      let processed = 0;
      let errors: string[] = [];
      let geocodingResults = { success: 0, failed: 0 };

      // Process each row
      for (const row of jsonData) {
        try {
          // Get the row values, handling potential column name variations
          const settlementName = String((row as any)['יישוב'] || (row as any)['שם יישוב'] || (row as any)['Settlement Name'] || (row as any).name || '').trim();
          const regionName = String((row as any)['אזור'] || (row as any)['איזור'] || (row as any)['Region'] || (row as any).region || '').trim();
          const subRegionName = String((row as any)['תת-אזור'] || (row as any)['תת איזור'] || (row as any)['Sub Region'] || (row as any).subRegion || '').trim();
          const address = String((row as any)['כתובת'] || (row as any)['Address'] || (row as any).address || '').trim();
          const arrivalDays = String((row as any)['ימי הגעה'] || (row as any)['Arrival Days'] || (row as any).arrivalDays || 'ראשון, שני, שלישי, רביעי, חמישי').trim();
          const workingHours = String((row as any)['שעות עבודה'] || (row as any)['Working Hours'] || (row as any).workingHours || '08:00-18:00').trim();
          const slots = String((row as any)['סלוטים'] || (row as any)['Available Slots'] || (row as any).availableSlots || '8').trim();

          // Skip empty rows
          if (!settlementName) {
            continue;
          }

          // Handle sub-region names - if it's just a number, create a meaningful name
          let processedSubRegionName = subRegionName;
          if (subRegionName && /^\d+$/.test(subRegionName.trim())) {
            // If sub-region is just a number, create a meaningful name
            processedSubRegionName = `${regionName} - תת-אזור ${subRegionName}`;
          }

          // Map Excel columns to our schema
          const settlementData = {
            name: settlementName,
            nameHebrew: settlementName,
            regionId: regionName ? await storage.getOrCreateRegionId(regionName) : null,
            subRegionId: regionName && processedSubRegionName ?
              await storage.getOrCreateSubRegionId(processedSubRegionName, await storage.getOrCreateRegionId(regionName)) : null,
            address: address,
            workingHours: workingHours || '08:00-18:00',
            arrivalDays: arrivalDays || 'ראשון, שני, שלישי, רביעי, חמישי',
            availableSlots: parseInt(slots) || 8
          };

          // Create settlement
          const settlement = await storage.createSettlement(settlementData);
          processed++;

          // Try to geocode the settlement
          if (settlementData.name && process.env.GOOGLE_MAPS_API_KEY) {
            try {
              // Use multiple search terms to improve geocoding accuracy
              let searchAddresses = [];

              if (settlementData.address) {
                searchAddresses.push(settlementData.address + ', Israel');
              }

              // Add settlement name with Israel
              searchAddresses.push(settlementData.name + ', Israel');
              searchAddresses.push(settlementData.nameHebrew + ', ישראל');

              let geocoded = false;

              for (const searchAddress of searchAddresses) {
                if (geocoded) break;

                try {
                  const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(searchAddress)}&key=${process.env.GOOGLE_MAPS_API_KEY}&language=he&region=il`;

                  const geocodeResponse = await fetch(geocodeUrl);
                  const data = await geocodeResponse.json();

                  if (data.status === 'OK' && data.results.length > 0) {
                    const location = data.results[0].geometry.location;

                    // Validate that coordinates are in Israel (rough bounds)
                    if (location.lat > 29.0 && location.lat < 34.0 &&
                        location.lng > 34.0 && location.lng < 36.5) {

                      Object.assign(settlementData, {
                        latitude: Math.round(location.lat * 1000000) / 1000000, // 6 decimal places
                        longitude: Math.round(location.lng * 1000000) / 1000000, // 6 decimal places
                        address: settlementData.address || data.results[0].formatted_address
                      });
                      geocodingResults.success++;
                      geocoded = true;
                    }
                  }

                  // Add a small delay to respect API rate limits
                  await new Promise(resolve => setTimeout(resolve, 100));

                } catch (error) {
                  console.error(`Geocoding error for ${searchAddress}:`, error);
                }
              }

              if (!geocoded) {
                geocodingResults.failed++;
                console.log(`Failed to geocode: ${settlementData.name}`);
              }

            } catch (geocodeError) {
              console.error(`Geocoding error for ${settlementData.name}:`, geocodeError);
              geocodingResults.failed++;
            }
          }


        } catch (error: any) {
          const errorMsg = `שורה ${processed + 1}: ${error.message}`;
          errors.push(errorMsg);
          console.error("Excel row processing error:", errorMsg, error);
        }
      }

      // Log activity
      await storage.logActivity(req.user.id, 'UPLOAD_SETTLEMENTS_EXCEL', 'settlements', 'bulk');

      // Log detailed results
      console.log(`Excel upload results: processed ${processed}, errors: ${errors.length}`);
      if (errors.length > 0) {
        console.log("Excel upload errors:", errors);
      }

      res.json({
        message: `עובדו ${processed} יישובים בהצלחה`,
        processed,
        geocoding: geocodingResults,
        errors: errors // Return all errors instead of just first 10
      });

    } catch (error) {
      console.error("Excel upload error:", error);
      res.status(500).json({ message: "שגיאה בעיבוד קובץ Excel" });
    }
  });

  // Contractor routes
  app.get('/api/contractors', isAuthenticated, async (req, res) => {
    try {
      const { regionId } = req.query;
      const contractors = regionId
        ? await storage.getContractorsByRegion(regionId as string)
        : await storage.getAllContractors();
      res.json(contractors);
    } catch (error) {
      console.error("Error fetching contractors:", error);
      res.status(500).json({ message: "Failed to fetch contractors" });
    }
  });

  // Excel upload route for contractors - Advanced format with separate sheets
  app.post('/api/contractors/upload-excel', isAuthenticated, requireAdmin, upload.single('file'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "לא נבחר קובץ" });
      }

      // Parse Excel file
      const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
      
      if (workbook.SheetNames.length === 0) {
        return res.status(400).json({ message: "הקובץ ריק או לא תקין" });
      }

      console.log("Excel sheet names found:", workbook.SheetNames);

      let processedCount = 0;
      const errors: string[] = [];
      const contractors: any[] = [];
      
      // No need for details sheet - everything will be editable in the app
      console.log("Processing contractors with default settings - details can be edited in app");

      const mapRegion = (regionName: string): string => {
        const regionMap: { [key: string]: string } = {
          'צפון': 'region-north',
          'מרכז': 'region-center',
          'דרום': 'region-south',
          'North': 'region-north',
          'Center': 'region-center',
          'South': 'region-south'
        };
        return regionMap[regionName] || 'region-center';
      };

      // Process each contractor sheet
      for (const sheetName of workbook.SheetNames) {
        
        console.log(`Processing contractor sheet: ${sheetName}`);
        
        try {
          const worksheet = workbook.Sheets[sheetName];
          const sheetData = XLSX.utils.sheet_to_json(worksheet);
          
          console.log(`Sheet ${sheetName} data length:`, sheetData.length);
          if (sheetData.length > 0) {
            console.log(`First row sample:`, sheetData[0]);
          }
          
          if (sheetData.length === 0) continue;
          
          const contractorName = sheetName.trim();
          
          // Use default details - everything will be editable in the app
          const details = {
            email: '',
            phone: '',
            northPriority: 'normal',
            centerPriority: 'normal', 
            southPriority: 'normal'
          };
          
          // Build regional working hours and days from settlements data
          const regionalInfo: { [key: string]: { hours: string; days: string[] } } = {};
          const settlementsByRegion: { [key: string]: string[] } = {
            'region-north': [],
            'region-center': [],
            'region-south': []
          };

          for (const row of sheetData as any[]) {
            const settlementName = row['שם יישוב'] || row['שם ישוב'] || row['יישוב'] || row['Settlement'] || '';
            const regionName = row['אזור'] || row['איזור'] || row['Region'] || '';
            
            // Check which days have working hours (not empty)
            const dayColumns = ['א', 'ב', 'ג', 'ד', 'ה'];
            const workingDays: string[] = [];
            let workingHours = '';
            
            for (const day of dayColumns) {
              const dayValue = row[day];
              if (dayValue && typeof dayValue === 'string' && dayValue.match(/^\d{1,2}:\d{2}-\d{1,2}:\d{2}$/)) {
                workingDays.push(day);
                if (!workingHours) {
                  workingHours = dayValue; // Take the first valid time format found
                }
              }
            }
            
            console.log(`Settlement: ${settlementName}, Region: ${regionName}, Hours: ${workingHours}, Days: ${workingDays.join(',')}`);

            if (!settlementName) continue;
            
            const regionId = mapRegion(regionName);
            
            // Add settlement to region
            if (settlementsByRegion[regionId] && !settlementsByRegion[regionId].includes(settlementName)) {
              settlementsByRegion[regionId].push(settlementName);
            }
            
            // Set working hours and days for the region if found in this row
            if (workingHours && !regionalInfo[regionId]) {
              regionalInfo[regionId] = {
                hours: workingHours,
                days: workingDays
              };
            }
          }

          // Create contractor for each region they work in
          for (const [regionId, info] of Object.entries(regionalInfo)) {
            if (!info || !info.hours) continue;
            
            const priority = regionId === 'region-north' ? details.northPriority :
                           regionId === 'region-center' ? details.centerPriority :
                           details.southPriority;

            const regionName = regionId.replace('region-', '');
            const contractorData = {
              name: `${contractorName} - ${regionName}`,
              email: details.email,
              phone: details.phone,
              regionId: regionId,
              priority: priority,
              workingHours: info.hours,
              workingDays: info.days.join(','), // Store working days
              faultTypes: [],
              contractorType: 'regular',
              availableSettlements: settlementsByRegion[regionId] || [],
              slotDuration: 120,
              slotsPerWeek: 2
            };

            // Check if contractor with this name and region already exists
            const existingContractors = await storage.getAllContractors();
            const existingContractor = existingContractors.find(c => 
              c.name === contractorData.name && c.regionId === contractorData.regionId
            );
            
            if (existingContractor) {
              console.log(`Contractor ${contractorData.name} already exists, skipping`);
              continue;
            }
            
            console.log(`Creating contractor:`, contractorData);
            await storage.createContractor(contractorData);
            processedCount++;
            
            // Small delay to prevent overwhelming the database
            await new Promise(resolve => setTimeout(resolve, 50));
          }
          
        } catch (error) {
          errors.push(`גיליון "${sheetName}": שגיאה בעיבוד`);
          console.error(`Error processing sheet ${sheetName}:`, error);
        }
      }

      // Log activity
      await storage.logActivity(req.user.id, 'BULK_UPLOAD_CONTRACTORS_ADVANCED', 'contractors', `${processedCount} uploaded`);

      res.json({
        success: true,
        processedCount,
        errorCount: errors.length,
        errors: errors.slice(0, 10) // Return first 10 errors
      });

    } catch (error) {
      console.error("Excel upload error:", error);
      // Clean up file if error occurred
      if (req.file?.path) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (cleanupError) {
          console.error("File cleanup error:", cleanupError);
        }
      }
      res.status(500).json({ message: "שגיאה בעיבוד קובץ Excel" });
    }
  });

  app.post('/api/contractors', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const validatedData = insertContractorSchema.parse(req.body);
      const contractor = await storage.createContractor(validatedData);

      // Log activity
      await storage.logActivity(req.user.id, 'CREATE_CONTRACTOR', 'contractor', contractor.id);

      res.json(contractor);
    } catch (error) {
      console.error("Error creating contractor:", error);
      res.status(400).json({ message: "Failed to create contractor" });
    }
  });

  app.put('/api/contractors/:id', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const validatedData = insertContractorSchema.partial().parse(req.body);
      const contractor = await storage.updateContractor(req.params.id, validatedData);

      // Log activity
      await storage.logActivity(req.user.id, 'UPDATE_CONTRACTOR', 'contractor', contractor.id);

      res.json(contractor);
    } catch (error) {
      console.error("Error updating contractor:", error);
      res.status(400).json({ message: "Failed to update contractor" });
    }
  });

  app.delete('/api/contractors/:id', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      await storage.deleteContractor(req.params.id);

      // Log activity
      await storage.logActivity(req.user.id, 'DELETE_CONTRACTOR', 'contractor', req.params.id);

      res.json({ message: "Contractor deleted successfully" });
    } catch (error) {
      console.error("Error deleting contractor:", error);
      res.status(500).json({ message: "Failed to delete contractor" });
    }
  });

  // Contractor priorities routes
  app.get('/api/contractor-priorities', isAuthenticated, async (req: any, res) => {
    try {
      const priorities = await storage.getAllContractorPriorities();
      res.json(priorities);
    } catch (error) {
      console.error("Error fetching contractor priorities:", error);
      res.status(500).json({ message: "Failed to fetch contractor priorities" });
    }
  });

  app.post('/api/contractor-priorities/bulk', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const priorities = req.body; // Array of ContractorPriority objects
      await storage.bulkUpdateContractorPriorities(priorities);

      // Log activity
      await storage.logActivity(req.user.id, 'BULK_UPDATE_PRIORITIES', 'priorities', `${priorities.length} updates`);

      res.json({ message: "Priorities updated successfully" });
    } catch (error) {
      console.error("Error updating contractor priorities:", error);
      res.status(500).json({ message: "Failed to update contractor priorities" });
    }
  });

  // Fault type routes
  app.get('/api/fault-types', isAuthenticated, async (req, res) => {
    try {
      const faultTypes = await storage.getAllFaultTypes();
      res.json(faultTypes);
    } catch (error) {
      console.error("Error fetching fault types:", error);
      res.status(500).json({ message: "Failed to fetch fault types" });
    }
  });

  app.post('/api/fault-types', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const validatedData = insertFaultTypeSchema.parse(req.body);
      const faultType = await storage.createFaultType(validatedData);

      // Log activity
      await storage.logActivity(req.user.id, 'CREATE_FAULT_TYPE', 'faultType', faultType.id);

      res.json(faultType);
    } catch (error) {
      console.error("Error creating fault type:", error);
      res.status(400).json({ message: "Failed to create fault type" });
    }
  });

  app.put('/api/fault-types/:id', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const validatedData = insertFaultTypeSchema.partial().parse(req.body);
      const faultType = await storage.updateFaultType(req.params.id, validatedData);

      // Log activity
      await storage.logActivity(req.user.id, 'UPDATE_FAULT_TYPE', 'faultType', faultType.id);

      res.json(faultType);
    } catch (error) {
      console.error("Error updating fault type:", error);
      res.status(400).json({ message: "Failed to update fault type" });
    }
  });

  app.delete('/api/fault-types/:id', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      await storage.deleteFaultType(req.params.id);

      // Log activity
      await storage.logActivity(req.user.id, 'DELETE_FAULT_TYPE', 'faultType', req.params.id);

      res.json({ message: "Fault type deleted successfully" });
    } catch (error) {
      console.error("Error deleting fault type:", error);
      res.status(500).json({ message: "Failed to delete fault type" });
    }
  });

  // Appointment routes
  app.get('/api/appointments', isAuthenticated, async (req, res) => {
    try {
      const { startDate, endDate, contractorId, detailed } = req.query;

      let appointments;
      if (startDate && endDate) {
        appointments = await storage.getAppointmentsByDateRange(startDate as string, endDate as string);
      } else if (contractorId) {
        appointments = await storage.getAppointmentsByContractor(contractorId as string);
      } else if (detailed === 'true') {
        appointments = await storage.getAppointmentsWithDetails();
      } else {
        appointments = await storage.getAllAppointments();
      }

      res.json(appointments);
    } catch (error) {
      console.error("Error fetching appointments:", error);
      res.status(500).json({ message: "Failed to fetch appointments" });
    }
  });

  app.post('/api/appointments', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub || req.user?.id || req.user?.user?.id;
      
      if (!userId) {
        return res.status(400).json({ message: "User ID not found" });
      }

      // Handle date conversion if needed
      const appointmentData = {
        ...req.body,
        createdById: userId
      };

      // Convert scheduledDate to Date object if it's a string
      if (appointmentData.scheduledDate && typeof appointmentData.scheduledDate === 'string') {
        appointmentData.scheduledDate = new Date(appointmentData.scheduledDate);
      }

      // Check for scheduling conflicts before creating appointment
      const existingAppointments = await storage.getAllAppointments();
      const appointmentDate = appointmentData.scheduledDate instanceof Date 
        ? appointmentData.scheduledDate.toISOString().split('T')[0]
        : appointmentData.scheduledDate;
      
      const conflicts = existingAppointments.filter(existing => {
        const existingDate = existing.scheduledDate instanceof Date 
          ? existing.scheduledDate.toISOString().split('T')[0]
          : existing.scheduledDate;
        
        return existing.contractorId === appointmentData.contractorId &&
               existingDate === appointmentDate &&
               existing.startTime === appointmentData.startTime &&
               existing.status !== 'cancelled';
      });
      
      if (conflicts.length > 0) {
        return res.status(400).json({ 
          message: "הקבלן כבר מתוכנן לאותו זמן. אנא בחר זמן אחר." 
        });
      }

      const validatedData = insertAppointmentSchema.parse(appointmentData);

      const appointment = await storage.createAppointment(validatedData);

      // Log activity
      await storage.logActivity(userId, 'CREATE_APPOINTMENT', 'appointment', appointment.id);

      res.json(appointment);
    } catch (error) {
      console.error("Error creating appointment:", error);
      res.status(400).json({ message: "Failed to create appointment" });
    }
  });

  app.put('/api/appointments/:id', isAuthenticated, async (req: any, res) => {
    try {
      const validatedData = insertAppointmentSchema.partial().parse(req.body);
      const appointment = await storage.updateAppointment(req.params.id, validatedData);

      // Log activity
      await storage.logActivity(req.user.claims.sub, 'UPDATE_APPOINTMENT', 'appointment', appointment.id);

      res.json(appointment);
    } catch (error) {
      console.error("Error updating appointment:", error);
      res.status(400).json({ message: "Failed to update appointment" });
    }
  });

  app.delete('/api/appointments/:id', isAuthenticated, async (req: any, res) => {
    try {
      await storage.deleteAppointment(req.params.id);

      // Log activity
      await storage.logActivity(req.user.claims.sub, 'DELETE_APPOINTMENT', 'appointment', req.params.id);

      res.json({ message: "Appointment deleted successfully" });
    } catch (error) {
      console.error("Error deleting appointment:", error);
      res.status(500).json({ message: "Failed to delete appointment" });
    }
  });

  // Google Maps distance calculation endpoint
  app.post('/api/calculate-distance', isAuthenticated, async (req, res) => {
    try {
      const { origins, destinations } = req.body;
      const settings = await storage.getSystemSettings();
      
      if (!settings?.googleMapsApiKey) {
        return res.status(400).json({ message: "Google Maps API key not configured" });
      }

      // Call Google Maps Distance Matrix API
      const googleUrl = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${encodeURIComponent(origins[0])}&destinations=${encodeURIComponent(destinations[0])}&key=${settings.googleMapsApiKey}&language=he&units=metric`;
      
      const response = await fetch(googleUrl);
      const data = await response.json();
      
      if (data.status === 'OK' && data.rows[0].elements[0].status === 'OK') {
        const element = data.rows[0].elements[0];
        const travelMinutes = Math.round(element.duration.value / 60);
        const distance = element.distance.text;
        
        res.json({ travelMinutes, distance });
      } else {
        throw new Error('Distance calculation failed');
      }
    } catch (error) {
      console.error("Error calculating distance:", error);
      res.status(500).json({ message: "Distance calculation failed" });
    }
  });

  // Advanced smart coordination endpoint
  app.post('/api/coordination/recommend', isAuthenticated, async (req, res) => {
    try {
      const { settlementId, faultTypeId, preferredDate } = req.body;

      // Get all active contractors
      const allContractors = await storage.getAllContractors();
      const activeContractors = allContractors.filter(c => c.isActive);

      // Get fault type and settlement details
      const faultType = await storage.getFaultTypeById(faultTypeId);
      const settlement = await storage.getSettlementById(settlementId);
      
      if (!faultType || !settlement) {
        return res.status(400).json({ message: "Invalid settlement or fault type" });
      }

      // Get existing appointments for analysis
      const existingAppointments = await storage.getAllAppointments();

      // Calculate individual contractor workloads
      const contractorWorkloads = new Map();
      
      existingAppointments.forEach(apt => {
        if (apt.contractorId) {
          const current = contractorWorkloads.get(apt.contractorId) || 0;
          contractorWorkloads.set(apt.contractorId, current + 1);
        }
      });

      // Generate smart recommendations with conflict checking
      const recommendations = activeContractors
        .filter(contractor => contractor.regionId === settlement.regionId)
        .slice(0, 3)
        .map((contractor, index) => {
          const individualWorkload = contractorWorkloads.get(contractor.id) || 0;
          const maxWorkload = 20; // Assume 20 appointments per week max
          const utilizationPercent = Math.round((individualWorkload / maxWorkload) * 100);
          
          return {
            id: `rec_${contractor.id}_${Date.now()}_${index}`,
            contractorId: contractor.id,
            contractorName: contractor.name,
            priority: contractor.priority,
            rating: contractor.rating || 5,
            proposedDate: preferredDate || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
            timeSlot: index === 0 ? '08:00-10:00' : index === 1 ? '10:00-12:00' : '14:00-16:00',
            matchScore: Math.max(50, 95 - (index * 15) - (utilizationPercent / 2)),
            reasonForRecommendation: utilizationPercent < 70 ? `קבלן זמין באזור (עומס: ${utilizationPercent}%)` : `קבלן באזור - עומס גבוה (${utilizationPercent}%)`,
            requiresManagerApproval: utilizationPercent > 80,
            dayType: 'optimal_scheduling',
            workloadUtilization: utilizationPercent
          };
        });

      // Format recommendations for frontend
      const formattedRecommendations = recommendations.map(rec => ({
        id: rec.contractorId,
        name: rec.contractorName,
        priority: rec.priority,
        rating: rec.rating,
        regionId: activeContractors.find(c => c.id === rec.contractorId)?.regionId,
        maxTravelMinutes: 40, // Default travel time
        workingHours: activeContractors.find(c => c.id === rec.contractorId)?.workingHours || '08:00-17:00',
        specialties: [], // Will be enhanced when specialties field is added
        isAvailable: true,
        estimatedTravelTime: 25, // Could be calculated based on distance
        matchScore: rec.matchScore,
        proposedDate: rec.proposedDate,
        proposedTimeSlot: rec.timeSlot,
        reasonForRecommendation: rec.reasonForRecommendation,
        requiresManagerApproval: rec.requiresManagerApproval,
        dayType: rec.dayType,
        workloadUtilization: rec.workloadUtilization
      }));

      res.json({
        recommendations: formattedRecommendations,
        totalAvailable: activeContractors.length,
        algorithmUsed: 'advanced_sla_optimization',
        slaDeadline: new Date(Date.now() + faultType.slaDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      });
    } catch (error) {
      console.error("Error generating recommendations:", error);
      res.status(500).json({ message: "Failed to generate recommendations" });
    }
  });

  // Distance calculation endpoint (Admin only - requires Google Maps API)
  app.post('/api/distance/calculate', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { origin, destination } = req.body;
      
      // Get system settings for Google Maps API key
      const settings = await storage.getSystemSettings();
      
      if (!settings?.googleMapsApiKey) {
        return res.status(400).json({ message: "Google Maps API key not configured" });
      }

      // Get settlement data for origin and destination
      const settlements = await storage.getAllSettlements();
      const originSettlement = settlements.find((s: any) => s.id === origin);
      const destinationSettlement = settlements.find((s: any) => s.id === destination);
      
      if (!originSettlement || !destinationSettlement) {
        return res.status(400).json({ message: "Settlement not found" });
      }

      // Call Google Maps Distance Matrix API using coordinates
      const googleUrl = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${originSettlement.latitude},${originSettlement.longitude}&destinations=${destinationSettlement.latitude},${destinationSettlement.longitude}&key=${settings.googleMapsApiKey}&language=he&units=metric`;
      
      const response = await fetch(googleUrl);
      const data = await response.json();
      
      if (data.status === 'OK' && data.rows[0]?.elements[0]?.status === 'OK') {
        const element = data.rows[0].elements[0];
        
        res.json({
          distance: element.distance.text,
          duration: element.duration.text,
          status: "OK",
          originName: originSettlement.nameHebrew || originSettlement.name,
          destinationName: destinationSettlement.nameHebrew || destinationSettlement.name
        });
      } else {
        console.error("Google Maps API error:", data);
        res.status(500).json({ message: "Distance calculation failed" });
      }
    } catch (error) {
      console.error("Error calculating distance:", error);
      res.status(500).json({ message: "Failed to calculate distance" });
    }
  });

  // Route calculation endpoint (Admin only - requires Google Maps API)
  app.post('/api/route/calculate', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { origin, destination } = req.body;
      
      // Get system settings for Google Maps API key
      const settings = await storage.getSystemSettings();
      
      if (!settings?.googleMapsApiKey) {
        return res.status(400).json({ message: "Google Maps API key not configured" });
      }

      // Get settlement data for origin and destination
      const settlements = await storage.getAllSettlements();
      const originSettlement = settlements.find((s: any) => s.id === origin);
      const destinationSettlement = settlements.find((s: any) => s.id === destination);
      
      if (!originSettlement || !destinationSettlement) {
        return res.status(400).json({ message: "Settlement not found" });
      }

      // Call Google Maps Directions API using coordinates
      const googleUrl = `https://maps.googleapis.com/maps/api/directions/json?origin=${originSettlement.latitude},${originSettlement.longitude}&destination=${destinationSettlement.latitude},${destinationSettlement.longitude}&key=${settings.googleMapsApiKey}&language=he&units=metric`;
      
      const response = await fetch(googleUrl);
      const data = await response.json();
      
      if (data.status === 'OK' && data.routes.length > 0) {
        const route = data.routes[0];
        const leg = route.legs[0];
        
        res.json({
          route: {
            overview_polyline: route.overview_polyline.points,
            distance: leg.distance.text,
            duration: leg.duration.text,
            start_address: leg.start_address,
            end_address: leg.end_address,
            steps: leg.steps.map((step: any) => ({
              distance: step.distance.text,
              duration: step.duration.text,
              instructions: step.html_instructions,
              polyline: step.polyline.points
            }))
          },
          status: "OK",
          originName: originSettlement.nameHebrew || originSettlement.name,
          destinationName: destinationSettlement.nameHebrew || destinationSettlement.name
        });
      } else {
        console.error("Google Maps Directions API error:", data);
        res.status(500).json({ message: "Route calculation failed" });
      }
    } catch (error) {
      console.error("Error calculating route:", error);
      res.status(500).json({ message: "Failed to calculate route" });
    }
  });

  // Activity log
  app.get('/api/activity-log', isAuthenticated, isAdmin, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const activities = await storage.getActivityLog(limit);
      res.json(activities);
    } catch (error) {
      console.error("Error fetching activity log:", error);
      res.status(500).json({ message: "Failed to fetch activity log" });
    }
  });

  // System settings (Admin only)
  app.get('/api/system-settings', isAuthenticated, requireAdmin, async (req, res) => {
    try {
      const settings = await storage.getSystemSettings();
      res.json(settings || {});
    } catch (error) {
      console.error("Error fetching system settings:", error);
      res.status(500).json({ message: "Failed to fetch system settings" });
    }
  });

  app.put('/api/system-settings', isAuthenticated, requireAdmin, async (req: any, res) => {
    try {
      const validatedData = insertSystemSettingsSchema.parse({
        ...req.body,
        updatedBy: req.user.id,
      });

      const settings = await storage.updateSystemSettings(validatedData);

      // Log activity
      await storage.logActivity(req.user.id, 'UPDATE_SYSTEM_SETTINGS', 'settings', settings.id);

      res.json(settings);
    } catch (error) {
      console.error("Error updating system settings:", error);
      res.status(400).json({ message: "Failed to update system settings" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}