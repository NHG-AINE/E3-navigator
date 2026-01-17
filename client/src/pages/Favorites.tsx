import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Heart } from "lucide-react";
import { SessionCard } from "@/components/SessionCard";
import { SessionDetail } from "@/components/SessionDetail";
import { DaySelector } from "@/components/DaySelector";
import { useFavorites } from "@/hooks/useFavorites";
import { sessions, tracks, venues } from "@shared/conferenceData";
import type { Session } from "@shared/schema";

type CapacityMap = Record<string, { maxCapacity: number; currentCount: number; available: number }>;

export default function Favorites() {
  const { favorites } = useFavorites();
  const [selectedDay, setSelectedDay] = useState(1);
  const [selectedSession, setSelectedSession] = useState<Session | null>(null);

  const { data: capacityData } = useQuery<CapacityMap>({
    queryKey: ['/api/capacity'],
    refetchInterval: 30000,
  });

  const favoriteSessions = useMemo(() => {
    return sessions
      .filter((session) => favorites.has(session.id) && session.day === selectedDay)
      .sort((a, b) => {
        const timeCompare = a.startTime.localeCompare(b.startTime);
        if (timeCompare !== 0) return timeCompare;
        return a.title.localeCompare(b.title);
      });
  }, [favorites, selectedDay]);

  const totalFavorites = useMemo(() => {
    return sessions.filter((session) => favorites.has(session.id)).length;
  }, [favorites]);

  const getTrack = (trackId: string) => tracks.find(t => t.id === trackId)!;
  const getVenue = (venueId: string) => venues.find(v => v.id === venueId)!;

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 space-y-4 border-b border-border bg-background">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">My Schedule</h1>
            <p className="text-sm text-muted-foreground">
              {totalFavorites} session{totalFavorites !== 1 ? 's' : ''} saved
            </p>
          </div>
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Heart className="w-6 h-6 text-primary" />
          </div>
        </div>

        <DaySelector selectedDay={selectedDay} onSelectDay={setSelectedDay} />
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-3">
          {favoriteSessions.length === 0 ? (
            <div className="text-center py-12">
              <Heart className="w-12 h-12 mx-auto text-muted-foreground/30 mb-4" />
              <p className="text-muted-foreground font-medium">No favorites for Day {selectedDay}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {totalFavorites === 0 
                  ? "Tap the heart icon on any session to save it here"
                  : "Switch days to see your other saved sessions"
                }
              </p>
            </div>
          ) : (
            favoriteSessions.map((session) => (
              <SessionCard
                key={session.id}
                session={session}
                track={getTrack(session.trackId)}
                venue={getVenue(session.venueId)}
                capacity={capacityData?.[session.id]}
                onClick={() => setSelectedSession(session)}
              />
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
