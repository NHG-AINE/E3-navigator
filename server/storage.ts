import { sessions, tracks, venues } from "@shared/conferenceData";
import type { Session, Track, Venue } from "@shared/schema";

export interface IStorage {
  getSessions(): Promise<Session[]>;
  getSessionsByDay(day: number): Promise<Session[]>;
  getSessionsByTrack(trackId: string): Promise<Session[]>;
  getSession(id: string): Promise<Session | undefined>;
  getTracks(): Promise<Track[]>;
  getTrack(id: string): Promise<Track | undefined>;
  getVenues(): Promise<Venue[]>;
  getVenue(id: string): Promise<Venue | undefined>;
}

export class MemStorage implements IStorage {
  private sessionsData: Map<string, Session>;
  private tracksData: Map<string, Track>;
  private venuesData: Map<string, Venue>;

  constructor() {
    this.sessionsData = new Map(sessions.map(s => [s.id, s]));
    this.tracksData = new Map(tracks.map(t => [t.id, t]));
    this.venuesData = new Map(venues.map(v => [v.id, v]));
  }

  async getSessions(): Promise<Session[]> {
    return Array.from(this.sessionsData.values());
  }

  async getSessionsByDay(day: number): Promise<Session[]> {
    return Array.from(this.sessionsData.values()).filter(s => s.day === day);
  }

  async getSessionsByTrack(trackId: string): Promise<Session[]> {
    return Array.from(this.sessionsData.values()).filter(s => s.trackId === trackId);
  }

  async getSession(id: string): Promise<Session | undefined> {
    return this.sessionsData.get(id);
  }

  async getTracks(): Promise<Track[]> {
    return Array.from(this.tracksData.values());
  }

  async getTrack(id: string): Promise<Track | undefined> {
    return this.tracksData.get(id);
  }

  async getVenues(): Promise<Venue[]> {
    return Array.from(this.venuesData.values());
  }

  async getVenue(id: string): Promise<Venue | undefined> {
    return this.venuesData.get(id);
  }
}

export const storage = new MemStorage();
