import type { Express, RequestHandler } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { db, pool } from "./db";
import { attendees, checkIns, sessionCapacity, sessionFeedback, sessionQuestions, appSettings, chatMessages, booths, boothStamps, redemptions, checkInRequestSchema, checkOutRequestSchema, feedbackRequestSchema, questionRequestSchema, chatMessageRequestSchema, collectStampRequestSchema, redeemPrizeRequestSchema } from "@shared/schema";
import OpenAI from "openai";
import { getConferenceContext } from "./conferenceContext";
import { eq, sql, and, desc } from "drizzle-orm";
import { sessions as conferenceSessionsData, tracks, venues } from "@shared/conferenceData";
import ExcelJS from "exceljs";

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";

const isAdmin: RequestHandler = (req, res, next) => {
  // Temporarily public for development - remove auth check
  // To restrict access later, uncomment the auth check below
  next();
  return;
  
  /* 
  const user = req.user as any;
  if (!req.isAuthenticated() || !user?.claims?.email) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  const email = user.claims.email.toLowerCase();
  if (ADMIN_EMAILS.length > 0 && !ADMIN_EMAILS.includes(email)) {
    return res.status(403).json({ message: "Forbidden: Admin access required" });
  }
  next();
  */
};

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  await setupAuth(app);
  registerAuthRoutes(app);
  // Get all sessions
  app.get("/api/sessions", async (req, res) => {
    const { day, track } = req.query;
    
    let sessions = await storage.getSessions();
    
    if (day) {
      sessions = sessions.filter(s => s.day === parseInt(day as string, 10));
    }
    
    if (track) {
      sessions = sessions.filter(s => s.trackId === track);
    }
    
    res.json(sessions);
  });

  // Get session by ID
  app.get("/api/sessions/:id", async (req, res) => {
    const session = await storage.getSession(req.params.id);
    if (!session) {
      return res.status(404).json({ message: "Session not found" });
    }
    res.json(session);
  });

  // Get all tracks
  app.get("/api/tracks", async (req, res) => {
    const tracks = await storage.getTracks();
    res.json(tracks);
  });

  // Get track by ID
  app.get("/api/tracks/:id", async (req, res) => {
    const track = await storage.getTrack(req.params.id);
    if (!track) {
      return res.status(404).json({ message: "Track not found" });
    }
    res.json(track);
  });

  // Get all venues
  app.get("/api/venues", async (req, res) => {
    const venues = await storage.getVenues();
    res.json(venues);
  });

  // Get venue by ID
  app.get("/api/venues/:id", async (req, res) => {
    const venue = await storage.getVenue(req.params.id);
    if (!venue) {
      return res.status(404).json({ message: "Venue not found" });
    }
    res.json(venue);
  });

  // Check-in: Register or get attendee and check in to session
  app.post("/api/checkin", async (req, res) => {
    try {
      const parsed = checkInRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      }
      const { email, name, organization, sessionId } = parsed.data;

      // Verify session exists
      const session = conferenceSessionsData.find(s => s.id === sessionId);
      if (!session) {
        return res.status(404).json({ message: "Session not found" });
      }

      // Get or create attendee
      let [attendee] = await db.select().from(attendees).where(eq(attendees.email, email));
      
      if (!attendee) {
        [attendee] = await db.insert(attendees).values({
          email,
          name,
          organization: organization || null,
        }).returning();
      }

      // Check if already checked in
      const [existingCheckIn] = await db.select().from(checkIns)
        .where(and(
          eq(checkIns.attendeeId, attendee.id),
          eq(checkIns.sessionId, sessionId)
        ));

      if (existingCheckIn && !existingCheckIn.checkedOutAt) {
        return res.status(400).json({ message: "Already checked in to this session" });
      }

      // Atomic capacity check and increment using raw SQL
      const capacityResult = await pool.query(`
        INSERT INTO session_capacity (session_id, max_capacity, current_count)
        VALUES ($1, 50, 1)
        ON CONFLICT (session_id) DO UPDATE
        SET current_count = session_capacity.current_count + 1
        WHERE session_capacity.current_count < session_capacity.max_capacity
        RETURNING session_id, max_capacity, current_count
      `, [sessionId]);

      if (capacityResult.rowCount === 0) {
        return res.status(400).json({ message: "Session is at full capacity" });
      }

      // Create check-in
      const [checkIn] = await db.insert(checkIns).values({
        attendeeId: attendee.id,
        sessionId,
      }).returning();

      res.json({ 
        success: true, 
        checkIn, 
        attendee,
        session: {
          title: session.title,
          startTime: session.startTime,
          endTime: session.endTime,
        }
      });
    } catch (error) {
      console.error("Check-in error:", error);
      res.status(500).json({ message: "Failed to check in" });
    }
  });

  // Check-out from session
  app.post("/api/checkout", async (req, res) => {
    try {
      const parsed = checkOutRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: parsed.error.errors[0]?.message || "Invalid input" });
      }
      const { email, sessionId } = parsed.data;

      const [attendee] = await db.select().from(attendees).where(eq(attendees.email, email));
      
      if (!attendee) {
        return res.status(404).json({ message: "Attendee not found" });
      }

      const [checkIn] = await db.select().from(checkIns)
        .where(and(
          eq(checkIns.attendeeId, attendee.id),
          eq(checkIns.sessionId, sessionId),
          sql`${checkIns.checkedOutAt} IS NULL`
        ));

      if (!checkIn) {
        return res.status(400).json({ message: "No active check-in found for this session" });
      }

      await db.update(checkIns)
        .set({ checkedOutAt: new Date() })
        .where(eq(checkIns.id, checkIn.id));

      // Update capacity
      await db.update(sessionCapacity)
        .set({ currentCount: sql`GREATEST(${sessionCapacity.currentCount} - 1, 0)` })
        .where(eq(sessionCapacity.sessionId, sessionId));

      res.json({ success: true, message: "Checked out successfully" });
    } catch (error) {
      console.error("Check-out error:", error);
      res.status(500).json({ message: "Failed to check out" });
    }
  });

  // Admin: Login with password
  app.post("/api/admin/login", (req, res) => {
    const { password } = req.body;
    
    // In development mode, allow any password for easier testing
    if (process.env.NODE_ENV === "development") {
      return res.json({ success: true });
    }
    
    if (!ADMIN_PASSWORD) {
      return res.status(500).json({ message: "Admin password not configured" });
    }
    
    if (password === ADMIN_PASSWORD) {
      return res.json({ success: true });
    }
    
    return res.status(401).json({ message: "Invalid password" });
  });

  // Admin: Get all check-ins for a session
  app.get("/api/admin/sessions/:sessionId/checkins", isAdmin, async (req, res) => {
    try {
      const { sessionId } = req.params;
      
      const checkInsWithAttendees = await db
        .select({
          checkIn: checkIns,
          attendee: attendees,
        })
        .from(checkIns)
        .innerJoin(attendees, eq(checkIns.attendeeId, attendees.id))
        .where(eq(checkIns.sessionId, sessionId))
        .orderBy(desc(checkIns.checkedInAt));

      res.json(checkInsWithAttendees);
    } catch (error) {
      console.error("Error fetching check-ins:", error);
      res.status(500).json({ message: "Failed to fetch check-ins" });
    }
  });

  // Admin: Get session capacity stats
  app.get("/api/admin/capacity", isAdmin, async (req, res) => {
    try {
      const capacityStats = await db.select().from(sessionCapacity);
      
      // Enrich with session details
      const enriched = capacityStats.map(cap => {
        const session = conferenceSessionsData.find(s => s.id === cap.sessionId);
        return {
          ...cap,
          sessionTitle: session?.title || "Unknown",
          sessionDay: session?.day || 0,
          startTime: session?.startTime || "",
        };
      });

      res.json(enriched);
    } catch (error) {
      console.error("Error fetching capacity:", error);
      res.status(500).json({ message: "Failed to fetch capacity stats" });
    }
  });

  // Admin: Update session capacity
  app.put("/api/admin/capacity/:sessionId", isAdmin, async (req, res) => {
    try {
      const { sessionId } = req.params;
      const { maxCapacity } = req.body;

      if (typeof maxCapacity !== 'number' || maxCapacity < 1) {
        return res.status(400).json({ message: "Invalid capacity" });
      }

      const [existing] = await db.select().from(sessionCapacity).where(eq(sessionCapacity.sessionId, sessionId));
      
      if (existing) {
        await db.update(sessionCapacity)
          .set({ maxCapacity })
          .where(eq(sessionCapacity.sessionId, sessionId));
      } else {
        await db.insert(sessionCapacity).values({
          sessionId,
          maxCapacity,
          currentCount: 0,
        });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error updating capacity:", error);
      res.status(500).json({ message: "Failed to update capacity" });
    }
  });

  // Admin: Get all attendees
  app.get("/api/admin/attendees", isAdmin, async (req, res) => {
    try {
      const allAttendees = await db.select().from(attendees).orderBy(desc(attendees.createdAt));
      res.json(allAttendees);
    } catch (error) {
      console.error("Error fetching attendees:", error);
      res.status(500).json({ message: "Failed to fetch attendees" });
    }
  });

  // Admin: Get dashboard stats
  app.get("/api/admin/stats", isAdmin, async (req, res) => {
    try {
      const [attendeeCount] = await db.select({ count: sql<number>`count(*)` }).from(attendees);
      const [checkInCount] = await db.select({ count: sql<number>`count(*)` }).from(checkIns);
      const capacityStats = await db.select().from(sessionCapacity);
      
      const totalCapacity = capacityStats.reduce((sum, c) => sum + c.maxCapacity, 0);
      const totalOccupied = capacityStats.reduce((sum, c) => sum + c.currentCount, 0);

      res.json({
        totalAttendees: Number(attendeeCount?.count || 0),
        totalCheckIns: Number(checkInCount?.count || 0),
        totalSessions: conferenceSessionsData.filter(s => !s.isBreak).length,
        averageOccupancy: totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0,
      });
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  // Admin: Reset ALL data (attendees, check-ins, capacity, feedback, questions)
  app.delete("/api/admin/reset/attendees", isAdmin, async (req, res) => {
    try {
      await db.delete(checkIns);
      await db.delete(attendees);
      await db.delete(sessionCapacity);
      await db.delete(sessionFeedback);
      await db.delete(sessionQuestions);
      res.json({ success: true, message: "All data has been reset" });
    } catch (error) {
      console.error("Error resetting attendees:", error);
      res.status(500).json({ message: "Failed to reset attendees" });
    }
  });

  // Admin: Reset all session capacities (removes capacity tracking)
  app.delete("/api/admin/reset/capacity", isAdmin, async (req, res) => {
    try {
      await db.delete(sessionCapacity);
      res.json({ success: true, message: "All capacity settings removed" });
    } catch (error) {
      console.error("Error resetting capacity:", error);
      res.status(500).json({ message: "Failed to reset capacity" });
    }
  });

  // Admin: Clear all check-ins and attendees, reset counts
  app.delete("/api/admin/reset/checkins", isAdmin, async (req, res) => {
    try {
      await db.delete(checkIns);
      await db.delete(attendees);
      await db.update(sessionCapacity).set({ currentCount: 0 });
      res.json({ success: true, message: "All check-ins and attendees have been cleared" });
    } catch (error) {
      console.error("Error clearing check-ins:", error);
      res.status(500).json({ message: "Failed to clear check-ins" });
    }
  });

  // Admin: Clear all feedback
  app.delete("/api/admin/reset/feedback", isAdmin, async (req, res) => {
    try {
      await db.delete(sessionFeedback);
      res.json({ success: true, message: "All feedback has been cleared" });
    } catch (error) {
      console.error("Error clearing feedback:", error);
      res.status(500).json({ message: "Failed to clear feedback" });
    }
  });

  // Admin: Clear all Q&A questions
  app.delete("/api/admin/reset/questions", isAdmin, async (req, res) => {
    try {
      await db.delete(sessionQuestions);
      res.json({ success: true, message: "All questions have been cleared" });
    } catch (error) {
      console.error("Error clearing questions:", error);
      res.status(500).json({ message: "Failed to clear questions" });
    }
  });

  // Admin: Export check-ins to Excel
  app.get("/api/admin/export/checkins", isAdmin, async (req, res) => {
    try {
      const allCheckIns = await db
        .select({
          checkIn: checkIns,
          attendee: attendees,
        })
        .from(checkIns)
        .innerJoin(attendees, eq(checkIns.attendeeId, attendees.id))
        .orderBy(desc(checkIns.checkedInAt));

      const exportData = allCheckIns.map(item => {
        const session = conferenceSessionsData.find(s => s.id === item.checkIn.sessionId);
        const venue = session ? venues.find(v => v.id === session.venueId) : null;
        return {
          "Session": session?.title || "Unknown",
          "Day": session?.day || "",
          "Session Time": session ? `${session.startTime} - ${session.endTime}` : "",
          "Venue": venue?.name || "",
          "Attendee Name": item.attendee.name,
          "Email": item.attendee.email,
          "Organization": item.attendee.organization || "",
          "Check-in Time": item.checkIn.checkedInAt ? new Date(item.checkIn.checkedInAt).toLocaleString() : "",
          "Check-out Time": item.checkIn.checkedOutAt ? new Date(item.checkIn.checkedOutAt).toLocaleString() : "",
        };
      });

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Check-ins");

      if (exportData.length > 0) {
        worksheet.columns = Object.keys(exportData[0]).map(key => ({
          header: key,
          key: key,
          width: 20
        }));
        exportData.forEach(row => worksheet.addRow(row));
      }

      const buffer = await workbook.xlsx.writeBuffer();

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="e3_checkins_${new Date().toISOString().split('T')[0]}.xlsx"`);
      res.send(buffer);
    } catch (error) {
      console.error("Error exporting check-ins:", error);
      res.status(500).json({ message: "Failed to export check-ins" });
    }
  });

  // Get capacity for all sessions (public - for live display)
  app.get("/api/capacity", async (req, res) => {
    try {
      const capacityStats = await db.select().from(sessionCapacity);
      const capacityMap: Record<string, { maxCapacity: number; currentCount: number; available: number }> = {};
      
      capacityStats.forEach(cap => {
        capacityMap[cap.sessionId] = {
          maxCapacity: cap.maxCapacity,
          currentCount: cap.currentCount,
          available: cap.maxCapacity - cap.currentCount,
        };
      });
      
      res.json(capacityMap);
    } catch (error) {
      console.error("Error fetching capacity:", error);
      res.status(500).json({ message: "Failed to fetch capacity" });
    }
  });

  // Get capacity for a specific session (public)
  app.get("/api/capacity/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const [capacity] = await db.select().from(sessionCapacity).where(eq(sessionCapacity.sessionId, sessionId));
      
      if (!capacity) {
        res.json({ sessionId, maxCapacity: 50, currentCount: 0, available: 50 });
      } else {
        res.json({
          ...capacity,
          available: capacity.maxCapacity - capacity.currentCount,
        });
      }
    } catch (error) {
      console.error("Error fetching capacity:", error);
      res.status(500).json({ message: "Failed to fetch capacity" });
    }
  });

  // Submit session feedback (public)
  app.post("/api/feedback", async (req, res) => {
    try {
      const parsed = feedbackRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid feedback data", errors: parsed.error.errors });
      }

      const { sessionId, speakerLabel, rating, comments } = parsed.data;

      await db.insert(sessionFeedback).values({
        sessionId,
        speakerLabel: speakerLabel || null,
        rating,
        comments: comments || null,
      });

      res.json({ success: true, message: "Feedback submitted successfully" });
    } catch (error) {
      console.error("Error submitting feedback:", error);
      res.status(500).json({ message: "Failed to submit feedback" });
    }
  });

  // Admin: Get all feedback for a session
  app.get("/api/admin/feedback/:sessionId", isAdmin, async (req, res) => {
    try {
      const { sessionId } = req.params;
      const feedback = await db.select().from(sessionFeedback).where(eq(sessionFeedback.sessionId, sessionId)).orderBy(desc(sessionFeedback.submittedAt));
      res.json(feedback);
    } catch (error) {
      console.error("Error fetching feedback:", error);
      res.status(500).json({ message: "Failed to fetch feedback" });
    }
  });

  // Admin: Get feedback summary for all sessions
  app.get("/api/admin/feedback", isAdmin, async (req, res) => {
    try {
      const allFeedback = await db.select().from(sessionFeedback).orderBy(desc(sessionFeedback.submittedAt));
      res.json(allFeedback);
    } catch (error) {
      console.error("Error fetching feedback:", error);
      res.status(500).json({ message: "Failed to fetch feedback" });
    }
  });

  // Admin: Export feedback to Excel
  app.get("/api/admin/export/feedback", isAdmin, async (req, res) => {
    try {
      const allFeedback = await db.select().from(sessionFeedback).orderBy(desc(sessionFeedback.submittedAt));

      const exportData = allFeedback.map(item => {
        const session = conferenceSessionsData.find(s => s.id === item.sessionId);
        return {
          "Session": session?.title || "Unknown",
          "Day": session?.day || "",
          "Speaker": item.speakerLabel || "Session Overall",
          "Rating": item.rating,
          "Comments": item.comments || "",
          "Submitted At": item.submittedAt ? new Date(item.submittedAt).toLocaleString() : "",
        };
      });

      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet("Feedback");

      if (exportData.length > 0) {
        worksheet.columns = Object.keys(exportData[0]).map(key => ({
          header: key,
          key: key,
          width: key === "Comments" ? 40 : 20
        }));
        exportData.forEach(row => worksheet.addRow(row));
      }

      const buffer = await workbook.xlsx.writeBuffer();

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", `attachment; filename="e3_feedback_${new Date().toISOString().split('T')[0]}.xlsx"`);
      res.send(buffer);
    } catch (error) {
      console.error("Error exporting feedback:", error);
      res.status(500).json({ message: "Failed to export feedback" });
    }
  });

  // Q&A: Get questions for a session (public)
  app.get("/api/questions/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const questions = await db.select().from(sessionQuestions)
        .where(eq(sessionQuestions.sessionId, sessionId))
        .orderBy(desc(sessionQuestions.votes), desc(sessionQuestions.createdAt));
      res.json(questions);
    } catch (error) {
      console.error("Error fetching questions:", error);
      res.status(500).json({ message: "Failed to fetch questions" });
    }
  });

  // Q&A: Submit a question (public)
  app.post("/api/questions", async (req, res) => {
    try {
      const parsed = questionRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid question data", errors: parsed.error.errors });
      }

      const { sessionId, questionText, authorName } = parsed.data;

      const [newQuestion] = await db.insert(sessionQuestions).values({
        sessionId,
        questionText,
        authorName: authorName || null,
      }).returning();

      res.json({ success: true, question: newQuestion });
    } catch (error) {
      console.error("Error submitting question:", error);
      res.status(500).json({ message: "Failed to submit question" });
    }
  });

  // Q&A: Upvote a question (public)
  app.post("/api/questions/:id/vote", async (req, res) => {
    try {
      const { id } = req.params;
      
      const [updated] = await db.update(sessionQuestions)
        .set({ votes: sql`${sessionQuestions.votes} + 1` })
        .where(eq(sessionQuestions.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ message: "Question not found" });
      }

      res.json({ success: true, question: updated });
    } catch (error) {
      console.error("Error upvoting question:", error);
      res.status(500).json({ message: "Failed to upvote question" });
    }
  });

  // Q&A: Remove vote from a question (public)
  app.delete("/api/questions/:id/vote", async (req, res) => {
    try {
      const { id } = req.params;
      
      const [updated] = await db.update(sessionQuestions)
        .set({ votes: sql`GREATEST(${sessionQuestions.votes} - 1, 0)` })
        .where(eq(sessionQuestions.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ message: "Question not found" });
      }

      res.json({ success: true, question: updated });
    } catch (error) {
      console.error("Error removing vote:", error);
      res.status(500).json({ message: "Failed to remove vote" });
    }
  });

  // Admin: Get all questions for a session
  app.get("/api/admin/questions/:sessionId", isAdmin, async (req, res) => {
    try {
      const { sessionId } = req.params;
      const questions = await db.select().from(sessionQuestions)
        .where(eq(sessionQuestions.sessionId, sessionId))
        .orderBy(desc(sessionQuestions.votes), desc(sessionQuestions.createdAt));
      res.json(questions);
    } catch (error) {
      console.error("Error fetching questions:", error);
      res.status(500).json({ message: "Failed to fetch questions" });
    }
  });

  // Admin: Mark question as answered
  app.patch("/api/admin/questions/:id/answered", isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { isAnswered } = req.body;

      const [updated] = await db.update(sessionQuestions)
        .set({ isAnswered: Boolean(isAnswered) })
        .where(eq(sessionQuestions.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ message: "Question not found" });
      }

      res.json({ success: true, question: updated });
    } catch (error) {
      console.error("Error updating question:", error);
      res.status(500).json({ message: "Failed to update question" });
    }
  });

  // Admin: Delete a question
  app.delete("/api/admin/questions/:id", isAdmin, async (req, res) => {
    try {
      const { id } = req.params;

      await db.delete(sessionQuestions).where(eq(sessionQuestions.id, id));

      res.json({ success: true, message: "Question deleted" });
    } catch (error) {
      console.error("Error deleting question:", error);
      res.status(500).json({ message: "Failed to delete question" });
    }
  });

  // Admin: Focus/unfocus a question
  app.patch("/api/admin/questions/:id/focus", isAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const { isFocused } = req.body;

      // If focusing, first unfocus all other questions in the same session
      if (isFocused) {
        const question = await db.select().from(sessionQuestions).where(eq(sessionQuestions.id, id)).limit(1);
        if (question.length > 0) {
          await db.update(sessionQuestions)
            .set({ isFocused: false })
            .where(eq(sessionQuestions.sessionId, question[0].sessionId));
        }
      }

      const [updated] = await db.update(sessionQuestions)
        .set({ isFocused: Boolean(isFocused) })
        .where(eq(sessionQuestions.id, id))
        .returning();

      if (!updated) {
        return res.status(404).json({ message: "Question not found" });
      }

      res.json({ success: true, question: updated });
    } catch (error) {
      console.error("Error focusing question:", error);
      res.status(500).json({ message: "Failed to focus question" });
    }
  });

  // Admin: Get question counts for all sessions
  app.get("/api/admin/questions", isAdmin, async (req, res) => {
    try {
      const allQuestions = await db.select().from(sessionQuestions).orderBy(desc(sessionQuestions.votes));
      res.json(allQuestions);
    } catch (error) {
      console.error("Error fetching questions:", error);
      res.status(500).json({ message: "Failed to fetch questions" });
    }
  });

  // Chatbot: Get chatbot enabled status
  app.get("/api/chatbot/status", async (req, res) => {
    try {
      const [setting] = await db.select().from(appSettings).where(eq(appSettings.key, "chatbot_enabled"));
      res.json({ enabled: setting?.value === "true" });
    } catch (error) {
      console.error("Error fetching chatbot status:", error);
      res.status(500).json({ message: "Failed to fetch chatbot status" });
    }
  });

  // Admin: Toggle chatbot enabled/disabled
  app.post("/api/admin/chatbot/toggle", isAdmin, async (req, res) => {
    try {
      const { enabled } = req.body;
      const value = enabled ? "true" : "false";
      
      await db.insert(appSettings)
        .values({ key: "chatbot_enabled", value, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: appSettings.key,
          set: { value, updatedAt: new Date() }
        });

      res.json({ success: true, enabled: Boolean(enabled) });
    } catch (error) {
      console.error("Error toggling chatbot:", error);
      res.status(500).json({ message: "Failed to toggle chatbot" });
    }
  });

  // Get stamps required setting (public)
  app.get("/api/settings/stamps-required", async (req, res) => {
    try {
      const [setting] = await db.select().from(appSettings).where(eq(appSettings.key, "stamps_required"));
      const stampsRequired = setting ? parseInt(setting.value) : 5;
      res.json({ stampsRequired });
    } catch (error) {
      console.error("Error fetching stamps required:", error);
      res.json({ stampsRequired: 5 }); // Default fallback
    }
  });

  // Admin: Set stamps required
  app.post("/api/admin/settings/stamps-required", isAdmin, async (req, res) => {
    try {
      const { stampsRequired } = req.body;
      if (typeof stampsRequired !== 'number' || stampsRequired < 1 || stampsRequired > 50) {
        return res.status(400).json({ message: "Stamps required must be a number between 1 and 50" });
      }

      const value = stampsRequired.toString();
      await db.insert(appSettings)
        .values({ key: "stamps_required", value, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: appSettings.key,
          set: { value, updatedAt: new Date() }
        });

      res.json({ success: true, stampsRequired });
    } catch (error) {
      console.error("Error setting stamps required:", error);
      res.status(500).json({ message: "Failed to update stamps required" });
    }
  });

  // Chatbot: Get chat history for a session
  app.get("/api/chatbot/history/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const messages = await db.select().from(chatMessages)
        .where(eq(chatMessages.sessionId, sessionId))
        .orderBy(chatMessages.createdAt);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching chat history:", error);
      res.status(500).json({ message: "Failed to fetch chat history" });
    }
  });

  // Chatbot: Send message and get AI response (streaming)
  app.post("/api/chatbot/message", async (req, res) => {
    try {
      // Check if chatbot is enabled
      const [setting] = await db.select().from(appSettings).where(eq(appSettings.key, "chatbot_enabled"));
      if (setting?.value !== "true") {
        return res.status(403).json({ message: "Chatbot is currently disabled" });
      }

      const parsed = chatMessageRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid message data", errors: parsed.error.errors });
      }

      const { sessionId, message } = parsed.data;

      // Save user message
      await db.insert(chatMessages).values({
        sessionId,
        role: "user",
        content: message,
      });

      // Get conversation history
      const history = await db.select().from(chatMessages)
        .where(eq(chatMessages.sessionId, sessionId))
        .orderBy(chatMessages.createdAt);

      // Build messages for OpenAI - using direct API for gpt-5-nano
      const openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
      });

      const conferenceContext = getConferenceContext();
      const systemPrompt = `You are a dedicated assistant for the E3 (Excellence in Education for Educators) Conference 2026. Your ONLY purpose is to help attendees with conference-related questions.

IMPORTANT RULES:
1. ONLY answer questions about the E3 Conference - sessions, speakers, venues, schedule, tracks, and conference logistics.
2. If a user asks about something NOT related to E3 (e.g., general knowledge, other topics, personal advice), politely redirect them: "I'm here specifically to help with the E3 Conference. Is there anything about the sessions, speakers, or venues I can help you with?"
3. If you don't have specific information about something conference-related, clearly say: "I don't have that specific information in my conference guide. You may want to check with the conference organizers or the registration desk."
4. Never make up or guess information. Only use facts from the conference guide below.
5. Be concise, friendly, and helpful. Keep responses short and focused.

FORMATTING (CRITICAL - FOLLOW EXACTLY):
- NEVER use markdown. No asterisks (*), no hashtags (#), no backticks.
- Use plain text only with simple line breaks.
- For lists, use simple dashes (-) without any bold or special formatting.
- Example format:
  AI in Education Session
  - Day: 1 (April 15)
  - Time: 10:30 - 12:00
  - Venue: CHI Main

CONFERENCE GUIDE:
${conferenceContext}`;

      const chatMessages_openai = [
        { role: "system" as const, content: systemPrompt },
        ...history.slice(-10).map(m => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
      ];

      // Set up SSE
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      // Stream response from OpenAI using GPT-5 nano - lightweight and cost-effective
      let stream;
      try {
        stream = await openai.chat.completions.create({
          model: "gpt-5-nano-2025-08-07",
          messages: chatMessages_openai,
          stream: true,
          max_completion_tokens: 1024,
          reasoning_effort: "low",
        } as any);
      } catch (apiError: any) {
        console.error("OpenAI API error:", apiError?.message || apiError);
        res.write(`data: ${JSON.stringify({ error: apiError?.message || "API error" })}\n\n`);
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
        return;
      }

      let fullResponse = "";

      for await (const chunk of stream as unknown as AsyncIterable<any>) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          fullResponse += content;
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      // Save assistant message
      await db.insert(chatMessages).values({
        sessionId,
        role: "assistant",
        content: fullResponse,
      });

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error processing chat message:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Failed to process message" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ message: "Failed to process message" });
      }
    }
  });

  // Chatbot: Clear chat history for a session
  app.delete("/api/chatbot/history/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      await db.delete(chatMessages).where(eq(chatMessages.sessionId, sessionId));
      res.json({ success: true, message: "Chat history cleared" });
    } catch (error) {
      console.error("Error clearing chat history:", error);
      res.status(500).json({ message: "Failed to clear chat history" });
    }
  });

  // ===== BOOTH STAMPS & PRIZE REDEMPTION =====

  // Get all booths
  app.get("/api/booths", async (req, res) => {
    try {
      const allBooths = await db.select().from(booths).orderBy(booths.id);
      res.json(allBooths);
    } catch (error) {
      console.error("Error fetching booths:", error);
      res.status(500).json({ message: "Failed to fetch booths" });
    }
  });

  // Get booth by QR code
  app.get("/api/booths/qr/:qrCode", async (req, res) => {
    try {
      const { qrCode } = req.params;
      const [booth] = await db.select().from(booths).where(eq(booths.qrCode, qrCode));
      if (!booth) {
        return res.status(404).json({ message: "Booth not found" });
      }
      res.json(booth);
    } catch (error) {
      console.error("Error fetching booth by QR:", error);
      res.status(500).json({ message: "Failed to fetch booth" });
    }
  });

  // Create a new booth (admin)
  app.post("/api/admin/booths", async (req, res) => {
    try {
      const { name, description } = req.body;
      if (!name || typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({ message: "Booth name is required" });
      }
      
      const qrCode = `booth_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const [newBooth] = await db.insert(booths).values({
        name: name.trim(),
        description: description?.trim() || null,
        qrCode,
      }).returning();
      
      res.json(newBooth);
    } catch (error) {
      console.error("Error creating booth:", error);
      res.status(500).json({ message: "Failed to create booth" });
    }
  });

  // Update a booth (admin)
  app.put("/api/admin/booths/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { name, description } = req.body;
      
      if (!name || typeof name !== 'string' || name.trim().length === 0) {
        return res.status(400).json({ message: "Booth name is required" });
      }
      
      const [updatedBooth] = await db.update(booths)
        .set({ 
          name: name.trim(), 
          description: description?.trim() || null 
        })
        .where(eq(booths.id, parseInt(id)))
        .returning();
      
      if (!updatedBooth) {
        return res.status(404).json({ message: "Booth not found" });
      }
      
      res.json(updatedBooth);
    } catch (error) {
      console.error("Error updating booth:", error);
      res.status(500).json({ message: "Failed to update booth" });
    }
  });

  // Delete a booth (admin)
  app.delete("/api/admin/booths/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const boothId = parseInt(id);
      
      // Delete related stamps first
      await db.delete(boothStamps).where(eq(boothStamps.boothId, boothId));
      
      // Delete the booth
      const [deletedBooth] = await db.delete(booths)
        .where(eq(booths.id, boothId))
        .returning();
      
      if (!deletedBooth) {
        return res.status(404).json({ message: "Booth not found" });
      }
      
      res.json({ success: true, message: "Booth deleted" });
    } catch (error) {
      console.error("Error deleting booth:", error);
      res.status(500).json({ message: "Failed to delete booth" });
    }
  });

  // Get stamps for a visitor by email
  app.get("/api/stamps/:visitorEmail", async (req, res) => {
    try {
      const { visitorEmail } = req.params;
      const email = visitorEmail.toLowerCase();
      
      const stamps = await db.select().from(boothStamps)
        .where(eq(boothStamps.visitorEmail, email))
        .orderBy(desc(boothStamps.collectedAt));
      
      // Get all booths to add names
      const allBooths = await db.select().from(booths);
      const boothMap = new Map(allBooths.map(b => [b.id, b.name]));
      
      // Add booth names to stamps
      const stampsWithNames = stamps.map(s => ({
        ...s,
        boothName: boothMap.get(s.boothId) || `Booth ${s.boothId}`
      }));
      
      // Get unique booth IDs
      const uniqueBoothIds = Array.from(new Set(stamps.map(s => s.boothId)));
      const totalStamps = uniqueBoothIds.length;
      
      // Check if already redeemed (by work email - since work email is used for both)
      const existingRedemption = await db.select().from(redemptions)
        .where(eq(redemptions.workEmail, email));
      
      // Get required stamps from settings
      const [stampsSetting] = await db.select().from(appSettings).where(eq(appSettings.key, "stamps_required"));
      const stampsRequired = stampsSetting ? parseInt(stampsSetting.value) : 5;
      
      res.json({
        stamps: stampsWithNames,
        totalStamps,
        boothIds: uniqueBoothIds,
        canRedeem: totalStamps >= stampsRequired && existingRedemption.length === 0,
        hasRedeemed: existingRedemption.length > 0,
        redemption: existingRedemption[0] || null
      });
    } catch (error) {
      console.error("Error fetching stamps:", error);
      res.status(500).json({ message: "Failed to fetch stamps" });
    }
  });

  // Collect a stamp from a booth
  app.post("/api/stamps", async (req, res) => {
    try {
      const parsed = collectStampRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid stamp data", errors: parsed.error.errors });
      }

      const { visitorEmail, visitorName, boothId } = parsed.data;
      const email = visitorEmail.toLowerCase();

      // Check if booth exists
      const [booth] = await db.select().from(booths).where(eq(booths.id, boothId));
      if (!booth) {
        return res.status(404).json({ message: "Booth not found" });
      }

      // Check if already stamped from this booth
      const existingStamp = await db.select().from(boothStamps)
        .where(and(
          eq(boothStamps.visitorEmail, email),
          eq(boothStamps.boothId, boothId)
        ));
      
      if (existingStamp.length > 0) {
        return res.status(400).json({ 
          message: "You already have a stamp from this booth",
          alreadyCollected: true 
        });
      }

      // Add stamp
      const [newStamp] = await db.insert(boothStamps).values({
        visitorEmail: email,
        visitorName: visitorName || null,
        boothId,
      }).returning();

      // Get updated count
      const stamps = await db.select().from(boothStamps)
        .where(eq(boothStamps.visitorEmail, email));
      const uniqueBoothIds = Array.from(new Set(stamps.map(s => s.boothId)));

      // Get required stamps from settings
      const [stampsSetting] = await db.select().from(appSettings).where(eq(appSettings.key, "stamps_required"));
      const stampsRequired = stampsSetting ? parseInt(stampsSetting.value) : 5;
      
      res.json({ 
        success: true, 
        stamp: newStamp,
        totalStamps: uniqueBoothIds.length,
        uniqueCount: uniqueBoothIds.length,
        boothName: booth.name,
        canRedeem: uniqueBoothIds.length >= stampsRequired
      });
    } catch (error) {
      console.error("Error collecting stamp:", error);
      res.status(500).json({ message: "Failed to collect stamp" });
    }
  });

  // Check redemption status for a visitor
  app.get("/api/redemption/:visitorEmail", async (req, res) => {
    try {
      const { visitorEmail } = req.params;
      const email = visitorEmail.toLowerCase();

      // Get stamps
      const stamps = await db.select().from(boothStamps)
        .where(eq(boothStamps.visitorEmail, email));
      const uniqueBoothIds = Array.from(new Set(stamps.map(s => s.boothId)));

      // Check if already redeemed with this email or work email
      const existingRedemption = await db.select().from(redemptions)
        .where(eq(redemptions.workEmail, email));

      // Get required stamps from settings
      const [stampsSetting] = await db.select().from(appSettings).where(eq(appSettings.key, "stamps_required"));
      const stampsRequired = stampsSetting ? parseInt(stampsSetting.value) : 5;
      
      res.json({
        uniqueCount: uniqueBoothIds.length,
        boothIds: uniqueBoothIds,
        canRedeem: uniqueBoothIds.length >= stampsRequired,
        hasRedeemed: existingRedemption.length > 0,
        redemption: existingRedemption[0] || null
      });
    } catch (error) {
      console.error("Error checking redemption:", error);
      res.status(500).json({ message: "Failed to check redemption status" });
    }
  });

  // Redeem prize
  app.post("/api/redeem", async (req, res) => {
    try {
      const parsed = redeemPrizeRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid redemption data", errors: parsed.error.errors });
      }

      const { workEmail, visitorName } = parsed.data;
      const email = workEmail.toLowerCase();

      // Check if work email already used for redemption
      const existingByWorkEmail = await db.select().from(redemptions)
        .where(eq(redemptions.workEmail, email));
      
      if (existingByWorkEmail.length > 0) {
        return res.status(400).json({ 
          message: "This work email has already been used to redeem a prize",
          alreadyRedeemed: true,
          existingRedemption: existingByWorkEmail[0]
        });
      }

      // Check stamp count using work email
      const stamps = await db.select().from(boothStamps)
        .where(eq(boothStamps.visitorEmail, email));
      const uniqueBoothIds = Array.from(new Set(stamps.map(s => s.boothId)));

      // Get required stamps from settings
      const [stampsSetting] = await db.select().from(appSettings).where(eq(appSettings.key, "stamps_required"));
      const stampsRequired = stampsSetting ? parseInt(stampsSetting.value) : 5;

      if (uniqueBoothIds.length < stampsRequired) {
        return res.status(400).json({ 
          message: `You need at least ${stampsRequired} stamps to redeem. You have ${uniqueBoothIds.length}.`,
          notEnoughStamps: true,
          currentCount: uniqueBoothIds.length,
          stampsRequired
        });
      }

      // Create redemption
      const [newRedemption] = await db.insert(redemptions).values({
        workEmail: email,
        visitorEmail: email,
        visitorName: visitorName,
        stampCount: uniqueBoothIds.length,
      }).returning();

      res.json({ 
        success: true, 
        redemption: newRedemption,
        message: "Congratulations! Prize redeemed successfully!"
      });
    } catch (error: any) {
      // Handle unique constraint violation
      if (error?.code === "23505") {
        return res.status(400).json({ 
          message: "This work email has already been used to redeem a prize",
          alreadyRedeemed: true
        });
      }
      console.error("Error redeeming prize:", error);
      res.status(500).json({ message: "Failed to redeem prize" });
    }
  });

  // Admin: Get all redemptions
  app.get("/api/admin/redemptions", isAdmin, async (req, res) => {
    try {
      const allRedemptions = await db.select().from(redemptions)
        .orderBy(desc(redemptions.redeemedAt));
      res.json(allRedemptions);
    } catch (error) {
      console.error("Error fetching redemptions:", error);
      res.status(500).json({ message: "Failed to fetch redemptions" });
    }
  });

  // Admin: Get all stamps summary
  app.get("/api/admin/stamps", isAdmin, async (req, res) => {
    try {
      const allStamps = await db.select().from(boothStamps)
        .orderBy(desc(boothStamps.collectedAt));
      res.json(allStamps);
    } catch (error) {
      console.error("Error fetching stamps:", error);
      res.status(500).json({ message: "Failed to fetch stamps" });
    }
  });

  // Admin: Get booth statistics (visitor counts per booth)
  app.get("/api/admin/booth-stats", isAdmin, async (req, res) => {
    try {
      const allBooths = await db.select().from(booths);
      const allStamps = await db.select().from(boothStamps);
      
      // Count unique visitors per booth
      const boothStats = allBooths.map(booth => {
        const boothStampsForBooth = allStamps.filter(s => s.boothId === booth.id);
        const uniqueVisitors = new Set(boothStampsForBooth.map(s => s.visitorEmail)).size;
        return {
          boothId: booth.id,
          boothName: booth.name,
          qrCode: booth.qrCode,
          uniqueVisitors,
          totalScans: boothStampsForBooth.length,
        };
      });
      
      const totalUniqueVisitors = new Set(allStamps.map(s => s.visitorEmail)).size;
      const allRedemptions = await db.select().from(redemptions);
      
      res.json({
        booths: boothStats,
        totalUniqueVisitors,
        totalRedemptions: allRedemptions.length,
        totalStamps: allStamps.length,
      });
    } catch (error) {
      console.error("Error fetching booth stats:", error);
      res.status(500).json({ message: "Failed to fetch booth statistics" });
    }
  });

  // Admin: Export booth visitors as CSV
  app.get("/api/admin/booth-visitors/:boothId/export", isAdmin, async (req, res) => {
    try {
      const boothId = parseInt(req.params.boothId);
      const booth = await db.select().from(booths).where(eq(booths.id, boothId));
      
      if (booth.length === 0) {
        return res.status(404).json({ message: "Booth not found" });
      }
      
      const stamps = await db.select().from(boothStamps)
        .where(eq(boothStamps.boothId, boothId))
        .orderBy(desc(boothStamps.collectedAt));
      
      // Generate CSV content
      const csvHeader = "Visitor Email,Visitor Name,Collected At\n";
      const csvRows = stamps.map(s => 
        `"${s.visitorEmail}","${s.visitorName || ''}","${new Date(s.collectedAt!).toISOString()}"`
      ).join("\n");
      
      const csvContent = csvHeader + csvRows;
      const filename = `booth_${booth[0].name.replace(/[^a-zA-Z0-9]/g, '_')}_visitors.csv`;
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(csvContent);
    } catch (error) {
      console.error("Error exporting booth visitors:", error);
      res.status(500).json({ message: "Failed to export booth visitors" });
    }
  });

  // Admin: Export all booth visitors as CSV
  app.get("/api/admin/all-visitors/export", isAdmin, async (req, res) => {
    try {
      const allBooths = await db.select().from(booths);
      const allStamps = await db.select().from(boothStamps)
        .orderBy(desc(boothStamps.collectedAt));
      
      // Create booth name lookup
      const boothMap = new Map(allBooths.map(b => [b.id, b.name]));
      
      // Generate CSV content
      const csvHeader = "Booth Name,Visitor Email,Visitor Name,Collected At\n";
      const csvRows = allStamps.map(s => 
        `"${boothMap.get(s.boothId) || 'Unknown'}","${s.visitorEmail}","${s.visitorName || ''}","${new Date(s.collectedAt!).toISOString()}"`
      ).join("\n");
      
      const csvContent = csvHeader + csvRows;
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="all_booth_visitors.csv"');
      res.send(csvContent);
    } catch (error) {
      console.error("Error exporting all visitors:", error);
      res.status(500).json({ message: "Failed to export visitors" });
    }
  });

  // Admin: Reset stamps and redemptions
  app.delete("/api/admin/reset/stamps", isAdmin, async (req, res) => {
    try {
      await db.delete(boothStamps);
      await db.delete(redemptions);
      
      // Save reset timestamp so clients can clear their localStorage
      const resetTimestamp = new Date().toISOString();
      await db.insert(appSettings)
        .values({ key: "stamps_reset_at", value: resetTimestamp, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: appSettings.key,
          set: { value: resetTimestamp, updatedAt: new Date() }
        });
      
      res.json({ success: true, message: "All stamps and redemptions have been cleared" });
    } catch (error) {
      console.error("Error clearing stamps:", error);
      res.status(500).json({ message: "Failed to clear stamps" });
    }
  });
  
  // Get stamps reset timestamp (for client localStorage sync)
  app.get("/api/settings/stamps-reset", async (req, res) => {
    try {
      const [setting] = await db.select().from(appSettings).where(eq(appSettings.key, "stamps_reset_at"));
      res.json({ resetAt: setting?.value || null });
    } catch (error) {
      console.error("Error fetching stamps reset timestamp:", error);
      res.json({ resetAt: null });
    }
  });

  return httpServer;
}
