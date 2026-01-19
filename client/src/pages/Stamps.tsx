import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Stamp, Gift, CheckCircle, Search, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Booth, BoothStamp, Redemption } from "@shared/schema";
import e3Logo from "@assets/e3_logo.png";

const STAMPS_REQUIRED = 5;
const STORAGE_KEY = "e3_stamp_visitor";

export default function Stamps() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [hasChecked, setHasChecked] = useState(false);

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

  // Save visitor info to localStorage when checking stamps
  const saveVisitorInfo = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ email, name }));
  };
  const [showRedeemDialog, setShowRedeemDialog] = useState(false);
  const [workEmail, setWorkEmail] = useState("");

  const { data: booths } = useQuery<Booth[]>({
    queryKey: ['/api/booths'],
  });

  const { data: stampData, refetch: refetchStamps, isLoading: isLoadingStamps } = useQuery<{
    stamps: (BoothStamp & { boothName: string })[];
    totalStamps: number;
    canRedeem: boolean;
    hasRedeemed: boolean;
    redemption?: Redemption;
  }>({
    queryKey: ['/api/stamps', email],
    enabled: false,
  });

  const redeemMutation = useMutation({
    mutationFn: async (data: { visitorEmail: string; visitorName: string; workEmail: string }) => {
      const res = await apiRequest('POST', '/api/redeem', data);
      return res.json();
    },
    onSuccess: () => {
      setShowRedeemDialog(false);
      toast({
        title: "Prize Redeemed!",
        description: "Congratulations! Show this confirmation to the registration desk.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/stamps', email] });
      refetchStamps();
    },
    onError: (error: any) => {
      toast({
        title: "Redemption Failed",
        description: error.message || "Could not complete redemption. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleCheckStamps = () => {
    if (!email || !name) {
      toast({
        title: "Missing Information",
        description: "Please enter your email and name.",
        variant: "destructive",
      });
      return;
    }
    saveVisitorInfo();
    setHasChecked(true);
    refetchStamps();
  };

  const handleRedeem = () => {
    if (!workEmail) {
      toast({
        title: "Missing Work Email",
        description: "Please enter your work email address.",
        variant: "destructive",
      });
      return;
    }
    redeemMutation.mutate({
      visitorEmail: email,
      visitorName: name,
      workEmail,
    });
  };

  const collectedBoothIds = new Set(stampData?.stamps?.map(s => s.boothId) || []);
  const progress = stampData?.totalStamps || 0;
  const totalBooths = booths?.length || 20;
  const canRedeem = stampData?.canRedeem || false;
  const hasRedeemed = stampData?.hasRedeemed || false;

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
            <CardTitle className="flex items-center gap-2">
              <Search className="w-5 h-5" />
              Check My Stamps
            </CardTitle>
            <CardDescription>Enter your details to view your collected stamps</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="visitor-email">Your Email</Label>
                <Input
                  id="visitor-email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="input-visitor-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="visitor-name">Your Name</Label>
                <Input
                  id="visitor-name"
                  type="text"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  data-testid="input-visitor-name"
                />
              </div>
            </div>
            <Button 
              onClick={handleCheckStamps} 
              disabled={isLoadingStamps}
              className="w-full"
              data-testid="button-check-stamps"
            >
              {isLoadingStamps ? "Checking..." : "Check My Stamps"}
            </Button>
          </CardContent>
        </Card>

        {hasChecked && stampData && (
          <>
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Stamp className="w-5 h-5" />
                    Your Progress
                  </CardTitle>
                  <Badge variant={progress >= STAMPS_REQUIRED ? "default" : "secondary"}>
                    {progress} / {STAMPS_REQUIRED} stamps
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2 justify-center py-2">
                    {Array.from({ length: STAMPS_REQUIRED }).map((_, i) => (
                      <div
                        key={i}
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                          i < progress
                            ? 'bg-amber-500 text-white shadow-lg scale-110'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        <Stamp className="w-5 h-5" />
                      </div>
                    ))}
                  </div>
                  
                  <div className="h-3 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-amber-500 transition-all duration-500"
                      style={{ width: `${Math.min((progress / STAMPS_REQUIRED) * 100, 100)}%` }}
                    />
                  </div>

                  {hasRedeemed ? (
                    <div className="flex items-center gap-3 p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                      <CheckCircle className="w-8 h-8 text-green-500 flex-shrink-0" />
                      <div>
                        <p className="font-medium text-green-700 dark:text-green-400">Prize Already Redeemed!</p>
                        <p className="text-sm text-muted-foreground">
                          Redeemed on {new Date(stampData.redemption?.redeemedAt || '').toLocaleDateString()}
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
                            You've collected {STAMPS_REQUIRED} stamps from unique booths
                          </p>
                        </div>
                      </div>
                      <Button 
                        onClick={() => setShowRedeemDialog(true)}
                        className="bg-amber-500 hover:bg-amber-600 w-full sm:w-auto"
                        data-testid="button-redeem-prize"
                      >
                        <Sparkles className="w-4 h-4 mr-2" />
                        Redeem Your Prize
                      </Button>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center">
                      Collect {STAMPS_REQUIRED - progress} more stamp(s) from unique booths to redeem a prize!
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>All Booths</CardTitle>
                <CardDescription>Visit booths and scan their QR codes to collect stamps</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {booths?.map((booth) => {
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
          </>
        )}

        <Dialog open={showRedeemDialog} onOpenChange={setShowRedeemDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Gift className="w-5 h-5 text-amber-500" />
                Redeem Your Prize
              </DialogTitle>
              <DialogDescription>
                Please enter your work email to complete the redemption. 
                Each work email can only redeem one prize.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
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
                <p className="text-xs text-muted-foreground">
                  This email will be used to verify your redemption and prevent duplicates.
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowRedeemDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleRedeem} 
                disabled={redeemMutation.isPending || !workEmail}
                className="bg-amber-500 hover:bg-amber-600"
                data-testid="button-confirm-redeem"
              >
                {redeemMutation.isPending ? "Processing..." : "Confirm Redemption"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
