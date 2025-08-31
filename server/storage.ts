import {
  users,
  regions,
  subRegions,
  settlements,
  faultTypes,
  contractors,
  contractorSpecialties,
  settlementContractors,
  appointments,
  activityLog,
  systemSettings,
  contractorPriorities,
  type User,
  type InsertUser,
  type Region,
  type SubRegion,
  type Settlement,
  type FaultType,
  type Contractor,
  type Appointment,
  type ActivityLog,
  type InsertRegion,
  type InsertSubRegion,
  type InsertSettlement,
  type InsertFaultType,
  type InsertContractor,
  type InsertAppointment,
  type SystemSettings,
  type InsertSystemSettings,
  type ContractorPriority,
  type InsertContractorPriority,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, or, desc, asc, inArray, sql, like } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUserById(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<InsertUser>): Promise<User>;
  deleteUser(id: string): Promise<boolean>;
  
  // Region operations
  getAllRegions(): Promise<Region[]>;
  getAllSubRegions(): Promise<SubRegion[]>;
  getSubRegionsByRegion(regionId: string): Promise<SubRegion[]>;
  createRegion(region: InsertRegion): Promise<Region>;
  createSubRegion(subRegion: InsertSubRegion): Promise<SubRegion>;
  getOrCreateRegionId(name: string): Promise<string>;
  getOrCreateSubRegionId(name: string, regionId: string): Promise<string>;
  
  // Settlement operations
  getAllSettlements(): Promise<Settlement[]>;
  getSettlementById(id: string): Promise<Settlement | undefined>;
  getSettlementsByRegion(regionId: string): Promise<Settlement[]>;
  getSettlementsBySubRegion(subRegionId: string): Promise<Settlement[]>;
  searchSettlements(searchTerm: string): Promise<Settlement[]>;
  createSettlement(settlement: InsertSettlement): Promise<Settlement>;
  updateSettlement(id: string, settlement: Partial<InsertSettlement>): Promise<Settlement>;
  deleteSettlement(id: string): Promise<void>;
  resetSettlements(): Promise<void>;
  
  // Contractor operations
  getAllContractors(): Promise<Contractor[]>;
  getContractorById(id: string): Promise<Contractor | undefined>;
  getContractorsByRegion(regionId: string): Promise<Contractor[]>;
  getAvailableContractors(date: string, startTime: string, endTime: string): Promise<Contractor[]>;
  createContractor(contractor: InsertContractor): Promise<Contractor>;
  updateContractor(id: string, contractor: Partial<InsertContractor>): Promise<Contractor>;
  deleteContractor(id: string): Promise<void>;
  
  // Fault type operations
  getAllFaultTypes(): Promise<FaultType[]>;
  getFaultTypeById(id: string): Promise<FaultType | undefined>;
  createFaultType(faultType: InsertFaultType): Promise<FaultType>;
  updateFaultType(id: string, faultType: Partial<InsertFaultType>): Promise<FaultType>;
  deleteFaultType(id: string): Promise<void>;
  
  // Appointment operations
  getAllAppointments(): Promise<Appointment[]>;
  getAppointmentById(id: string): Promise<Appointment | undefined>;
  getAppointmentsByDateRange(startDate: string, endDate: string): Promise<Appointment[]>;
  getAppointmentsByContractor(contractorId: string, date?: string): Promise<Appointment[]>;
  createAppointment(appointment: InsertAppointment): Promise<Appointment>;
  updateAppointment(id: string, appointment: Partial<InsertAppointment>): Promise<Appointment>;
  deleteAppointment(id: string): Promise<void>;
  
  // Specialty and settlement-contractor relationships
  setContractorSpecialties(contractorId: string, faultTypeIds: string[]): Promise<void>;
  getContractorSpecialties(contractorId: string): Promise<FaultType[]>;
  setSettlementContractors(settlementId: string, contractorIds: string[]): Promise<void>;
  getSettlementContractors(settlementId: string): Promise<Contractor[]>;
  
  // Activity logging
  logActivity(userId: string, action: string, entityType?: string, entityId?: string, details?: any): Promise<void>;
  getActivityLog(limit?: number): Promise<ActivityLog[]>;
  
  // System settings
  getSystemSettings(): Promise<SystemSettings | undefined>;
  updateSystemSettings(settings: Partial<InsertSystemSettings>): Promise<SystemSettings>;
  
  // Contractor priorities
  getAllContractorPriorities(): Promise<ContractorPriority[]>;
  bulkUpdateContractorPriorities(priorities: InsertContractorPriority[]): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUserById(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  }

  async createUser(user: InsertUser): Promise<User> {
    const [created] = await db.insert(users).values(user).returning();
    return created;
  }

  async updateUser(id: string, userData: Partial<InsertUser>): Promise<User> {
    const [updated] = await db
      .update(users)
      .set({ ...userData, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return updated;
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(asc(users.fullName));
  }

  async deleteUser(id: string): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.id, id));
    return (result.rowCount || 0) > 0;
  }

  // Region operations
  async getAllRegions(): Promise<Region[]> {
    return await db.select().from(regions).orderBy(asc(regions.nameHebrew));
  }

  async getAllSubRegions(): Promise<SubRegion[]> {
    return await db.select().from(subRegions).orderBy(asc(subRegions.nameHebrew));
  }

  async getSubRegionsByRegion(regionId: string): Promise<SubRegion[]> {
    return await db
      .select()
      .from(subRegions)
      .where(eq(subRegions.regionId, regionId))
      .orderBy(asc(subRegions.nameHebrew));
  }

  async createRegion(region: InsertRegion): Promise<Region> {
    const [created] = await db.insert(regions).values(region).returning();
    return created;
  }

  async createSubRegion(subRegion: InsertSubRegion): Promise<SubRegion> {
    const [created] = await db.insert(subRegions).values(subRegion).returning();
    return created;
  }

  async getOrCreateRegionId(name: string): Promise<string> {
    if (!name || typeof name !== 'string' || name.trim() === '') {
      throw new Error('Region name cannot be empty');
    }

    // Try to find existing region by Hebrew name or English name
    const [existing] = await db
      .select()
      .from(regions)
      .where(or(eq(regions.nameHebrew, name), eq(regions.name, name)));

    if (existing) {
      return existing.id;
    }

    // Create new region
    const [created] = await db
      .insert(regions)
      .values({
        name: name,
        nameHebrew: name,
      })
      .returning();

    return created.id;
  }

  async getOrCreateSubRegionId(name: string, regionId: string): Promise<string> {
    if (!name || typeof name !== 'string' || name.trim() === '') {
      throw new Error('Sub-region name cannot be empty');
    }

    // Try to find existing sub-region by Hebrew name or English name within the region
    const [existing] = await db
      .select()
      .from(subRegions)
      .where(
        and(
          eq(subRegions.regionId, regionId),
          or(eq(subRegions.nameHebrew, name), eq(subRegions.name, name))
        )
      );

    if (existing) {
      return existing.id;
    }

    // Generate random color for new sub-region
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7',
      '#DDA0DD', '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E9',
      '#F8C471', '#82E0AA', '#F1948A', '#85C1E9', '#F4D03F'
    ];
    const randomColor = colors[Math.floor(Math.random() * colors.length)];

    // Create new sub-region
    const [created] = await db
      .insert(subRegions)
      .values({
        name: name,
        nameHebrew: name,
        regionId: regionId,
        color: randomColor,
      })
      .returning();

    return created.id;
  }

  // Settlement operations
  async getAllSettlements(): Promise<Settlement[]> {
    return await db.select().from(settlements).orderBy(asc(settlements.nameHebrew));
  }

  async getSettlementById(id: string): Promise<Settlement | undefined> {
    const [settlement] = await db.select().from(settlements).where(eq(settlements.id, id));
    return settlement;
  }

  async getSettlementsByRegion(regionId: string): Promise<Settlement[]> {
    return await db
      .select()
      .from(settlements)
      .where(eq(settlements.regionId, regionId))
      .orderBy(asc(settlements.nameHebrew));
  }

  async getSettlementsBySubRegion(subRegionId: string): Promise<Settlement[]> {
    return await db
      .select()
      .from(settlements)
      .where(eq(settlements.subRegionId, subRegionId))
      .orderBy(asc(settlements.nameHebrew));
  }

  async searchSettlements(searchTerm: string): Promise<Settlement[]> {
    return await db
      .select()
      .from(settlements)
      .where(
        or(
          like(settlements.nameHebrew, `%${searchTerm}%`),
          like(settlements.name, `%${searchTerm}%`),
          like(settlements.address, `%${searchTerm}%`)
        )
      )
      .orderBy(asc(settlements.nameHebrew));
  }

  async createSettlement(settlement: InsertSettlement): Promise<Settlement> {
    const [created] = await db.insert(settlements).values(settlement).returning();
    return created;
  }

  async updateSettlement(id: string, settlement: Partial<InsertSettlement>): Promise<Settlement> {
    const [updated] = await db
      .update(settlements)
      .set({ ...settlement, updatedAt: new Date() })
      .where(eq(settlements.id, id))
      .returning();
    return updated;
  }

  async deleteSettlement(id: string): Promise<void> {
    await db.delete(settlements).where(eq(settlements.id, id));
  }

  async resetSettlements(): Promise<void> {
    await db.delete(settlements);
  }

  // Contractor operations
  async getAllContractors(): Promise<Contractor[]> {
    return await db.select().from(contractors).where(eq(contractors.isActive, true)).orderBy(asc(contractors.name));
  }

  async getContractorById(id: string): Promise<Contractor | undefined> {
    const [contractor] = await db.select().from(contractors).where(eq(contractors.id, id));
    return contractor;
  }

  async getContractorsByRegion(regionId: string): Promise<Contractor[]> {
    return await db
      .select()
      .from(contractors)
      .where(and(eq(contractors.regionId, regionId), eq(contractors.isActive, true)))
      .orderBy(asc(contractors.name));
  }

  async getAvailableContractors(date: string, startTime: string, endTime: string): Promise<Contractor[]> {
    // Get contractors not busy during the specified time slot
    const busyContractors = await db
      .selectDistinct({ contractorId: appointments.contractorId })
      .from(appointments)
      .where(
        and(
          sql`DATE(${appointments.scheduledDate}) = ${date}`,
          or(
            and(
              sql`${appointments.startTime} <= ${startTime}`,
              sql`${appointments.endTime} > ${startTime}`
            ),
            and(
              sql`${appointments.startTime} < ${endTime}`,
              sql`${appointments.endTime} >= ${endTime}`
            ),
            and(
              sql`${appointments.startTime} >= ${startTime}`,
              sql`${appointments.endTime} <= ${endTime}`
            )
          ),
          inArray(appointments.status, ["scheduled", "confirmed", "in_progress"])
        )
      );

    const busyIds = busyContractors.map(c => c.contractorId).filter(Boolean) as string[];

    return await db
      .select()
      .from(contractors)
      .where(
        and(
          eq(contractors.isActive, true),
          busyIds.length > 0 ? sql`${contractors.id} NOT IN (${sql.join(busyIds, sql`, `)})` : sql`true`
        )
      )
      .orderBy(desc(contractors.rating), asc(contractors.name));
  }

  async createContractor(contractor: InsertContractor): Promise<Contractor> {
    const [created] = await db.insert(contractors).values(contractor).returning();
    return created;
  }

  async updateContractor(id: string, contractor: Partial<InsertContractor>): Promise<Contractor> {
    const [updated] = await db
      .update(contractors)
      .set({ ...contractor, updatedAt: new Date() })
      .where(eq(contractors.id, id))
      .returning();
    return updated;
  }

  async deleteContractor(id: string): Promise<void> {
    await db.update(contractors).set({ isActive: false }).where(eq(contractors.id, id));
  }

  // Fault type operations
  async getAllFaultTypes(): Promise<FaultType[]> {
    return await db.select().from(faultTypes).orderBy(asc(faultTypes.nameHebrew));
  }

  async getFaultTypeById(id: string): Promise<FaultType | undefined> {
    const [faultType] = await db.select().from(faultTypes).where(eq(faultTypes.id, id));
    return faultType;
  }

  async createFaultType(faultType: InsertFaultType): Promise<FaultType> {
    const [created] = await db.insert(faultTypes).values(faultType).returning();
    return created;
  }

  async updateFaultType(id: string, faultType: Partial<InsertFaultType>): Promise<FaultType> {
    const [updated] = await db
      .update(faultTypes)
      .set(faultType)
      .where(eq(faultTypes.id, id))
      .returning();
    return updated;
  }

  async deleteFaultType(id: string): Promise<void> {
    await db.delete(faultTypes).where(eq(faultTypes.id, id));
  }

  // Appointment operations
  async getAllAppointments(): Promise<Appointment[]> {
    return await db.select().from(appointments).orderBy(desc(appointments.scheduledDate));
  }

  async getAppointmentsWithDetails(): Promise<any[]> {
    return await db
      .select({
        id: appointments.id,
        settlementId: appointments.settlementId,
        contractorId: appointments.contractorId,
        faultTypeId: appointments.faultTypeId,
        scheduledDate: appointments.scheduledDate,
        startTime: appointments.startTime,
        endTime: appointments.endTime,
        status: appointments.status,
        notes: appointments.notes,
        salesforceTicketNumber: appointments.salesforceTicketNumber,
        managerApproval: appointments.managerApproval,
        travelTimeMinutes: appointments.travelTimeMinutes,
        createdAt: appointments.createdAt,
        updatedAt: appointments.updatedAt,
        settlementName: settlements.nameHebrew,
        settlementAddress: settlements.address,
        contractorName: contractors.name,
        contractorPhone: contractors.phone,
        faultTypeName: faultTypes.nameHebrew,
        faultTypeEstimatedDuration: faultTypes.estimatedDuration,
        createdByUsername: users.username
      })
      .from(appointments)
      .leftJoin(settlements, eq(appointments.settlementId, settlements.id))
      .leftJoin(contractors, eq(appointments.contractorId, contractors.id))
      .leftJoin(faultTypes, eq(appointments.faultTypeId, faultTypes.id))
      .leftJoin(users, eq(appointments.createdById, users.id))
      .orderBy(desc(appointments.scheduledDate));
  }

  async getAppointmentById(id: string): Promise<Appointment | undefined> {
    const [appointment] = await db.select().from(appointments).where(eq(appointments.id, id));
    return appointment;
  }

  async getAppointmentsByDateRange(startDate: string, endDate: string): Promise<any[]> {
    return await db
      .select({
        id: appointments.id,
        settlementId: appointments.settlementId,
        contractorId: appointments.contractorId,
        faultTypeId: appointments.faultTypeId,
        scheduledDate: appointments.scheduledDate,
        startTime: appointments.startTime,
        endTime: appointments.endTime,
        status: appointments.status,
        notes: appointments.notes,
        salesforceTicketNumber: appointments.salesforceTicketNumber,
        managerApproval: appointments.managerApproval,
        travelTimeMinutes: appointments.travelTimeMinutes,
        createdAt: appointments.createdAt,
        updatedAt: appointments.updatedAt,
        settlementName: settlements.nameHebrew,
        settlementAddress: settlements.address,
        contractorName: contractors.name,
        contractorPhone: contractors.phone,
        faultTypeName: faultTypes.nameHebrew,
        faultTypeEstimatedDuration: faultTypes.estimatedDuration,
        createdByUsername: users.username
      })
      .from(appointments)
      .leftJoin(settlements, eq(appointments.settlementId, settlements.id))
      .leftJoin(contractors, eq(appointments.contractorId, contractors.id))
      .leftJoin(faultTypes, eq(appointments.faultTypeId, faultTypes.id))
      .leftJoin(users, eq(appointments.createdById, users.id))
      .where(
        and(
          sql`DATE(${appointments.scheduledDate}) >= ${startDate}`,
          sql`DATE(${appointments.scheduledDate}) <= ${endDate}`
        )
      )
      .orderBy(asc(appointments.scheduledDate), asc(appointments.startTime));
  }

  async getAppointmentsByContractor(contractorId: string, date?: string): Promise<Appointment[]> {
    const conditions = [eq(appointments.contractorId, contractorId)];
    if (date) {
      conditions.push(sql`DATE(${appointments.scheduledDate}) = ${date}`);
    }

    return await db
      .select()
      .from(appointments)
      .where(and(...conditions))
      .orderBy(asc(appointments.scheduledDate), asc(appointments.startTime));
  }

  async createAppointment(appointment: InsertAppointment): Promise<Appointment> {
    const [created] = await db.insert(appointments).values(appointment).returning();
    return created;
  }

  async updateAppointment(id: string, appointment: Partial<InsertAppointment>): Promise<Appointment> {
    const [updated] = await db
      .update(appointments)
      .set({ ...appointment, updatedAt: new Date() })
      .where(eq(appointments.id, id))
      .returning();
    return updated;
  }

  async deleteAppointment(id: string): Promise<void> {
    await db.delete(appointments).where(eq(appointments.id, id));
  }

  // Specialty and settlement-contractor relationships
  async setContractorSpecialties(contractorId: string, faultTypeIds: string[]): Promise<void> {
    // Delete existing specialties
    await db.delete(contractorSpecialties).where(eq(contractorSpecialties.contractorId, contractorId));
    
    // Insert new specialties
    if (faultTypeIds.length > 0) {
      await db.insert(contractorSpecialties).values(
        faultTypeIds.map(faultTypeId => ({ contractorId, faultTypeId }))
      );
    }
  }

  async getContractorSpecialties(contractorId: string): Promise<FaultType[]> {
    const result = await db
      .select({ faultType: faultTypes })
      .from(contractorSpecialties)
      .innerJoin(faultTypes, eq(contractorSpecialties.faultTypeId, faultTypes.id))
      .where(eq(contractorSpecialties.contractorId, contractorId));
    
    return result.map(r => r.faultType);
  }

  async setSettlementContractors(settlementId: string, contractorIds: string[]): Promise<void> {
    // Delete existing settlement contractors
    await db.delete(settlementContractors).where(eq(settlementContractors.settlementId, settlementId));
    
    // Insert new settlement contractors
    if (contractorIds.length > 0) {
      await db.insert(settlementContractors).values(
        contractorIds.map((contractorId, index) => ({
          settlementId,
          contractorId,
          priority: index + 1
        }))
      );
    }
  }

  async getSettlementContractors(settlementId: string): Promise<Contractor[]> {
    const result = await db
      .select({ contractor: contractors })
      .from(settlementContractors)
      .innerJoin(contractors, eq(settlementContractors.contractorId, contractors.id))
      .where(eq(settlementContractors.settlementId, settlementId))
      .orderBy(asc(settlementContractors.priority));
    
    return result.map(r => r.contractor);
  }

  // Activity logging
  async logActivity(userId: string, action: string, entityType?: string, entityId?: string, details?: any): Promise<void> {
    await db.insert(activityLog).values({
      userId,
      action,
      entityType,
      entityId,
      details,
    });
  }

  async getActivityLog(limit: number = 50): Promise<ActivityLog[]> {
    return await db
      .select()
      .from(activityLog)
      .orderBy(desc(activityLog.createdAt))
      .limit(limit);
  }

  // System settings
  async getSystemSettings(): Promise<SystemSettings | undefined> {
    const [settings] = await db.select().from(systemSettings).limit(1);
    return settings;
  }

  async updateSystemSettings(settingsData: Partial<InsertSystemSettings>): Promise<SystemSettings> {
    // Check if settings exist
    const existing = await this.getSystemSettings();
    
    if (existing) {
      // Update existing settings
      const [updated] = await db
        .update(systemSettings)
        .set({ ...settingsData, updatedAt: new Date() })
        .where(eq(systemSettings.id, existing.id))
        .returning();
      return updated;
    } else {
      // Create new settings
      const [created] = await db
        .insert(systemSettings)
        .values(settingsData)
        .returning();
      return created;
    }
  }

  // Contractor priorities
  async getAllContractorPriorities(): Promise<ContractorPriority[]> {
    return await db.select().from(contractorPriorities);
  }

  async bulkUpdateContractorPriorities(priorities: InsertContractorPriority[]): Promise<void> {
    // Clear existing priorities
    await db.delete(contractorPriorities);
    
    // Insert new priorities
    if (priorities.length > 0) {
      await db.insert(contractorPriorities).values(priorities);
    }
  }
}

export const storage = new DatabaseStorage();
