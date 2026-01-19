import { useState, useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Stamp, CheckCircle, AlertCircle, Gift, ArrowRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Booth } from "@shared/schema";
import e3Logo from "@assets/e3_logo.png";

const STORAGE_KEY = "e3_stamp_visitor";
const LOCAL_STAMPS_KEY = "e3_local_stamps";
const REDEMPTION_KEY = "e3_redemption";
const LAST_RESET_KEY = "e3_last_reset";

interface LocalStamp {
  boothId: number;
  boothName: string;
  collectedAt: string;
}

export default function BoothScan() {
  const [, params] = useRoute("/booth/:qrCode");
  const qrCode = params?.qrCode;
  const [, navigate] = useLocation();
  const { toast } = useToast();
  
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [collected, setCollected] = useState(false);
  const [totalStamps, setTotalStamps] = useState(0);
  const [canRedeem, setCanRedeem] = useState(false);
  const [alreadyCollectedLocally, setAlreadyCollectedLocally] = useState(false);

  // Load saved visitor info from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const { email: savedEmail, name: savedName } = JSON.parse(saved);
        if (savedEmail) setEmail(savedEmail);
        if (savedName) setName(savedName);
      } catch (e) {
        // Invalid saved data, ignore
      }
    }
  }, []);

  const { data: booth, isLoading, isPending, isFetching, error } = useQuery<Booth>({
    queryKey: ['/api/booths/qr', qrCode],
    enabled: !!qrCode,
  });
  
  // Fetch stamps required setting
  const { data: settingsData } = useQuery<{ stampsRequired: number }>({
    queryKey: ['/api/settings/stamps-required'],
  });
  const stampsRequired = settingsData?.stampsRequired ?? 5;
  
  // Check for server reset and clear localStorage if needed
  const { data: resetData } = useQuery<{ resetAt: string | null }>({
    queryKey: ['/api/settings/stamps-reset'],
  });
  
  useEffect(() => {
    if (resetData?.resetAt) {
      const lastKnownReset = localStorage.getItem(LAST_RESET_KEY);
      if (lastKnownReset !== resetData.resetAt) {
        // Server has been reset since last visit - clear local data
        localStorage.removeItem(LOCAL_STAMPS_KEY);
        localStorage.removeItem(REDEMPTION_KEY);
        localStorage.setItem(LAST_RESET_KEY, resetData.resetAt);
        // Reset local state
        setCollected(false);
        setTotalStamps(0);
        setCanRedeem(false);
        setAlreadyCollectedLocally(false);
      }
    }
  }, [resetData]);
  
  const loading = isLoading || isPending || isFetching;

  // Check if stamp was already collected locally for this booth
  useEffect(() => {
    if (booth) {
      const localStamps = getLocalStamps();
      const alreadyHas = localStamps.some(s => s.boothId === booth.id);
      if (alreadyHas) {
        setAlreadyCollectedLocally(true);
        setCollected(true);
        setTotalStamps(localStamps.length);
        setCanRedeem(localStamps.length >= stampsRequired);
      }
    }
  }, [booth, stampsRequired]);

  const getLocalStamps = (): LocalStamp[] => {
    try {
      const saved = localStorage.getItem(LOCAL_STAMPS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  };

  const saveLocalStamp = (boothId: number, boothName: string) => {
    const stamps = getLocalStamps();
    if (!stamps.some(s => s.boothId === boothId)) {
      stamps.push({
        boothId,
        boothName,
        collectedAt: new Date().toISOString(),
      });
      localStorage.setItem(LOCAL_STAMPS_KEY, JSON.stringify(stamps));
    }
    return stamps.length;
  };

  const saveVisitorInfo = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ email, name }));
  };

  const collectStampMutation = useMutation({
    mutationFn: async (data: { visitorEmail: string; visitorName: string; boothId: number }) => {
      const res = await apiRequest('POST', '/api/stamps', data);
      return res.json();
    },
    onSuccess: (data) => {
      // Save visitor info
      saveVisitorInfo();
      
      // Save stamp locally
      if (booth) {
        saveLocalStamp(booth.id, booth.name);
      }
      
      if (data.alreadyCollected) {
        toast({
          title: "Already Collected",
          description: "You've already collected a stamp from this booth.",
        });
        setCollected(true);
        setTotalStamps(data.totalStamps);
        setCanRedeem(data.canRedeem);
      } else {
        setCollected(true);
        setTotalStamps(data.totalStamps);
        setCanRedeem(data.canRedeem);
        toast({
          title: "Stamp Collected!",
          description: `You now have ${data.totalStamps} stamp(s). ${data.canRedeem ? 'You can now redeem a prize!' : ''}`,
        });
      }
    },
    onError: (error: any) => {
      // Even if server fails, save locally
      if (booth) {
        const newCount = saveLocalStamp(booth.id, booth.name);
        setCollected(true);
        setTotalStamps(newCount);
        setCanRedeem(newCount >= stampsRequired);
        saveVisitorInfo();
        toast({
          title: "Stamp Saved Locally",
          description: "Your stamp has been saved. It will sync when you have a connection.",
        });
      }
    },
  });

  const handleCollectStamp = () => {
    if (!email || !name.trim()) {
      toast({
        title: "Missing Information",
        description: "Please enter your name and work email address.",
        variant: "destructive",
      });
      return;
    }
    if (!booth) return;
    
    collectStampMutation.mutate({
      visitorEmail: email,
      visitorName: name.trim(),
      boothId: booth.id,
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-orange-50 to-white dark:from-slate-900 dark:to-slate-800">
        <div className="text-center">
          <Stamp className="w-12 h-12 mx-auto text-primary animate-pulse mb-4" />
          <p className="text-muted-foreground">Loading booth...</p>
        </div>
      </div>
    );
  }

  if (error || !booth) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-orange-50 to-white dark:from-slate-900 dark:to-slate-800">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="w-12 h-12 mx-auto text-destructive mb-4" />
            <h2 className="text-xl font-bold mb-2">Booth Not Found</h2>
            <p className="text-muted-foreground mb-4">This QR code is invalid or the booth no longer exists.</p>
            <Button onClick={() => navigate("/stamps")} data-testid="button-go-to-stamps">
              View My Stamps
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 bg-gradient-to-b from-orange-50 to-white dark:from-slate-900 dark:to-slate-800">
      <div className="max-w-md mx-auto space-y-4">
        <div className="text-center py-4">
          <img src={e3Logo} alt="E3 Conference" className="h-16 mx-auto mb-2" />
          <h1 className="text-xl font-bold text-primary">NHG Health E3 Conference</h1>
        </div>

        <Card>
          <CardHeader className="text-center pb-2">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
              <Stamp className="w-8 h-8 text-primary" />
            </div>
            <CardTitle className="text-xl">{booth.name}</CardTitle>
            <CardDescription>Collect your booth stamp</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {collected ? (
              <div className="text-center space-y-4">
                <div className="flex items-center justify-center gap-2 p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                  <CheckCircle className="w-8 h-8 text-green-500" />
                  <div className="text-left">
                    <p className="font-medium text-green-700 dark:text-green-400">
                      {alreadyCollectedLocally ? "Already Collected!" : "Stamp Collected!"}
                    </p>
                    <p className="text-sm text-muted-foreground">You have {totalStamps} stamp(s)</p>
                  </div>
                </div>

                {canRedeem && (
                  <div className="flex items-center gap-2 p-4 bg-amber-500/10 rounded-lg border border-amber-500/20">
                    <Gift className="w-6 h-6 text-amber-500" />
                    <p className="text-sm font-medium text-amber-700 dark:text-amber-400">
                      You can now redeem a prize!
                    </p>
                  </div>
                )}

                <Button 
                  onClick={() => navigate("/stamps")} 
                  className="w-full"
                  data-testid="button-view-stamps"
                >
                  View My Stamps
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="scan-name">Your Name</Label>
                  <Input
                    id="scan-name"
                    type="text"
                    placeholder="John Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    data-testid="input-scan-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scan-email">Work Email Address</Label>
                  <Input
                    id="scan-email"
                    type="email"
                    placeholder="your.name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    data-testid="input-scan-email"
                  />
                </div>
                <Button
                  onClick={handleCollectStamp}
                  disabled={collectStampMutation.isPending || !email || !name.trim()}
                  className="w-full"
                  data-testid="button-collect-stamp"
                >
                  {collectStampMutation.isPending ? "Collecting..." : "Collect Stamp"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
