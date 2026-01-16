import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { getTrackDotColor } from "@/lib/utils";
import type { Track } from "@shared/schema";

interface TrackFilterProps {
  tracks: Track[];
  selectedTrack: string | null;
  onSelectTrack: (trackId: string | null) => void;
}

export function TrackFilter({ tracks, selectedTrack, onSelectTrack }: TrackFilterProps) {
  const visibleTracks = tracks.filter(t => t.id !== 'break');

  return (
    <ScrollArea className="w-full whitespace-nowrap">
      <div className="flex gap-2 pb-2">
        <Button
          variant={selectedTrack === null ? "default" : "outline"}
          size="sm"
          onClick={() => onSelectTrack(null)}
          className="shrink-0"
          data-testid="button-filter-all"
        >
          All Sessions
        </Button>
        
        {visibleTracks.map((track) => {
          const dotColor = getTrackDotColor(track.color);
          const isSelected = selectedTrack === track.id;
          
          return (
            <Button
              key={track.id}
              variant={isSelected ? "default" : "outline"}
              size="sm"
              onClick={() => onSelectTrack(track.id)}
              className="shrink-0 gap-2"
              data-testid={`button-filter-${track.id}`}
            >
              <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-primary-foreground' : dotColor}`} />
              {track.shortName}
            </Button>
          );
        })}
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
}
