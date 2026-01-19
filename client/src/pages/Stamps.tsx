import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Stamp, Gift, CheckCircle, AlertCircle, QrCode } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Booth } from "@shared/schema";

type StampData = {
  id: string;
  boothId: number;
  boothName: string | null;
  collectedAt: string | null;
};

type StampsResponse = {
  stamps: StampData[];
  totalStamps: number;
  canRedeem: boolean;
  alreadyRedeemed: boolean;
};

export default function Stamps() {
  const { toast } = useToast();
  const [visitorEmail, setVisitorEmail] = useState("");
  const [visitorName, setVisitorName] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [showRedeemDialog, setShowRedeemDialog] = useState(false);
  const [hasChecked, setHasChecked] = useState(false);

  const { data: boothsData } = useQuery<Booth[]>({
    queryKey: ['/api/booths'],
  });

  const { data: stampsData, refetch: refetchStamps } = useQuery<StampsResponse>({
    queryKey: ['/api/stamps', visitorEmail],
    enabled: hasChecked && !!visitorEmail,
  });

  const redeemMutation = useMutation({
    mutationFn: async (data: { visitorEmail: string; visitorName: string; workEmail: string }) => {
      const res = await apiRequest('POST', '/api/redeem', data);
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Prize Redeemed!",
        description: data.message || "Congratulations! Show this confirmation to collect your prize.",
      });
      setShowRedeemDialog(false);
      refetchStamps();
    },
    onError: (error: any) => {
      toast({
        title: "Redemption Failed",
        description: error.message || "Could not redeem your prize. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleCheckStamps = () => {
    if (!visitorEmail) {
      toast({
        title: "Email Required",
        description: "Please enter your email to check your stamps.",
        variant: "destructive",
      });
      return;
    }
    setHasChecked(true);
    refetchStamps();
  };

  const handleRedeem = () => {
    if (!workEmail) {
      toast({
        title: "Work Email Required",
        description: "Please enter your work email to redeem.",
        variant: "destructive",
      });
      return;
    }
    redeemMutation.mutate({ visitorEmail, visitorName, workEmail });
  };

  const totalBooths = boothsData?.length || 20;
  const collectedBooths = stampsData?.stamps?.map(s => s.boothId) || [];
  const stampsNeeded = 5;
  const currentStamps = stampsData?.totalStamps || 0;
  const canRedeem = stampsData?.canRedeem || false;
  const alreadyRedeemed = stampsData?.alreadyRedeemed || false;

  return (
    <div className="flex flex-col h-full">
      <div className="p-4 space-y-4 border-b border-border bg-background">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Booth Stamps</h1>
            <p className="text-sm text-muted-foreground">
              Collect stamps from {stampsNeeded} unique booths to redeem a prize
            </p>
          </div>
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Stamp className="w-6 h-6 text-primary" />
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <QrCode className="w-5 h-5" />
                Check Your Stamps
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="visitor-email">Your Email</Label>
                <Input
                  id="visitor-email"
                  type="email"
                  placeholder="Enter your email"
                  value={visitorEmail}
                  onChange={(e) => setVisitorEmail(e.target.value)}
                  data-testid="input-visitor-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="visitor-name">Your Name</Label>
                <Input
                  id="visitor-name"
                  type="text"
                  placeholder="Enter your name"
                  value={visitorName}
                  onChange={(e) => setVisitorName(e.target.value)}
                  data-testid="input-visitor-name"
                />
              </div>
              <Button 
                onClick={handleCheckStamps} 
                className="w-full"
                data-testid="button-check-stamps"
              >
                Check My Stamps
              </Button>
            </CardContent>
          </Card>

          {hasChecked && stampsData && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Stamp className="w-5 h-5" />
                      Your Progress
                    </span>
                    <Badge variant={currentStamps >= stampsNeeded ? "default" : "secondary"}>
                      {currentStamps} / {stampsNeeded} stamps
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="mb-4">
                    <div className="w-full bg-muted rounded-full h-3">
                      <div 
                        className="bg-primary rounded-full h-3 transition-all"
                        style={{ width: `${Math.min((currentStamps / stampsNeeded) * 100, 100)}%` }}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground mt-2">
                      {currentStamps >= stampsNeeded 
                        ? "You have enough stamps to redeem a prize!" 
                        : `Collect ${stampsNeeded - currentStamps} more stamp(s) to redeem`}
                    </p>
                  </div>

                  {alreadyRedeemed ? (
                    <div className="flex items-center gap-2 p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                      <CheckCircle className="w-6 h-6 text-green-500" />
                      <div>
                        <p className="font-medium text-green-700 dark:text-green-400">Prize Already Redeemed</p>
                        <p className="text-sm text-muted-foreground">You have already redeemed your prize. Thank you for participating!</p>
                      </div>
                    </div>
                  ) : canRedeem ? (
                    <Button 
                      onClick={() => setShowRedeemDialog(true)}
                      className="w-full"
                      size="lg"
                      data-testid="button-redeem-prize"
                    >
                      <Gift className="w-5 h-5 mr-2" />
                      Redeem Your Prize
                    </Button>
                  ) : null}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Booth Collection</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-2">
                    {boothsData?.map((booth) => {
                      const collected = collectedBooths.includes(booth.id);
                      return (
                        <div 
                          key={booth.id}
                          className={`p-3 rounded-lg border ${
                            collected 
                              ? 'bg-primary/10 border-primary/30' 
                              : 'bg-muted/50 border-border'
                          }`}
                          data-testid={`booth-stamp-${booth.id}`}
                        >
                          <div className="flex items-center gap-2">
                            {collected ? (
                              <CheckCircle className="w-4 h-4 text-primary flex-shrink-0" />
                            ) : (
                              <div className="w-4 h-4 rounded-full border-2 border-muted-foreground/30 flex-shrink-0" />
                            )}
                            <span className={`text-sm truncate ${collected ? 'font-medium' : 'text-muted-foreground'}`}>
                              {booth.name}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {!hasChecked && (
            <div className="text-center py-8">
              <Stamp className="w-16 h-16 mx-auto text-muted-foreground/30 mb-4" />
              <p className="text-muted-foreground">Enter your email to check your stamp collection</p>
              <p className="text-sm text-muted-foreground mt-2">
                Visit booths and scan their QR codes to collect stamps
              </p>
            </div>
          )}
        </div>
      </ScrollArea>

      <Dialog open={showRedeemDialog} onOpenChange={setShowRedeemDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="w-5 h-5" />
              Redeem Your Prize
            </DialogTitle>
            <DialogDescription>
              Enter your work email to complete the redemption. Each work email can only be used once.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="work-email">Work Email</Label>
              <Input
                id="work-email"
                type="email"
                placeholder="your.name@company.com"
                value={workEmail}
                onChange={(e) => setWorkEmail(e.target.value)}
                data-testid="input-work-email"
              />
            </div>
            <div className="flex items-start gap-2 p-3 bg-amber-500/10 rounded-lg border border-amber-500/20">
              <AlertCircle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-muted-foreground">
                Please ensure your work email is correct. You can only redeem once per email address.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRedeemDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleRedeem}
              disabled={redeemMutation.isPending}
              data-testid="button-confirm-redeem"
            >
              {redeemMutation.isPending ? "Redeeming..." : "Confirm Redemption"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
