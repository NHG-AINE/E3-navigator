import { useState, useEffect } from "react";
import { useRoute, useLocation } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, Gift, Stamp, AlertCircle, ArrowLeft, Star, Trophy, Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import e3Logo from "@assets/e3_logo.png";

const STORAGE_KEY = "e3_redemption_info";
const EXPIRY_HOURS = 72;
const TOTAL_BOOTHS = 20;
const REQUIRED_STAMPS = 5;

interface StoredRedemptionInfo {
  email: string;
  name: string;
  expiresAt: number;
}

function getStoredInfo(): StoredRedemptionInfo | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const data: StoredRedemptionInfo = JSON.parse(stored);
    if (Date.now() > data.expiresAt) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function saveInfo(email: string, name: string) {
  const data: StoredRedemptionInfo = {
    email,
    name,
    expiresAt: Date.now() + EXPIRY_HOURS * 60 * 60 * 1000,
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export default function Redemption() {
  const [, params] = useRoute("/redemption/:boothId");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const boothId = params?.boothId ? parseInt(params.boothId, 10) : null;
  
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [showRedeemForm, setShowRedeemForm] = useState(false);

  useEffect(() => {
    const stored = getStoredInfo();
    if (stored) {
      setEmail(stored.email);
      setName(stored.name);
    }
  }, []);

  const { data: stampData, isLoading: isLoadingStamps, refetch: refetchStamps } = useQuery({
    queryKey: ["/api/stamps", email],
    queryFn: async () => {
      if (!email) return null;
      const res = await fetch(`/api/stamps/${encodeURIComponent(email.toLowerCase())}`);
      return res.json();
    },
    enabled: !!email && email.includes("@"),
    refetchInterval: 5000,
  });

  const collectStampMutation = useMutation({
    mutationFn: async (data: { visitorEmail: string; visitorName: string; boothId: number }) => {
      const res = await apiRequest("POST", "/api/stamps", data);
      return res.json();
    },
    onSuccess: (data) => {
      saveInfo(email.trim(), name.trim());
      toast({
        title: "Stamp Collected!",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/stamps", email.toLowerCase()] });
      refetchStamps();
    },
    onError: (error: Error) => {
      toast({
        title: "Stamp collection failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const redeemMutation = useMutation({
    mutationFn: async (data: { workEmail: string; visitorName: string }) => {
      const res = await apiRequest("POST", "/api/redeem", data);
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Prize Redeemed!",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/stamps", email.toLowerCase()] });
      refetchStamps();
      setShowRedeemForm(false);
    },
    onError: (error: Error) => {
      toast({
        title: "Redemption failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCollectStamp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !name || !boothId) return;
    
    collectStampMutation.mutate({
      visitorEmail: email.trim().toLowerCase(),
      visitorName: name.trim(),
      boothId,
    });
  };

  const handleRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !name) return;
    
    redeemMutation.mutate({
      workEmail: email.trim().toLowerCase(),
      visitorName: name.trim(),
    });
  };

  const collectedBooths = stampData?.stamps?.map((s: any) => s.boothId) || [];
  const totalStamps = stampData?.totalStamps || 0;
  const canRedeem = stampData?.canRedeem || false;
  const hasRedeemed = stampData?.hasRedeemed || false;

  if (boothId && (boothId < 1 || boothId > TOTAL_BOOTHS)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center">
            <AlertCircle className="w-12 h-12 mx-auto mb-4 text-destructive" />
            <h2 className="text-xl font-semibold mb-2">Invalid Booth</h2>
            <p className="text-muted-foreground mb-4">Booth #{boothId} does not exist.</p>
            <Button onClick={() => setLocation("/redemption")} data-testid="button-view-stamps">
              View My Stamps
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary/5 to-background">
      <div className="max-w-lg mx-auto p-4 pt-6">
        <div className="flex items-center justify-between mb-6">
          <Button variant="ghost" size="sm" onClick={() => setLocation("/")} data-testid="button-back-home">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Home
          </Button>
          <img src={e3Logo} alt="E3 Logo" className="h-10" />
        </div>

        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-foreground mb-2">
            {boothId ? `Booth #${boothId}` : "Stamp Collection"}
          </h1>
          <p className="text-muted-foreground">
            {boothId 
              ? "Scan to collect your stamp!" 
              : "Collect stamps from 20 booths. Get 5 to redeem a prize!"}
          </p>
        </div>

        {hasRedeemed && (
          <Card className="mb-6 border-green-500 bg-green-50 dark:bg-green-950/20">
            <CardContent className="p-6 text-center">
              <Trophy className="w-16 h-16 mx-auto mb-4 text-green-600" />
              <h2 className="text-xl font-bold text-green-700 dark:text-green-400 mb-2">
                Prize Already Redeemed!
              </h2>
              <p className="text-green-600 dark:text-green-500">
                You have already claimed your prize with this email address.
              </p>
              {stampData?.redemption && (
                <p className="text-sm text-muted-foreground mt-2">
                  Redeemed on: {new Date(stampData.redemption.redeemedAt).toLocaleDateString()}
                </p>
              )}
            </CardContent>
          </Card>
        )}

        {!hasRedeemed && (
          <>
            <Card className="mb-6">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Star className="w-5 h-5 text-primary" />
                  Your Progress
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-3xl font-bold text-primary">{totalStamps}/{REQUIRED_STAMPS}</span>
                  <Badge variant={canRedeem ? "default" : "secondary"} className="text-sm">
                    {canRedeem ? "Ready to Redeem!" : `Need ${Math.max(0, REQUIRED_STAMPS - totalStamps)} more`}
                  </Badge>
                </div>
                
                <div className="grid grid-cols-5 gap-2 mb-4">
                  {Array.from({ length: REQUIRED_STAMPS }).map((_, i) => (
                    <div 
                      key={i}
                      className={`aspect-square rounded-lg flex items-center justify-center border-2 ${
                        i < totalStamps 
                          ? "bg-primary/10 border-primary" 
                          : "bg-muted border-muted-foreground/20"
                      }`}
                    >
                      {i < totalStamps ? (
                        <Stamp className="w-6 h-6 text-primary" />
                      ) : (
                        <span className="text-muted-foreground text-sm">{i + 1}</span>
                      )}
                    </div>
                  ))}
                </div>

                {canRedeem && !showRedeemForm && (
                  <Button 
                    className="w-full" 
                    size="lg"
                    onClick={() => setShowRedeemForm(true)}
                    data-testid="button-show-redeem"
                  >
                    <Gift className="w-5 h-5 mr-2" />
                    Redeem Your Prize
                  </Button>
                )}
              </CardContent>
            </Card>

            {showRedeemForm && (
              <Card className="mb-6 border-primary">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Gift className="w-5 h-5 text-primary" />
                    Redeem Prize
                  </CardTitle>
                  <CardDescription>
                    Enter your work email to claim your prize. Each email can only redeem once.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleRedeem} className="space-y-4">
                    <div>
                      <Label htmlFor="redeem-email">Work Email</Label>
                      <Input
                        id="redeem-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="your.email@work.com"
                        required
                        data-testid="input-redeem-email"
                      />
                    </div>
                    <div>
                      <Label htmlFor="redeem-name">Your Name</Label>
                      <Input
                        id="redeem-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your full name"
                        required
                        data-testid="input-redeem-name"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        type="button" 
                        variant="outline" 
                        className="flex-1"
                        onClick={() => setShowRedeemForm(false)}
                        data-testid="button-cancel-redeem"
                      >
                        Cancel
                      </Button>
                      <Button 
                        type="submit" 
                        className="flex-1"
                        disabled={redeemMutation.isPending}
                        data-testid="button-confirm-redeem"
                      >
                        {redeemMutation.isPending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4 mr-2" />
                            Claim Prize
                          </>
                        )}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}
          </>
        )}

        {boothId && !hasRedeemed && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Stamp className="w-5 h-5 text-primary" />
                Collect Stamp from Booth #{boothId}
              </CardTitle>
              <CardDescription>
                Enter your details to collect your stamp from this booth.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {collectedBooths.includes(boothId) ? (
                <div className="text-center py-4">
                  <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-green-600" />
                  <p className="text-green-600 font-medium">
                    You've already collected this stamp!
                  </p>
                </div>
              ) : (
                <form onSubmit={handleCollectStamp} className="space-y-4">
                  <div>
                    <Label htmlFor="email">Work Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your.email@work.com"
                      required
                      data-testid="input-email"
                    />
                  </div>
                  <div>
                    <Label htmlFor="name">Your Name</Label>
                    <Input
                      id="name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your full name"
                      required
                      data-testid="input-name"
                    />
                  </div>
                  <Button 
                    type="submit" 
                    className="w-full" 
                    size="lg"
                    disabled={collectStampMutation.isPending}
                    data-testid="button-collect-stamp"
                  >
                    {collectStampMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Stamp className="w-5 h-5 mr-2" />
                        Collect Stamp
                      </>
                    )}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        )}

        {!boothId && (
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Check Your Stamps</CardTitle>
              <CardDescription>
                Enter your work email to view your collected stamps.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="check-email">Work Email</Label>
                  <Input
                    id="check-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your.email@work.com"
                    data-testid="input-check-email"
                  />
                </div>
                {email && email.includes("@") && (
                  <div className="pt-2">
                    {isLoadingStamps ? (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="w-6 h-6 animate-spin text-primary" />
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm text-muted-foreground mb-3">
                          Booths visited ({collectedBooths.length}/{TOTAL_BOOTHS}):
                        </p>
                        <div className="grid grid-cols-5 gap-2">
                          {Array.from({ length: TOTAL_BOOTHS }).map((_, i) => {
                            const boothNum = i + 1;
                            const isCollected = collectedBooths.includes(boothNum);
                            return (
                              <div 
                                key={boothNum}
                                className={`aspect-square rounded-lg flex items-center justify-center text-sm font-medium border ${
                                  isCollected 
                                    ? "bg-primary text-primary-foreground border-primary" 
                                    : "bg-muted text-muted-foreground border-muted-foreground/20"
                                }`}
                                data-testid={`booth-${boothNum}-${isCollected ? 'collected' : 'empty'}`}
                              >
                                {boothNum}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
