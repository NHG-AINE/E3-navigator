import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Stamp, Gift, CheckCircle, Sparkles, QrCode, Info } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Booth, Redemption } from "@shared/schema";
import e3Logo from "@assets/e3_logo.png";

const DEFAULT_STAMPS_REQUIRED = 5;
const STORAGE_KEY = "e3_stamp_visitor";
const LOCAL_STAMPS_KEY = "e3_local_stamps";
const REDEMPTION_KEY = "e3_redemption";
const LAST_RESET_KEY = "e3_last_reset";

interface LocalStamp {
  boothId: number;
  boothName: string;
  collectedAt: string;
}

interface LocalRedemption {
  workEmail: string;
  redeemedAt: string;
}

export default function Stamps() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [showRedeemDialog, setShowRedeemDialog] = useState(false);
  const [workEmail, setWorkEmail] = useState("");
  const [name, setName] = useState("");
  const [localStamps, setLocalStamps] = useState<LocalStamp[]>([]);
  const [localRedemption, setLocalRedemption] = useState<LocalRedemption | null>(null);

  // Load saved data from localStorage
  useEffect(() => {
    // Load visitor info (work email and name)
    const savedVisitor = localStorage.getItem(STORAGE_KEY);
    if (savedVisitor) {
      try {
        const { email: savedEmail, name: savedName } = JSON.parse(savedVisitor);
        if (savedEmail) setWorkEmail(savedEmail);
        if (savedName) setName(savedName);
      } catch (e) {}
    }
    
    // Load local stamps
    const savedStamps = localStorage.getItem(LOCAL_STAMPS_KEY);
    if (savedStamps) {
      try {
        setLocalStamps(JSON.parse(savedStamps));
      } catch (e) {}
    }
    
    // Load local redemption
    const savedRedemption = localStorage.getItem(REDEMPTION_KEY);
    if (savedRedemption) {
      try {
        setLocalRedemption(JSON.parse(savedRedemption));
      } catch (e) {}
    }
  }, []);

  const { data: booths } = useQuery<Booth[]>({
    queryKey: ['/api/booths'],
  });

  // Fetch stamps required setting
  const { data: settingsData } = useQuery<{ stampsRequired: number }>({
    queryKey: ['/api/settings/stamps-required'],
  });
  const stampsRequired = settingsData?.stampsRequired ?? DEFAULT_STAMPS_REQUIRED;
  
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
        setLocalStamps([]);
        setLocalRedemption(null);
      }
    }
  }, [resetData]);

  // Check server for redemption status if we have a work email
  const { data: serverData } = useQuery<{
    stamps: any[];
    totalStamps: number;
    canRedeem: boolean;
    hasRedeemed: boolean;
    redemption?: { redeemedAt: string; workEmail: string };
  }>({
    queryKey: ['/api/stamps', workEmail],
    enabled: !!workEmail,
  });

  // Sync server redemption status to local
  useEffect(() => {
    if (serverData?.hasRedeemed && serverData.redemption && !localRedemption) {
      const redemption: LocalRedemption = {
        workEmail: serverData.redemption.workEmail,
        redeemedAt: serverData.redemption.redeemedAt,
      };
      localStorage.setItem(REDEMPTION_KEY, JSON.stringify(redemption));
      setLocalRedemption(redemption);
    }
  }, [serverData, localRedemption]);

  const redeemMutation = useMutation({
    mutationFn: async (data: { workEmail: string; visitorName: string }) => {
      const res = await apiRequest('POST', '/api/redeem', data);
      return res.json();
    },
    onSuccess: (data) => {
      setShowRedeemDialog(false);
      
      // Save redemption locally
      const redemption: LocalRedemption = {
        workEmail,
        redeemedAt: new Date().toISOString(),
      };
      localStorage.setItem(REDEMPTION_KEY, JSON.stringify(redemption));
      setLocalRedemption(redemption);
      
      toast({
        title: "Prize Redeemed!",
        description: "Congratulations! Show this confirmation to the registration desk.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Redemption Failed",
        description: error.message || "Could not complete redemption. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleRedeem = () => {
    if (!workEmail) {
      toast({
        title: "Missing Work Email",
        description: "Please enter your work email address.",
        variant: "destructive",
      });
      return;
    }
    if (!name) {
      toast({
        title: "Missing Name",
        description: "Please enter your name.",
        variant: "destructive",
      });
      return;
    }
    
    // Save visitor info
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ email: workEmail }));
    
    redeemMutation.mutate({
      workEmail,
      visitorName: name,
    });
  };

  const collectedBoothIds = new Set(localStamps.map(s => s.boothId));
  const progress = localStamps.length;
  const totalBooths = booths?.length || 20;
  // Check both local and server for redemption status
  const hasRedeemed = !!localRedemption || serverData?.hasRedeemed === true;
  const canRedeem = progress >= stampsRequired && !hasRedeemed;

  return (
    <div className="flex-1 p-4 overflow-y-auto">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center py-4">
          <img src={e3Logo} alt="E3 Conference" className="h-16 mx-auto mb-2" />
          <h1 className="text-2xl font-bold text-primary">Booth Stamps</h1>
          <p className="text-muted-foreground">Collect stamps from booths and win prizes!</p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Stamp className="w-5 h-5" />
                Your Progress
              </CardTitle>
              <Badge variant={progress >= stampsRequired ? "default" : "secondary"}>
                {progress} / {totalBooths} booths visited
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {progress === 0 ? (
                <div className="text-center py-6">
                  <QrCode className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
                  <p className="text-muted-foreground mb-2">No stamps collected yet</p>
                  <p className="text-sm text-muted-foreground">
                    Scan booth QR codes to collect stamps and earn prizes!
                  </p>
                </div>
              ) : (
                <>
                  <div className="text-center mb-2">
                    <p className="text-sm text-muted-foreground">
                      {progress >= stampsRequired 
                        ? "You've collected enough stamps to redeem a prize!" 
                        : `Collect ${stampsRequired - progress} more to unlock prize redemption`}
                    </p>
                  </div>
                  
                  <div className="h-3 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-amber-500 transition-all duration-500"
                      style={{ width: `${(progress / totalBooths) * 100}%` }}
                    />
                  </div>
                  
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{progress} collected</span>
                    <span>{totalBooths} total booths</span>
                  </div>

                  {hasRedeemed ? (
                    <div className="flex items-center gap-3 p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                      <CheckCircle className="w-8 h-8 text-green-500 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-green-700 dark:text-green-400">Prize Already Redeemed!</p>
                        <p className="text-sm text-muted-foreground">
                          Redeemed on {new Date(localRedemption?.redeemedAt || serverData?.redemption?.redeemedAt || '').toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  ) : canRedeem ? (
                    <div className="flex flex-col sm:flex-row items-center gap-3 p-4 bg-amber-500/10 rounded-lg border border-amber-500/20">
                      <div className="flex items-center gap-3">
                        <Gift className="w-8 h-8 text-amber-500 flex-shrink-0" />
                        <div>
                          <p className="font-medium text-amber-700 dark:text-amber-400">You can redeem a prize!</p>
                          <p className="text-sm text-muted-foreground">
                            You've collected {stampsRequired}+ stamps from unique booths
                          </p>
                        </div>
                      </div>
                      <Button 
                        onClick={() => setShowRedeemDialog(true)}
                        className="bg-amber-500 w-full sm:w-auto"
                        data-testid="button-redeem-prize"
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        Redeem Your Prize
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </CardContent>
        </Card>

        {progress > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Collected Stamps</CardTitle>
              <CardDescription>Booths you've visited</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {localStamps.map((stamp, index) => (
                  <div 
                    key={`${stamp.boothId}-${index}`}
                    className="flex items-center gap-3 p-3 rounded-lg bg-green-500/10 border border-green-500/20"
                  >
                    <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center">
                      <CheckCircle className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="font-medium truncate block">{stamp.boothName}</span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(stamp.collectedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {booths && booths.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>All Booths</CardTitle>
              <CardDescription>Visit booths and scan their QR codes to collect stamps</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {booths.map((booth) => {
                  const isCollected = collectedBoothIds.has(booth.id);
                  return (
                    <div 
                      key={booth.id}
                      className={`flex items-center gap-3 p-3 rounded-lg border ${
                        isCollected 
                          ? 'bg-green-500/10 border-green-500/20' 
                          : 'bg-muted/50 border-border'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        isCollected ? 'bg-green-500' : 'bg-muted'
                      }`}>
                        {isCollected ? (
                          <CheckCircle className="w-5 h-5 text-white" />
                        ) : (
                          <Stamp className="w-4 h-4 text-muted-foreground" />
                        )}
                      </div>
                      <span className={isCollected ? 'font-medium' : 'text-muted-foreground'}>
                        {booth.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        <Dialog open={showRedeemDialog} onOpenChange={setShowRedeemDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-amber-500" />
                Redeem Your Prize
              </DialogTitle>
              <DialogDescription>
                Each work email can only redeem one prize.
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-start gap-3 p-3 bg-blue-500/10 rounded-lg border border-blue-500/20">
              <Info className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-medium text-blue-700 dark:text-blue-400">Before submitting:</p>
                <p className="text-muted-foreground">
                  Please go to the <span className="font-medium">Redemption Booth</span> and show this screen to an admin before completing your redemption.
                </p>
              </div>
            </div>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label htmlFor="work-email">Work Email Address</Label>
                <Input
                  id="work-email"
                  type="email"
                  placeholder="your.name@company.com"
                  value={workEmail}
                  onChange={(e) => setWorkEmail(e.target.value)}
                  data-testid="input-work-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="redeem-name">Your Name</Label>
                <Input
                  id="redeem-name"
                  type="text"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  data-testid="input-redeem-name"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowRedeemDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleRedeem} 
                disabled={redeemMutation.isPending || !workEmail || !name}
                className="bg-amber-500"
                data-testid="button-confirm-redeem"
              >
                {redeemMutation.isPending ? "Processing..." : "Confirm Redemption"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
