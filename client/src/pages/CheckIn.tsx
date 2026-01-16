import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, Users, Clock, MapPin, AlertCircle, ArrowLeft } from "lucide-react";
import { sessions, tracks, venues } from "@shared/conferenceData";
import { formatTimeRange } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import e3Logo from "@assets/e3_logo.png";

const STORAGE_KEY = "e3_attendee_info";
const EXPIRY_HOURS = 72;

interface StoredAttendeeInfo {
  email: string;
  name: string;
  organization: string;
  expiresAt: number;
}

function getStoredAttendeeInfo(): StoredAttendeeInfo | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const data: StoredAttendeeInfo = JSON.parse(stored);
    if (Date.now() > data.expiresAt) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function saveAttendeeInfo(email: string, name: string, organization: string) {
  const data: StoredAttendeeInfo = {
    email,
    name,
    organization,
    expiresAt: Date.now() + EXPIRY_HOURS * 60 * 60 * 1000,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export default function CheckIn() {
  const [, params] = useRoute("/checkin/:sessionId");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const sessionId = params?.sessionId;
  
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [organization, setOrganization] = useState("");
  const [isCheckedIn, setIsCheckedIn] = useState(false);
  const [sessionInfo, setSessionInfo] = useState<{ title: string; startTime: string; endTime: string } | null>(null);

  useEffect(() => {
    const stored = getStoredAttendeeInfo();
    if (stored) {
      setEmail(stored.email);
      setName(stored.name);
      setOrganization(stored.organization);
    }
  }, []);

  const session = sessions.find(s => s.id === sessionId);
  const track = session ? tracks.find(t => t.id === session.trackId) : null;
  const venue = session ? venues.find(v => v.id === session.venueId) : null;

  const { data: capacity } = useQuery({
    queryKey: ["/api/capacity", sessionId],
    queryFn: async () => {
      const res = await fetch(`/api/capacity/${sessionId}`);
      return res.json();
    },
    enabled: !!sessionId,
    refetchInterval: 5000,
  });

  const checkInMutation = useMutation({
    mutationFn: async (data: { email: string; name: string; organization?: string; sessionId: string }) => {
      const res = await apiRequest("POST", "/api/checkin", data);
      return res.json();
    },
    onSuccess: (data) => {
      saveAttendeeInfo(email.trim(), name.trim(), organization.trim());
      setIsCheckedIn(true);
      setSessionInfo(data.session);
      toast({
        title: "Check-in successful!",
        description: `Welcome to ${data.session.title}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Check-in failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !name || !sessionId) return;
    
    checkInMutation.mutate({
      email: email.trim(),
      name: name.trim(),
      organization: organization.trim() || undefined,
      sessionId,
    });
  };

  if (!session) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center">
            <AlertCircle className="w-12 h-12 mx-auto mb-4 text-destructive" />
            <h2 className="text-xl font-semibold mb-2">Session Not Found</h2>
            <p className="text-muted-foreground mb-4">This QR code may be invalid or the session has been removed.</p>
            <Button onClick={() => setLocation("/schedule")} data-testid="button-back-schedule">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Schedule
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isCheckedIn) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10 text-green-600 dark:text-green-400" />
            </div>
            <h2 className="text-2xl font-bold mb-2">You're Checked In!</h2>
            <p className="text-lg font-medium text-primary mb-1">{sessionInfo?.title}</p>
            <p className="text-muted-foreground mb-6">
              {sessionInfo && formatTimeRange(sessionInfo.startTime, sessionInfo.endTime)}
            </p>
            <div className="space-y-2">
              <Button onClick={() => setLocation("/schedule")} className="w-full" data-testid="button-view-schedule">
                View Full Schedule
              </Button>
              <Button variant="outline" onClick={() => setLocation("/")} className="w-full" data-testid="button-back-home">
                Back to Home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const isFull = capacity && capacity.currentCount >= capacity.maxCapacity;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="bg-card border-b p-4">
        <div className="max-w-md mx-auto flex items-center gap-3">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setLocation("/schedule")}
            data-testid="button-back"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <img src={e3Logo} alt="E3 Logo" className="h-10 w-auto" />
          <div>
            <h1 className="font-bold text-lg">Session Check-In</h1>
            <p className="text-sm text-muted-foreground">NHG Health E3 Conference</p>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">{session.title}</CardTitle>
            <CardDescription className="space-y-2 mt-2">
              <span className="flex items-center gap-2">
                <Clock className="w-4 h-4" />
                {formatTimeRange(session.startTime, session.endTime)}
              </span>
              {venue && (
                <span className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {venue.name} ({venue.level})
                </span>
              )}
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                {capacity ? `${capacity.currentCount} / ${capacity.maxCapacity} attendees` : "Loading..."}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isFull ? (
              <div className="text-center py-6">
                <AlertCircle className="w-12 h-12 mx-auto mb-4 text-destructive" />
                <h3 className="text-lg font-semibold mb-2">Session is Full</h3>
                <p className="text-muted-foreground mb-4">This session has reached maximum capacity.</p>
                <Button onClick={() => setLocation("/schedule")} data-testid="button-browse-sessions">
                  Browse Other Sessions
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name *</Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    data-testid="input-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address *</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    data-testid="input-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="organization">Organization (Optional)</Label>
                  <Input
                    id="organization"
                    type="text"
                    placeholder="Enter your organization"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    data-testid="input-organization"
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full" 
                  disabled={checkInMutation.isPending || !email || !name}
                  data-testid="button-check-in"
                >
                  {checkInMutation.isPending ? "Checking in..." : "Check In to Session"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
