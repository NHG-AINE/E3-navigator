import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { DaySelector } from "@/components/DaySelector";
import { TrackFilter } from "@/components/TrackFilter";
import { SessionCard } from "@/components/SessionCard";
import { SessionDetail } from "@/components/SessionDetail";
import { sessions, tracks, venues } from "@shared/conferenceData";
import type { Session } from "@shared/schema";

type CapacityMap = Record<string, { maxCapacity: number; currentCount: number; available: number }>;

function getSingaporeTime(): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Singapore" }));
}

function getDefaultDay(): number {
  const sgTime = getSingaporeTime();
  const month = sgTime.getMonth() + 1;
  const day = sgTime.getDate();
  if (month === 4 && day === 16) {
    return 2;
  }
  return 1;
}

function isConferenceDay(): boolean {
  const sgTime = getSingaporeTime();
  const month = sgTime.getMonth() + 1;
  const day = sgTime.getDate();
  return month === 4 && (day === 15 || day === 16);
}

function isSessionPast(session: Session): boolean {
  const sgTime = getSingaporeTime();
  const month = sgTime.getMonth() + 1;
  const day = sgTime.getDate();
  
  if (month !== 4) return false;
  if (day < 15) return false;
  if (day > 16) return true;
  
  const sessionDay = session.day;
  const currentDay = day === 15 ? 1 : 2;
  
  if (sessionDay < currentDay) return true;
  if (sessionDay > currentDay) return false;
  
  const [endHour, endMinute] = session.endTime.split(":").map(Number);
  const currentHour = sgTime.getHours();
  const currentMinute = sgTime.getMinutes();
  
  if (currentHour > endHour) return true;
  if (currentHour === endHour && currentMinute >= endMinute) return true;
  
  return false;
}

function isSessionOngoing(session: Session): boolean {
  const sgTime = getSingaporeTime();
  const month = sgTime.getMonth() + 1;
  const day = sgTime.getDate();
  
  if (month !== 4 || (day !== 15 && day !== 16)) return false;
  
  const sessionDay = session.day;
  const currentDay = day === 15 ? 1 : 2;
  
  if (sessionDay !== currentDay) return false;
  
  const [startHour, startMinute] = session.startTime.split(":").map(Number);
  const [endHour, endMinute] = session.endTime.split(":").map(Number);
  const currentHour = sgTime.getHours();
  const currentMinute = sgTime.getMinutes();
  
  const currentMinutes = currentHour * 60 + currentMinute;
  const startMinutes = startHour * 60 + startMinute;
  const endMinutes = endHour * 60 + endMinute;
  
  return currentMinutes >= startMinutes && currentMinutes < endMinutes;
}

function findCurrentOrNextSessionTime(sessionsForDay: Session[]): string | null {
  const sgTime = getSingaporeTime();
  const currentHour = sgTime.getHours();
  const currentMinute = sgTime.getMinutes();
  const currentMinutes = currentHour * 60 + currentMinute;
  
  const sortedSessions = [...sessionsForDay].sort((a, b) => 
    a.startTime.localeCompare(b.startTime)
  );
  
  for (const session of sortedSessions) {
    const [startHour, startMinute] = session.startTime.split(":").map(Number);
    const [endHour, endMinute] = session.endTime.split(":").map(Number);
    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;
    
    if (currentMinutes < endMinutes) {
      return `${session.startTime}-${session.endTime}`;
    }
  }
  
  return null;
}

export default function Schedule() {
  const [selectedDay, setSelectedDay] = useState(getDefaultDay);
  const [selectedTrack, setSelectedTrack] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);
  const [openQaOnLoad, setOpenQaOnLoad] = useState(false);
  const [hasScrolled, setHasScrolled] = useState(false);
  const timeSlotRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  // Handle URL parameters for opening session with Q&A
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session');
    const openQa = params.get('qa') === 'true';
    
    if (sessionId) {
      const session = sessions.find(s => s.id === sessionId);
      if (session) {
        setSelectedDay(session.day);
        setSelectedSession(session);
        if (openQa) {
          setOpenQaOnLoad(true);
        }
        // Clear the URL parameters
        window.history.replaceState({}, '', '/schedule');
      }
    }
  }, []);

  const { data: capacityData } = useQuery<CapacityMap>({
    queryKey: ['/api/capacity'],
    refetchInterval: 30000,
  });

  const filteredSessions = useMemo(() => {
    return sessions
      .filter((session) => {
        if (session.day !== selectedDay) return false;
        if (selectedTrack && session.trackId !== selectedTrack) return false;
        if (searchQuery) {
          const query = searchQuery.toLowerCase();
          const matchesTitle = session.title.toLowerCase().includes(query);
          const matchesSpeakers = session.speakers.some(s => 
            s.name.toLowerCase().includes(query) || 
            s.title.toLowerCase().includes(query)
          );
          const matchesSynopsis = session.synopsis.toLowerCase().includes(query);
          if (!matchesTitle && !matchesSpeakers && !matchesSynopsis) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const timeCompare = a.startTime.localeCompare(b.startTime);
        if (timeCompare !== 0) return timeCompare;
        return a.title.localeCompare(b.title);
      });
  }, [selectedDay, selectedTrack, searchQuery]);

  const getTrack = (trackId: string) => tracks.find(t => t.id === trackId)!;
  const getVenue = (venueId: string) => venues.find(v => v.id === venueId)!;

  const groupedSessions = useMemo(() => {
    const groups: { time: string; sessions: Session[] }[] = [];
    let currentTime = "";

    filteredSessions.forEach((session) => {
      const timeKey = `${session.startTime}-${session.endTime}`;
      if (timeKey !== currentTime) {
        currentTime = timeKey;
        groups.push({ time: timeKey, sessions: [session] });
      } else {
        groups[groups.length - 1].sessions.push(session);
      }
    });

    return groups;
  }, [filteredSessions]);

  // Auto-scroll to current time slot on conference days
  useEffect(() => {
    if (hasScrolled || !isConferenceDay()) return;
    
    const sessionsForDay = sessions.filter(s => s.day === selectedDay);
    const targetTime = findCurrentOrNextSessionTime(sessionsForDay);
    
    if (targetTime) {
      // Small delay to ensure refs are set
      setTimeout(() => {
        const element = timeSlotRefs.current.get(targetTime);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setHasScrolled(true);
        }
      }, 100);
    }
  }, [selectedDay, hasScrolled, groupedSessions]);

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 space-y-4 border-b border-border bg-background">
        <DaySelector selectedDay={selectedDay} onSelectDay={setSelectedDay} />
        
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search sessions, speakers..."
            className="pl-10"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            data-testid="input-search"
          />
        </div>

        <TrackFilter
          tracks={tracks}
          selectedTrack={selectedTrack}
          onSelectTrack={setSelectedTrack}
        />
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          {groupedSessions.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No sessions found</p>
              {searchQuery && (
                <p className="text-sm text-muted-foreground mt-1">
                  Try adjusting your search or filters
                </p>
              )}
            </div>
          ) : (
            groupedSessions.map(({ time, sessions: groupSessions }) => (
              <div 
                key={time} 
                className="space-y-3"
                ref={(el) => {
                  if (el) timeSlotRefs.current.set(time, el);
                }}
              >
                {groupSessions.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    track={getTrack(session.trackId)}
                    venue={getVenue(session.venueId)}
                    isPast={isSessionPast(session)}
                    isOngoing={isSessionOngoing(session)}
                    capacity={capacityData?.[session.id]}
                    onClick={() => setSelectedSession(session)}
                  />
                ))}
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {selectedSession && (
        <SessionDetail
          session={selectedSession}
          track={getTrack(selectedSession.trackId)}
          venue={getVenue(selectedSession.venueId)}
          onClose={() => { setSelectedSession(null); setOpenQaOnLoad(false); }}
          openQaOnLoad={openQaOnLoad}
        />
      )}
    </div>
  );
}
