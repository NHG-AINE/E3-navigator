import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, MapPin, Layers } from "lucide-react";
import { venues, sessions } from "@shared/conferenceData";

export default function Venues() {
  const getSessionCountForVenue = (venueId: string) => {
    return sessions.filter(s => s.venueId === venueId && !s.isBreak).length;
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-border bg-background">
        <h1 className="text-xl font-bold">Venues</h1>
        <p className="text-sm text-muted-foreground">
          Conference locations at CHI and ICH
        </p>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          <Card className="border-card-border overflow-hidden">
            <div className="h-32 bg-gradient-to-br from-primary/20 to-accent/20 flex items-center justify-center">
              <Building2 className="w-16 h-16 text-primary/40" />
            </div>
            <CardContent className="p-4">
              <h2 className="font-bold text-lg mb-2">Centre for Healthcare Innovation (CHI)</h2>
              <p className="text-sm text-muted-foreground mb-4">
                The main conference venue hosting most sessions, workshops, and plenary events.
              </p>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPin className="w-4 h-4" />
                <span>Tan Tock Seng Hospital Campus</span>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-3">
            {venues.map((venue) => {
              const sessionCount = getSessionCountForVenue(venue.id);
              
              return (
                <Card key={venue.id} className="border-card-border" data-testid={`card-venue-${venue.id}`}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <h3 className="font-semibold">{venue.name}</h3>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1.5">
                            <Layers className="w-4 h-4" />
                            {venue.level}
                          </span>
                          <span className="flex items-center gap-1.5">
                            <Building2 className="w-4 h-4" />
                            {venue.building}
                          </span>
                        </div>
                      </div>
                      <Badge variant="secondary">
                        {sessionCount} session{sessionCount !== 1 ? 's' : ''}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card className="border-card-border bg-muted/50">
            <CardContent className="p-4">
              <h3 className="font-semibold mb-2">Getting Around</h3>
              <ul className="text-sm text-muted-foreground space-y-2">
                <li className="flex items-start gap-2">
                  <span className="text-primary">1.</span>
                  <span>Registration is at CHI Auditorium, Level 4</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">2.</span>
                  <span>Most sessions are held at various CHI levels</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">3.</span>
                  <span>SIMTAC is on CHI Level 8 for simulation workshops</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">4.</span>
                  <span>SSTC at ICH Level B2 hosts surgical training</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-primary">5.</span>
                  <span>3D Printing Center is at CHI Level 1</span>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </ScrollArea>
    </div>
  );
}
