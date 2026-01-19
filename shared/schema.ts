import { z } from "zod";
import { pgTable, varchar, text, integer, boolean, timestamp, index, serial } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";

export * from "./models/auth";

export const attendees = pgTable("attendees", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").notNull().unique(),
  name: varchar("name").notNull(),
  organization: varchar("organization"),
  registrationId: varchar("registration_id").unique(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const checkIns = pgTable("check_ins", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  attendeeId: varchar("attendee_id").notNull().references(() => attendees.id),
  sessionId: varchar("session_id").notNull(),
  checkedInAt: timestamp("checked_in_at").defaultNow(),
  checkedOutAt: timestamp("checked_out_at"),
}, (table) => [
  index("idx_check_ins_session").on(table.sessionId),
  index("idx_check_ins_attendee").on(table.attendeeId),
]);

export const sessionCapacity = pgTable("session_capacity", {
  sessionId: varchar("session_id").primaryKey(),
  maxCapacity: integer("max_capacity").notNull().default(50),
  currentCount: integer("current_count").notNull().default(0),
});

export const sessionFeedback = pgTable("session_feedback", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull(),
  speakerLabel: varchar("speaker_label"),
  rating: integer("rating").notNull(),
  comments: text("comments"),
  submittedAt: timestamp("submitted_at").defaultNow(),
}, (table) => [
  index("idx_feedback_session").on(table.sessionId),
]);

export const sessionQuestions = pgTable("session_questions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull(),
  questionText: text("question_text").notNull(),
  authorName: varchar("author_name"),
  votes: integer("votes").notNull().default(0),
  isAnswered: boolean("is_answered").notNull().default(false),
  isFocused: boolean("is_focused").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_questions_session").on(table.sessionId),
]);

export const insertAttendeeSchema = createInsertSchema(attendees).omit({ id: true, createdAt: true });
export const insertCheckInSchema = createInsertSchema(checkIns).omit({ id: true, checkedInAt: true, checkedOutAt: true });
export const insertSessionCapacitySchema = createInsertSchema(sessionCapacity);
export const insertFeedbackSchema = createInsertSchema(sessionFeedback).omit({ id: true, submittedAt: true });
export const insertQuestionSchema = createInsertSchema(sessionQuestions).omit({ id: true, createdAt: true, votes: true, isAnswered: true });

export const checkInRequestSchema = z.object({
  email: z.string().email("Invalid email address"),
  name: z.string().min(1, "Name is required"),
  organization: z.string().optional(),
  sessionId: z.string().min(1, "Session ID is required"),
});

export const checkOutRequestSchema = z.object({
  email: z.string().email("Invalid email address"),
  sessionId: z.string().min(1, "Session ID is required"),
});

export const feedbackRequestSchema = z.object({
  sessionId: z.string().min(1, "Session ID is required"),
  speakerLabel: z.string().optional(),
  rating: z.number().min(1).max(5),
  comments: z.string().optional(),
});

export const questionRequestSchema = z.object({
  sessionId: z.string().min(1, "Session ID is required"),
  questionText: z.string().min(1, "Question is required").max(500, "Question too long"),
  authorName: z.string().optional(),
});

export type CheckInRequest = z.infer<typeof checkInRequestSchema>;
export type CheckOutRequest = z.infer<typeof checkOutRequestSchema>;
export type FeedbackRequest = z.infer<typeof feedbackRequestSchema>;
export type QuestionRequest = z.infer<typeof questionRequestSchema>;

export type Attendee = typeof attendees.$inferSelect;
export type InsertAttendee = z.infer<typeof insertAttendeeSchema>;
export type CheckIn = typeof checkIns.$inferSelect;
export type InsertCheckIn = z.infer<typeof insertCheckInSchema>;
export type SessionCapacity = typeof sessionCapacity.$inferSelect;
export type SessionFeedback = typeof sessionFeedback.$inferSelect;
export type InsertFeedback = z.infer<typeof insertFeedbackSchema>;
export type SessionQuestion = typeof sessionQuestions.$inferSelect;
export type InsertQuestion = z.infer<typeof insertQuestionSchema>;

export const trackSchema = z.object({
  id: z.string(),
  name: z.string(),
  shortName: z.string(),
  color: z.string(),
  description: z.string().optional(),
});

export const venueSchema = z.object({
  id: z.string(),
  name: z.string(),
  shortName: z.string(),
  level: z.string(),
  building: z.string(),
});

export const speakerSchema = z.object({
  name: z.string(),
  title: z.string(),
  role: z.enum(["presenter", "facilitator", "panellist"]),
});

export const sessionSchema = z.object({
  id: z.string(),
  title: z.string(),
  day: z.number().min(1).max(2),
  date: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  trackId: z.string(),
  venueId: z.string(),
  speakers: z.array(speakerSchema),
  synopsis: z.string(),
  isFullySubscribed: z.boolean(),
  isPlenary: z.boolean().optional(),
  isBreak: z.boolean().optional(),
  notes: z.string().optional(),
});

export const favoriteSchema = z.object({
  sessionId: z.string(),
});

export type Track = z.infer<typeof trackSchema>;
export type Venue = z.infer<typeof venueSchema>;
export type Speaker = z.infer<typeof speakerSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type Favorite = z.infer<typeof favoriteSchema>;

export const appSettings = pgTable("app_settings", {
  key: varchar("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: varchar("session_id").notNull(),
  role: varchar("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_chat_session").on(table.sessionId),
]);

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({ id: true, createdAt: true });

export type AppSetting = typeof appSettings.$inferSelect;
export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;

export const chatMessageRequestSchema = z.object({
  sessionId: z.string().min(1, "Session ID is required"),
  message: z.string().min(1, "Message is required").max(1000, "Message too long"),
});

export type ChatMessageRequest = z.infer<typeof chatMessageRequestSchema>;

// Booth Redemption System

export const booths = pgTable("booths", {
  id: serial("id").primaryKey(),
  name: varchar("name").notNull(),
  qrCode: varchar("qr_code").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const boothStamps = pgTable("booth_stamps", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  visitorEmail: varchar("visitor_email").notNull(),
  visitorName: varchar("visitor_name").notNull(),
  boothId: integer("booth_id").notNull(),
  collectedAt: timestamp("collected_at").defaultNow(),
}, (table) => [
  index("idx_stamps_visitor_email").on(table.visitorEmail),
  index("idx_stamps_booth_id").on(table.boothId),
]);

export const redemptions = pgTable("redemptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  workEmail: varchar("work_email").notNull().unique(),
  visitorName: varchar("visitor_name").notNull(),
  stampCount: integer("stamp_count").notNull(),
  redeemedAt: timestamp("redeemed_at").defaultNow(),
});

export const insertBoothSchema = createInsertSchema(booths).omit({ id: true, createdAt: true });
export const insertBoothStampSchema = createInsertSchema(boothStamps).omit({ id: true, collectedAt: true });
export const insertRedemptionSchema = createInsertSchema(redemptions).omit({ id: true, redeemedAt: true });

export type Booth = typeof booths.$inferSelect;
export type InsertBooth = z.infer<typeof insertBoothSchema>;
export type BoothStamp = typeof boothStamps.$inferSelect;
export type InsertBoothStamp = z.infer<typeof insertBoothStampSchema>;
export type Redemption = typeof redemptions.$inferSelect;
export type InsertRedemption = z.infer<typeof insertRedemptionSchema>;

export const stampRequestSchema = z.object({
  visitorEmail: z.string().email("Invalid email address"),
  visitorName: z.string().min(1, "Name is required"),
  boothId: z.number().int().positive("Invalid booth ID"),
});

export const redeemRequestSchema = z.object({
  visitorEmail: z.string().email("Invalid email address"),
  visitorName: z.string().min(1, "Name is required"),
  workEmail: z.string().email("Invalid work email address"),
});

export const createBoothRequestSchema = z.object({
  name: z.string().min(1, "Booth name is required").max(100, "Booth name too long"),
});

export const updateBoothRequestSchema = z.object({
  name: z.string().min(1, "Booth name is required").max(100, "Booth name too long"),
});

export type StampRequest = z.infer<typeof stampRequestSchema>;
export type RedeemRequest = z.infer<typeof redeemRequestSchema>;
export type CreateBoothRequest = z.infer<typeof createBoothRequestSchema>;
export type UpdateBoothRequest = z.infer<typeof updateBoothRequestSchema>;
