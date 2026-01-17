import { Heart, Clock, MapPin, Users, AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useFavorites } from "@/hooks/useFavorites";
import { formatTimeRange, getTrackColorClasses, getTrackDotColor } from "@/lib/utils";
import type { Session, Track, Venue } from "@shared/schema";

interface SessionCardProps {
  session: Session;
  track: Track;
  venue: Venue;
  isPast?: boolean;
  isOngoing?: boolean;
  capacity?: { maxCapacity: number; currentCount: number; available: number };
  onClick: () => void;
}

export function SessionCard({ session, track, venue, isPast = false, isOngoing = false, capacity, onClick }: SessionCardProps) {
  const { toggleFavorite, isFavorite } = useFavorites();
  const favorite = isFavorite(session.id);
  const trackColors = getTrackColorClasses(track.color);
  const dotColor = getTrackDotColor(track.color);

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(session.id);
  };

  if (session.isBreak) {
    return (
      <div className="flex items-center gap-3 py-4 px-4 bg-muted/50 rounded-md" data-testid={`card-break-${session.id}`}>
        <div className={`w-1.5 h-12 rounded-full ${dotColor}`} />
        <div className="flex-1">
          <p className="font-medium text-muted-foreground">{session.title}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {formatTimeRange(session.startTime, session.endTime)}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {venue.shortName} ({venue.level})
            </span>
          </div>
        </div>
      </div>
    );
  }

  const cardClasses = isPast 
    ? 'opacity-50' 
    : isOngoing 
      ? 'ring-2 ring-green-500 border-green-500 bg-green-50 dark:bg-green-950/30' 
      : '';

  return (
    <Card 
      className={`hover-elevate cursor-pointer transition-all border-card-border ${cardClasses}`}
      onClick={onClick}
      data-testid={`card-session-${session.id}`}
    >
      <CardContent className="p-4">
        <div className="flex gap-3">
          <div className={`w-1.5 shrink-0 rounded-full ${isPast ? 'bg-muted-foreground' : isOngoing ? 'bg-green-500 animate-pulse' : dotColor}`} />
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-base leading-tight line-clamp-2 mb-1.5">
                  {session.title}
                </h3>
                
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <Badge 
                    variant="secondary" 
                    className={`${trackColors.bg} ${trackColors.text} ${trackColors.border} border text-xs`}
                  >
                    {track.shortName}
                  </Badge>
                  
                  {isOngoing && (
                    <Badge variant="secondary" className="bg-green-500 text-white border-green-600 text-xs animate-pulse">
                      Ongoing
                    </Badge>
                  )}
                  
                  {session.isFullySubscribed && (
                    <Badge variant="secondary" className="bg-destructive/10 text-destructive border border-destructive/30 text-xs">
                      <AlertCircle className="w-3 h-3 mr-1" />
                      Full
                    </Badge>
                  )}
                </div>
              </div>
              
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                onClick={handleFavoriteClick}
                data-testid={`button-favorite-${session.id}`}
              >
                <Heart 
                  className={`w-5 h-5 transition-colors ${
                    favorite ? 'fill-destructive text-destructive' : 'text-muted-foreground'
                  }`} 
                />
              </Button>
            </div>
            
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                {formatTimeRange(session.startTime, session.endTime)}
              </span>
              
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4" />
                {venue.shortName}
              </span>
              
              {session.speakers.length > 0 && (
                <span className="flex items-center gap-1.5">
                  <Users className="w-4 h-4" />
                  {session.speakers.length} speaker{session.speakers.length !== 1 ? 's' : ''}
                </span>
              )}
              
              {capacity && (
                <span className={`flex items-center gap-1.5 font-medium ${
                  capacity.currentCount >= capacity.maxCapacity 
                    ? 'text-destructive' 
                    : capacity.currentCount >= capacity.maxCapacity * 0.8
                      ? 'text-orange-500'
                      : capacity.currentCount > 0
                        ? 'text-green-600 dark:text-green-400'
                        : 'text-muted-foreground'
                }`}>
                  <Users className="w-4 h-4" />
                  {capacity.currentCount}/{capacity.maxCapacity} seats
                </span>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
