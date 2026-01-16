import { useState, useMemo } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { DaySelector } from "@/components/DaySelector";
import { TrackFilter } from "@/components/TrackFilter";
import { SessionCard } from "@/components/SessionCard";
import { SessionDetail } from "@/components/SessionDetail";
import { sessions, tracks, venues } from "@shared/conferenceData";
import type { Session } from "@shared/schema";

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

export default function Schedule() {
  const [selectedDay, setSelectedDay] = useState(getDefaultDay);
  const [selectedTrack, setSelectedTrack] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);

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
              <div key={time} className="space-y-3">
                {groupSessions.map((session) => (
                  <SessionCard
                    key={session.id}
                    session={session}
                    track={getTrack(session.trackId)}
                    venue={getVenue(session.venueId)}
                    isPast={isSessionPast(session)}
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
          onClose={() => setSelectedSession(null)}
        />
      )}
    </div>
  );
}
