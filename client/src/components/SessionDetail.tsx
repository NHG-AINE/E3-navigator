import { useState } from "react";
import { Heart, Clock, MapPin, Users, AlertCircle, X, Building2, ChevronRight, QrCode, Star, MessageSquare, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useFavorites } from "@/hooks/useFavorites";
import { formatTimeRange, formatDate, getTrackColorClasses, getTrackDotColor } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Session, Track, Venue } from "@shared/schema";
import { useLocation } from "wouter";

interface SessionDetailProps {
  session: Session;
  track: Track;
  venue: Venue;
  onClose: () => void;
}

function StarRating({ rating, onRatingChange }: { rating: number; onRatingChange: (rating: number) => void }) {
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onRatingChange(star)}
          className="p-1 transition-colors"
          data-testid={`button-star-${star}`}
        >
          <Star
            className={`w-8 h-8 ${
              star <= rating
                ? "fill-yellow-400 text-yellow-400"
                : "text-muted-foreground"
            }`}
          />
        </button>
      ))}
    </div>
  );
}

interface FeedbackFormProps {
  sessionId: string;
  speakerLabel?: string;
  speakerName?: string;
  onClose?: () => void;
}

function FeedbackForm({ sessionId, speakerLabel, speakerName, onClose }: FeedbackFormProps) {
  const [rating, setRating] = useState(0);
  const [comments, setComments] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (rating === 0) {
      toast({ title: "Please select a rating", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      await apiRequest("POST", "/api/feedback", {
        sessionId,
        speakerLabel,
        rating,
        comments: comments.trim() || undefined,
      });
      setSubmitted(true);
      toast({ title: "Thank you for your feedback!" });
    } catch (error) {
      toast({ title: "Failed to submit feedback", variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="text-center py-6">
        <div className="text-green-500 mb-3">
          <Star className="w-12 h-12 mx-auto fill-current" />
        </div>
        <p className="font-medium text-lg">Thank you for your feedback!</p>
        <p className="text-sm text-muted-foreground mb-4">Your response has been recorded.</p>
        {onClose && (
          <Button variant="outline" onClick={onClose} data-testid="button-close-feedback">
            Close
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {speakerName && (
        <p className="text-sm font-medium text-muted-foreground">
          Rate {speakerName}
        </p>
      )}
      <div>
        <p className="text-sm mb-2">How many stars would you give this {speakerLabel ? "speaker" : "session"}?</p>
        <StarRating rating={rating} onRatingChange={setRating} />
      </div>
      <div>
        <p className="text-sm mb-2">Any comments? (optional)</p>
        <Textarea
          placeholder="Share your thoughts..."
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          className="resize-none"
          rows={3}
          data-testid="textarea-feedback-comments"
        />
      </div>
      <div className="flex gap-2 pt-2">
        {onClose && (
          <Button
            variant="outline"
            onClick={onClose}
            className="flex-1"
            data-testid="button-back-feedback"
          >
            Back
          </Button>
        )}
        <Button
          onClick={handleSubmit}
          disabled={rating === 0 || isSubmitting}
          className="flex-1"
          data-testid="button-submit-feedback"
        >
          <Send className="w-4 h-4 mr-2" />
          {isSubmitting ? "Submitting..." : "Submit"}
        </Button>
      </div>
    </div>
  );
}

export function SessionDetail({ session, track, venue, onClose }: SessionDetailProps) {
  const { toggleFavorite, isFavorite } = useFavorites();
  const [, setLocation] = useLocation();
  const [feedbackOpen, setFeedbackOpen] = useState(false);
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

  const isSharkTank = session.title.toLowerCase().includes("shark tank");
  const showSpeakerFeedback = session.isPlenary && !isSharkTank && presenters.length >= 2;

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

            {!session.isBreak && (
              <>
                <Separator />
                <div>
                  <Button
                    variant="outline"
                    onClick={() => setFeedbackOpen(true)}
                    className="w-full"
                    data-testid="button-give-feedback"
                  >
                    <MessageSquare className="w-5 h-5 mr-2" />
                    Give Feedback
                  </Button>
                </div>
              </>
            )}

            <Dialog open={feedbackOpen} onOpenChange={setFeedbackOpen}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <MessageSquare className="w-5 h-5" />
                    Session Feedback
                  </DialogTitle>
                </DialogHeader>
                <div className="py-2">
                  {showSpeakerFeedback ? (
                    <Tabs defaultValue="speaker1" className="w-full">
                      <TabsList className="grid w-full grid-cols-2 mb-4">
                        <TabsTrigger value="speaker1" data-testid="tab-speaker1">Speaker 1</TabsTrigger>
                        <TabsTrigger value="speaker2" data-testid="tab-speaker2">Speaker 2</TabsTrigger>
                      </TabsList>
                      <TabsContent value="speaker1">
                        <FeedbackForm
                          sessionId={session.id}
                          speakerLabel="Speaker 1"
                          speakerName={presenters[0]?.name}
                          onClose={() => setFeedbackOpen(false)}
                        />
                      </TabsContent>
                      <TabsContent value="speaker2">
                        <FeedbackForm
                          sessionId={session.id}
                          speakerLabel="Speaker 2"
                          speakerName={presenters[1]?.name}
                          onClose={() => setFeedbackOpen(false)}
                        />
                      </TabsContent>
                    </Tabs>
                  ) : (
                    <FeedbackForm 
                      sessionId={session.id} 
                      onClose={() => setFeedbackOpen(false)}
                    />
                  )}
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </ScrollArea>

        <div className="p-4 border-t border-border space-y-2">
          <Button
            className="w-full"
            variant={favorite ? "secondary" : "default"}
            onClick={() => toggleFavorite(session.id)}
            data-testid="button-toggle-favorite"
          >
            <Heart className={`w-5 h-5 mr-2 ${favorite ? 'fill-current' : ''}`} />
            {favorite ? 'Remove from Favorites' : 'Add to Favorites'}
          </Button>
          {!session.isBreak && (
            <p className="text-xs text-center text-muted-foreground pt-1">
              <QrCode className="w-3 h-3 inline mr-1" />
              Scan QR code at the venue to check in
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
