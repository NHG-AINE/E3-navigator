import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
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

  return httpServer;
}
