import { Heart, Clock, MapPin, Users, AlertCircle, X, Building2, ChevronRight, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useFavorites } from "@/hooks/useFavorites";
import { formatTimeRange, formatDate, getTrackColorClasses, getTrackDotColor } from "@/lib/utils";
import type { Session, Track, Venue } from "@shared/schema";
import { useLocation } from "wouter";

interface SessionDetailProps {
  session: Session;
  track: Track;
  venue: Venue;
  onClose: () => void;
}

export function SessionDetail({ session, track, venue, onClose }: SessionDetailProps) {
  const { toggleFavorite, isFavorite } = useFavorites();
  const [, setLocation] = useLocation();
  const favorite = isFavorite(session.id);
  const trackColors = getTrackColorClasses(track.color);
  const dotColor = getTrackDotColor(track.color);

  const handleCheckIn = () => {
    onClose();
    setLocation(`/checkin/${session.id}`);
  };

  const presenters = session.speakers.filter(s => s.role === 'presenter');
  const facilitators = session.speakers.filter(s => s.role === 'facilitator');
  const panellists = session.speakers.filter(s => s.role === 'panellist');

  return (
    <div className="fixed inset-0 z-[200] bg-background/80 backdrop-blur-sm" data-testid="modal-session-detail">
      <div className="fixed inset-x-0 bottom-0 top-0 md:inset-4 md:m-auto md:max-w-2xl md:max-h-[90vh] bg-background border border-border rounded-t-xl md:rounded-xl shadow-xl flex flex-col">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${dotColor}`} />
            <Badge 
              variant="secondary" 
              className={`${trackColors.bg} ${trackColors.text} ${trackColors.border} border`}
            >
              {track.name}
            </Badge>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} data-testid="button-close-detail">
            <X className="w-5 h-5" />
          </Button>
        </div>

        <ScrollArea className="flex-1 p-4">
          <div className="space-y-6">
            <div>
              <h1 className="text-xl font-bold leading-tight mb-3">{session.title}</h1>
              
              <div className="flex flex-wrap items-center gap-2 mb-4">
                {session.isFullySubscribed && (
                  <Badge variant="secondary" className="bg-destructive/10 text-destructive border border-destructive/30">
                    <AlertCircle className="w-3 h-3 mr-1" />
                    Fully Subscribed
                  </Badge>
                )}
                {session.isPlenary && (
                  <Badge variant="default">
                    Plenary Session
                  </Badge>
                )}
                {session.notes && (
                  <Badge variant="outline" className="text-muted-foreground">
                    {session.notes}
                  </Badge>
                )}
              </div>

              <div className="grid gap-3 text-sm">
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-md">
                  <Clock className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Day {session.day} - {formatDate(session.date)}</p>
                    <p className="text-muted-foreground">{formatTimeRange(session.startTime, session.endTime)}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-md">
                  <MapPin className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">{venue.name}</p>
                    <p className="text-muted-foreground">{venue.level}, {venue.building}</p>
                  </div>
                </div>
              </div>
            </div>

            <Separator />

            <div>
              <h2 className="font-semibold mb-3">Synopsis</h2>
              <p className="text-muted-foreground leading-relaxed">{session.synopsis}</p>
            </div>

            {session.speakers.length > 0 && (
              <>
                <Separator />
                <div>
                  <h2 className="font-semibold mb-3 flex items-center gap-2">
                    <Users className="w-5 h-5" />
                    Speakers
                  </h2>
                  
                  <div className="space-y-4">
                    {presenters.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">Presenters</p>
                        <div className="space-y-2">
                          {presenters.map((speaker, idx) => (
                            <div key={idx} className="p-3 bg-muted/50 rounded-md">
                              <p className="font-medium">{speaker.name}</p>
                              <p className="text-sm text-muted-foreground">{speaker.title}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {facilitators.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">Facilitators</p>
                        <div className="space-y-2">
                          {facilitators.map((speaker, idx) => (
                            <div key={idx} className="p-3 bg-muted/50 rounded-md">
                              <p className="font-medium">{speaker.name}</p>
                              <p className="text-sm text-muted-foreground">{speaker.title}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {panellists.length > 0 && (
                      <div>
                        <p className="text-sm font-medium text-muted-foreground mb-2">Panellists</p>
                        <div className="space-y-2">
                          {panellists.map((speaker, idx) => (
                            <div key={idx} className="p-3 bg-muted/50 rounded-md">
                              <p className="font-medium">{speaker.name}</p>
                              <p className="text-sm text-muted-foreground">{speaker.title}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-border space-y-2">
          {!session.isBreak && (
            <Button
              className="w-full"
              variant="default"
              onClick={handleCheckIn}
              data-testid="button-check-in-session"
            >
              <QrCode className="w-5 h-5 mr-2" />
              Check In to Session
            </Button>
          )}
          <Button
            className="w-full"
            variant={favorite ? "secondary" : session.isBreak ? "default" : "outline"}
            onClick={() => toggleFavorite(session.id)}
            data-testid="button-toggle-favorite"
          >
            <Heart className={`w-5 h-5 mr-2 ${favorite ? 'fill-current' : ''}`} />
            {favorite ? 'Remove from Favorites' : 'Add to Favorites'}
          </Button>
        </div>
      </div>
    </div>
  );
}
