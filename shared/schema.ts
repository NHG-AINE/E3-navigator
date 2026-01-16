import { z } from "zod";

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
