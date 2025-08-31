import { sql, relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  boolean,
  real,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { nanoid } from "nanoid";

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: varchar("username", { length: 50 }).unique().notNull(),
  password: varchar("password", { length: 255 }).notNull(), // hashed password
  fullName: varchar("full_name", { length: 255 }),
  role: varchar("role").notNull().default("user"), // 'admin' or 'user'
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// System settings
export const systemSettings = pgTable("system_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  googleMapsApiKey: varchar("google_maps_api_key", { length: 255 }),
  mapCenterLatitude: real("map_center_latitude").default(31.7683), // Israel center
  mapCenterLongitude: real("map_center_longitude").default(35.2137), // Israel center
  mapZoomLevel: integer("map_zoom_level").default(7),
  updatedAt: timestamp("updated_at").defaultNow(),
  updatedBy: varchar("updated_by").references(() => users.id),
});

// Regions and sub-regions
export const regions = pgTable("regions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 255 }).notNull(),
  nameHebrew: varchar("name_hebrew", { length: 255 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const subRegions = pgTable("sub_regions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 255 }).notNull(),
  nameHebrew: varchar("name_hebrew", { length: 255 }).notNull(),
  regionId: varchar("region_id").references(() => regions.id),
  color: varchar("color", { length: 7 }).notNull(), // hex color
  createdAt: timestamp("created_at").defaultNow(),
});

// Settlements
export const settlements = pgTable("settlements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 255 }).notNull(),
  nameHebrew: varchar("name_hebrew", { length: 255 }).notNull(),
  regionId: varchar("region_id").references(() => regions.id),
  subRegionId: varchar("sub_region_id").references(() => subRegions.id),
  address: text("address"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  arrivalDays: varchar("arrival_days", { length: 50 }).default("ראשון, שני, שלישי, רביעי, חמישי"), // Default work days
  workingHours: varchar("working_hours", { length: 50 }).default("08:00-18:00"), // "08:00-18:00"
  availableSlots: integer("available_slots").default(8),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Fault types
export const faultTypes = pgTable("fault_types", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 255 }).notNull(),
  nameHebrew: varchar("name_hebrew", { length: 255 }).notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  slaDays: integer("sla_days").notNull(), // SLA in business days
  createdAt: timestamp("created_at").defaultNow(),
});

// Contractors/Technicians
export const contractors = pgTable("contractors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 20 }),
  regionId: varchar("region_id").references(() => regions.id),
  priority: varchar("priority", { length: 20 }).notNull().default("normal"), // low, normal, high
  workingHours: varchar("working_hours", { length: 50 }).default("08:00-18:00"),
  workingDays: varchar("working_days", { length: 20 }).default("א,ב,ג,ד,ה"), // ימי עבודה
  faultTypes: text("fault_types").array().default(sql`'{}'::text[]`),
  isActive: boolean("is_active").default(true),
  rating: real("rating").default(5.0),
  contractorType: varchar("contractor_type", { length: 20 }).default("regular"), // "regular" או "nextcom"
  availableSettlements: text("available_settlements").array(), // רשימת יישובים זמינים לנקסטקום
  slotDuration: integer("slot_duration"), // משך סלוט בדקות לנקסטקום
  slotsPerWeek: integer("slots_per_week"), // כמות סלוטים בשבוע לנקסטקום
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Junction table for contractor specialties
export const contractorSpecialties = pgTable("contractor_specialties", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contractorId: varchar("contractor_id").references(() => contractors.id),
  faultTypeId: varchar("fault_type_id").references(() => faultTypes.id),
});

// Junction table for settlement contractors
export const settlementContractors = pgTable("settlement_contractors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  settlementId: varchar("settlement_id").references(() => settlements.id),
  contractorId: varchar("contractor_id").references(() => contractors.id),
  priority: integer("priority").default(1), // 1 = primary, 2 = secondary
});

// Appointments/Coordination
export const appointmentStatusEnum = pgEnum("appointment_status", [
  "scheduled",
  "confirmed", 
  "in_progress",
  "completed",
  "cancelled",
  "rescheduled"
]);

export const appointments = pgTable("appointments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  settlementId: varchar("settlement_id").references(() => settlements.id),
  contractorId: varchar("contractor_id").references(() => contractors.id),
  faultTypeId: varchar("fault_type_id").references(() => faultTypes.id),
  scheduledDate: timestamp("scheduled_date").notNull(),
  startTime: varchar("start_time", { length: 5 }).notNull(), // "08:00"
  endTime: varchar("end_time", { length: 5 }).notNull(), // "10:00"
  status: appointmentStatusEnum("status").default("scheduled"),
  notes: text("notes"),
  salesforceTicketNumber: varchar("salesforce_ticket_number", { length: 50 }),
  managerApproval: boolean("manager_approval").default(false),
  travelTimeMinutes: integer("travel_time_minutes"),
  createdById: varchar("created_by_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// System activity log
export const activityLog = pgTable("activity_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  action: varchar("action", { length: 255 }).notNull(),
  entityType: varchar("entity_type", { length: 100 }),
  entityId: varchar("entity_id"),
  details: jsonb("details"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Contractor priorities matrix table
export const contractorPriorities = pgTable("contractor_priorities", {
  id: text("id").primaryKey().$defaultFn(() => nanoid()),
  contractorId: text("contractor_id").notNull().references(() => contractors.id, { onDelete: 'cascade' }),
  regionId: text("region_id").notNull().references(() => regions.id, { onDelete: 'cascade' }),
  priority: text("priority").notNull().default('normal'), // 'low', 'normal', 'high'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  appointments: many(appointments),
  activityLogs: many(activityLog),
}));

export const regionsRelations = relations(regions, ({ many }) => ({
  subRegions: many(subRegions),
  settlements: many(settlements),
  contractors: many(contractors),
}));

export const subRegionsRelations = relations(subRegions, ({ one, many }) => ({
  region: one(regions, {
    fields: [subRegions.regionId],
    references: [regions.id],
  }),
  settlements: many(settlements),
}));

export const settlementsRelations = relations(settlements, ({ one, many }) => ({
  region: one(regions, {
    fields: [settlements.regionId],
    references: [regions.id],
  }),
  subRegion: one(subRegions, {
    fields: [settlements.subRegionId],
    references: [subRegions.id],
  }),
  appointments: many(appointments),
  contractors: many(settlementContractors),
}));

export const contractorsRelations = relations(contractors, ({ one, many }) => ({
  region: one(regions, {
    fields: [contractors.regionId],
    references: [regions.id],
  }),
  appointments: many(appointments),
  specialties: many(contractorSpecialties),
  settlements: many(settlementContractors),
}));

export const faultTypesRelations = relations(faultTypes, ({ many }) => ({
  appointments: many(appointments),
  contractors: many(contractorSpecialties),
}));

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  settlement: one(settlements, {
    fields: [appointments.settlementId],
    references: [settlements.id],
  }),
  contractor: one(contractors, {
    fields: [appointments.contractorId],
    references: [contractors.id],
  }),
  faultType: one(faultTypes, {
    fields: [appointments.faultTypeId],
    references: [faultTypes.id],
  }),
  createdBy: one(users, {
    fields: [appointments.createdById],
    references: [users.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const loginSchema = z.object({
  username: z.string().min(1, "שם משתמש נדרש"),
  password: z.string().min(1, "סיסמה נדרשת"),
});

export const insertRegionSchema = createInsertSchema(regions).omit({
  id: true,
  createdAt: true,
});

export const insertSubRegionSchema = createInsertSchema(subRegions).omit({
  id: true,
  createdAt: true,
});

export const insertSettlementSchema = createInsertSchema(settlements).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFaultTypeSchema = createInsertSchema(faultTypes).omit({
  id: true,
  createdAt: true,
});

export const insertContractorSchema = createInsertSchema(contractors).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAppointmentSchema = createInsertSchema(appointments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertSystemSettingsSchema = createInsertSchema(systemSettings).omit({
  id: true,
  updatedAt: true,
});

export const insertContractorPrioritySchema = createInsertSchema(contractorPriorities).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type LoginData = z.infer<typeof loginSchema>;
export type Region = typeof regions.$inferSelect;
export type SubRegion = typeof subRegions.$inferSelect;
export type Settlement = typeof settlements.$inferSelect;
export type FaultType = typeof faultTypes.$inferSelect;
export type Contractor = typeof contractors.$inferSelect;
export type Appointment = typeof appointments.$inferSelect;
export type ActivityLog = typeof activityLog.$inferSelect;

export type InsertRegion = z.infer<typeof insertRegionSchema>;
export type InsertSubRegion = z.infer<typeof insertSubRegionSchema>;
export type InsertSettlement = z.infer<typeof insertSettlementSchema>;
export type InsertFaultType = z.infer<typeof insertFaultTypeSchema>;
export type InsertContractor = z.infer<typeof insertContractorSchema>;
export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;

export type SystemSettings = typeof systemSettings.$inferSelect;
export type InsertSystemSettings = z.infer<typeof insertSystemSettingsSchema>;
export type ContractorPriority = typeof contractorPriorities.$inferSelect;
export type InsertContractorPriority = z.infer<typeof insertContractorPrioritySchema>;
