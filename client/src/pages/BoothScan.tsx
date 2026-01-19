import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Stamp, CheckCircle, AlertCircle, Gift, ArrowRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { Booth } from "@shared/schema";
import e3Logo from "@assets/e3_logo.png";

export default function BoothScan() {
  const { qrCode } = useParams<{ qrCode: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [collected, setCollected] = useState(false);
  const [totalStamps, setTotalStamps] = useState(0);
  const [canRedeem, setCanRedeem] = useState(false);

  console.log("BoothScan qrCode:", qrCode);
  
  const { data: booth, isLoading, error, status } = useQuery<Booth>({
    queryKey: ['/api/booths/qr', qrCode],
    enabled: !!qrCode,
  });
  
  console.log("BoothScan query state:", { booth, isLoading, error, status });

  const collectStampMutation = useMutation({
    mutationFn: async (data: { visitorEmail: string; visitorName: string; boothId: number }) => {
      const res = await apiRequest('POST', '/api/stamps', data);
      return res.json();
    },
    onSuccess: (data) => {
      if (data.alreadyCollected) {
        toast({
          title: "Already Collected",
          description: "You've already collected a stamp from this booth.",
          variant: "destructive",
        });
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
      if (error.message?.includes("already collected")) {
        setCollected(true);
        toast({
          title: "Already Collected",
          description: "You've already collected a stamp from this booth.",
        });
      } else {
        toast({
          title: "Error",
          description: error.message || "Could not collect stamp. Please try again.",
          variant: "destructive",
        });
      }
    },
  });

  const handleCollectStamp = () => {
    if (!email || !name) {
      toast({
        title: "Missing Information",
        description: "Please enter your email and name.",
        variant: "destructive",
      });
      return;
    }
    if (!booth) return;
    
    collectStampMutation.mutate({
      visitorEmail: email,
      visitorName: name,
      boothId: booth.id,
    });
  };

  if (isLoading) {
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
                    <p className="font-medium text-green-700 dark:text-green-400">Stamp Collected!</p>
                    <p className="text-sm text-muted-foreground">You now have {totalStamps} stamp(s)</p>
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
                  <Label htmlFor="scan-email">Your Email</Label>
                  <Input
                    id="scan-email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    data-testid="input-scan-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="scan-name">Your Name</Label>
                  <Input
                    id="scan-name"
                    type="text"
                    placeholder="Enter your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    data-testid="input-scan-name"
                  />
                </div>
                <Button 
                  onClick={handleCollectStamp}
                  disabled={collectStampMutation.isPending}
                  className="w-full"
                  size="lg"
                  data-testid="button-collect-stamp"
                >
                  {collectStampMutation.isPending ? (
                    "Collecting..."
                  ) : (
                    <>
                      <Stamp className="w-5 h-5 mr-2" />
                      Collect Stamp
                    </>
                  )}
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        <div className="text-center">
          <Button 
            variant="ghost" 
            onClick={() => navigate("/stamps")}
            className="text-muted-foreground"
            data-testid="link-view-all-stamps"
          >
            View all my stamps
          </Button>
        </div>
      </div>
    </div>
  );
}
