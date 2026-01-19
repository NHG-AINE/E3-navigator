import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Users, Calendar, CheckCircle, BarChart3, LogOut, QrCode, Settings, RefreshCw, Clock, Loader2, Lock, ArrowLeft, Trash2, AlertTriangle, Download, Star, MessageSquare, MessageCircle, Copy, Home, Gift, Plus, Pencil } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { QRCodeSVG } from "qrcode.react";
import { sessions, tracks, venues } from "@shared/conferenceData";
import { formatTimeRange } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import e3Logo from "@assets/e3_logo.png";

const AUTH_KEY = "e3_admin_auth";
const AUTH_EXPIRY_HOURS = 24;

function ChatbotToggle() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: status, isLoading } = useQuery<{ enabled: boolean }>({
    queryKey: ["/api/chatbot/status"],
  });
  
  const toggleMutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      const res = await apiRequest("POST", "/api/admin/chatbot/toggle", { enabled });
      return res.json();
    },
    onSuccess: (_, enabled) => {
      toast({ title: enabled ? "Chatbot enabled" : "Chatbot disabled" });
      queryClient.invalidateQueries({ queryKey: ["/api/chatbot/status"] });
    },
    onError: () => {
      toast({ title: "Failed to toggle chatbot", variant: "destructive" });
    },
  });

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-primary" />
          AI Conference Chatbot
        </CardTitle>
        <CardDescription>
          Enable or disable the AI-powered conference assistant chatbot that helps attendees find information about sessions and speakers.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Status:</span>
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Badge variant={status?.enabled ? "default" : "secondary"}>
                {status?.enabled ? "Enabled" : "Disabled"}
              </Badge>
            )}
          </div>
          <Button
            variant={status?.enabled ? "outline" : "default"}
            onClick={() => toggleMutation.mutate(!status?.enabled)}
            disabled={toggleMutation.isPending || isLoading}
            data-testid="button-toggle-chatbot"
          >
            {toggleMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : null}
            {status?.enabled ? "Disable Chatbot" : "Enable Chatbot"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function StampsRequiredSetting() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [newValue, setNewValue] = useState<number>(5);
  
  const { data: settings, isLoading } = useQuery<{ stampsRequired: number }>({
    queryKey: ["/api/settings/stamps-required"],
  });

  const updateMutation = useMutation({
    mutationFn: async (stampsRequired: number) => {
      const res = await apiRequest("POST", "/api/admin/settings/stamps-required", { stampsRequired });
      return res.json();
    },
    onSuccess: (_, stampsRequired) => {
      toast({ title: `Stamps required updated to ${stampsRequired}` });
      queryClient.invalidateQueries({ queryKey: ["/api/settings/stamps-required"] });
      setEditing(false);
    },
    onError: () => {
      toast({ title: "Failed to update stamps required", variant: "destructive" });
    },
  });

  const handleEdit = () => {
    setNewValue(settings?.stampsRequired ?? 5);
    setEditing(true);
  };

  const handleSave = () => {
    if (newValue >= 1 && newValue <= 50) {
      updateMutation.mutate(newValue);
    }
  };

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Gift className="w-4 h-4 text-amber-500" />
          Booth Stamps Redemption
        </CardTitle>
        <CardDescription>
          Set how many stamps are required for attendees to redeem a prize.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">Stamps Required:</span>
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : editing ? (
              <Input
                type="number"
                min={1}
                max={50}
                value={newValue}
                onChange={(e) => setNewValue(parseInt(e.target.value) || 1)}
                className="w-20"
                data-testid="input-stamps-required"
              />
            ) : (
              <Badge variant="default" className="bg-amber-500">
                {settings?.stampsRequired ?? 5}
              </Badge>
            )}
          </div>
          <div className="flex gap-2">
            {editing ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={updateMutation.isPending}
                  data-testid="button-save-stamps-required"
                >
                  {updateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={handleEdit}
                data-testid="button-edit-stamps-required"
              >
                <Pencil className="w-4 h-4 mr-1" />
                Edit
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function isAdminAuthenticated(): boolean {
  try {
    const stored = localStorage.getItem(AUTH_KEY);
    if (!stored) return false;
    const { expiresAt } = JSON.parse(stored);
    if (Date.now() > expiresAt) {
      localStorage.removeItem(AUTH_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function setAdminAuthenticated() {
  localStorage.setItem(AUTH_KEY, JSON.stringify({
    expiresAt: Date.now() + AUTH_EXPIRY_HOURS * 60 * 60 * 1000,
  }));
}

function clearAdminAuth() {
  localStorage.removeItem(AUTH_KEY);
}

interface AdminStats {
  totalAttendees: number;
  totalCheckIns: number;
  totalSessions: number;
  averageOccupancy: number;
}

interface CapacityItem {
  sessionId: string;
  maxCapacity: number;
  currentCount: number;
  sessionTitle?: string;
  sessionDay?: number;
  startTime?: string;
}

interface AttendeeItem {
  id: string;
  email: string;
  name: string;
  organization?: string;
  createdAt?: string;
}

interface CheckInItem {
  checkIn: {
    id: string;
    checkedInAt: string;
    checkedOutAt?: string;
  };
  attendee: AttendeeItem;
}

interface Booth {
  id: number;
  name: string;
  description: string | null;
  qrCode: string;
}

interface Redemption {
  id: number;
  workEmail: string;
  visitorEmail: string | null;
  visitorName: string | null;
  stampCount: number;
  redeemedAt: string;
}

interface BoothStats {
  boothId: number;
  boothName: string;
  qrCode: string;
  uniqueVisitors: number;
  totalScans: number;
}

interface BoothStatsResponse {
  booths: BoothStats[];
  totalUniqueVisitors: number;
  totalRedemptions: number;
  totalStamps: number;
}

function BoothsAdminTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const boothQrRef = useRef<SVGSVGElement>(null);
  const [selectedBooth, setSelectedBooth] = useState<Booth | null>(null);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editingBooth, setEditingBooth] = useState<Booth | null>(null);
  const [boothName, setBoothName] = useState("");
  const [boothDescription, setBoothDescription] = useState("");
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  const { data: booths, isLoading: boothsLoading, refetch: refetchBooths } = useQuery<Booth[]>({
    queryKey: ['/api/booths'],
  });

  const { data: redemptions, isLoading: redemptionsLoading } = useQuery<Redemption[]>({
    queryKey: ['/api/admin/redemptions'],
  });

  const { data: boothStats, isLoading: statsLoading } = useQuery<BoothStatsResponse>({
    queryKey: ['/api/admin/booth-stats'],
  });

  const resetMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('DELETE', '/api/admin/reset/stamps');
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "All booth data has been reset" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/booth-stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/redemptions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/stamps'] });
      setResetDialogOpen(false);
    },
    onError: () => {
      toast({ title: "Failed to reset booth data", variant: "destructive" });
    },
  });

  const downloadBoothVisitors = (boothId: number, boothName: string) => {
    const link = document.createElement('a');
    link.href = `/api/admin/booth-visitors/${boothId}/export`;
    link.download = `booth_${boothName.replace(/[^a-zA-Z0-9]/g, '_')}_visitors.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: `Downloading visitors for ${boothName}` });
  };

  const downloadAllVisitors = () => {
    const link = document.createElement('a');
    link.href = '/api/admin/all-visitors/export';
    link.download = 'all_booth_visitors.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "Downloading all booth visitors" });
  };

  const createBoothMutation = useMutation({
    mutationFn: async (data: { name: string; description: string }) => {
      const res = await apiRequest('POST', '/api/admin/booths', data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Booth created successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/booths'] });
      setAddDialogOpen(false);
      setBoothName("");
      setBoothDescription("");
    },
    onError: () => {
      toast({ title: "Failed to create booth", variant: "destructive" });
    },
  });

  const updateBoothMutation = useMutation({
    mutationFn: async ({ id, name, description }: { id: number; name: string; description: string }) => {
      const res = await apiRequest('PUT', `/api/admin/booths/${id}`, { name, description });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Booth updated successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/booths'] });
      setEditDialogOpen(false);
      setEditingBooth(null);
      setBoothName("");
      setBoothDescription("");
    },
    onError: () => {
      toast({ title: "Failed to update booth", variant: "destructive" });
    },
  });

  const deleteBoothMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest('DELETE', `/api/admin/booths/${id}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Booth deleted successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/booths'] });
    },
    onError: () => {
      toast({ title: "Failed to delete booth", variant: "destructive" });
    },
  });

  const openEditDialog = (booth: Booth, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingBooth(booth);
    setBoothName(booth.name);
    setBoothDescription(booth.description || "");
    setEditDialogOpen(true);
  };

  const openAddDialog = () => {
    setBoothName("");
    setBoothDescription("");
    setAddDialogOpen(true);
  };

  const copyBoothQrToClipboard = async () => {
    if (!boothQrRef.current) return;
    
    try {
      const svgElement = boothQrRef.current;
      const svgData = new XMLSerializer().serializeToString(svgElement);
      
      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        toast({ title: "Failed to copy QR code", variant: "destructive" });
        return;
      }
      
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      const img = new Image();
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      
      img.onload = async () => {
        ctx.drawImage(img, 30, 30, 240, 240);
        URL.revokeObjectURL(url);
        
        canvas.toBlob(async (blob) => {
          if (!blob) {
            toast({ title: "Failed to copy QR code", variant: "destructive" });
            return;
          }
          
          try {
            await navigator.clipboard.write([
              new ClipboardItem({ 'image/png': blob })
            ]);
            toast({ title: "QR code copied to clipboard" });
          } catch {
            toast({ title: "Failed to copy - try downloading instead", variant: "destructive" });
          }
        }, 'image/png');
      };
      
      img.src = url;
    } catch (error) {
      toast({ title: "Failed to copy QR code", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Booth Stamps & Redemptions</h2>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={downloadAllVisitors} data-testid="button-export-all">
            <Download className="w-4 h-4 mr-2" />
            Export All
          </Button>
          <AlertDialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" data-testid="button-reset-booth-data">
                <Trash2 className="w-4 h-4 mr-2" />
                Reset All
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Reset All Booth Data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete ALL stamp records and redemptions. This action cannot be undone. Booth definitions will remain.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction 
                  onClick={() => resetMutation.mutate()}
                  className="bg-destructive text-destructive-foreground"
                  disabled={resetMutation.isPending}
                >
                  {resetMutation.isPending ? "Resetting..." : "Reset All Data"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button onClick={openAddDialog} data-testid="button-add-booth">
            <Plus className="w-4 h-4 mr-2" />
            Add Booth
          </Button>
        </div>
      </div>

      {/* Analytics Summary Cards */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-primary">{boothStats?.totalUniqueVisitors || 0}</p>
              <p className="text-sm text-muted-foreground">Unique Visitors</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-cyan-500">{boothStats?.totalStamps || 0}</p>
              <p className="text-sm text-muted-foreground">Total Stamps</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-amber-500">{boothStats?.totalRedemptions || 0}</p>
              <p className="text-sm text-muted-foreground">Redemptions</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-purple-500">{booths?.length || 0}</p>
              <p className="text-sm text-muted-foreground">Active Booths</p>
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Booth Analytics Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" />
            Booth Visitor Analytics
          </CardTitle>
          <CardDescription>
            Click Export to download visitor list for each booth
          </CardDescription>
        </CardHeader>
        <CardContent>
          {statsLoading ? (
            <div className="flex justify-center py-4">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : boothStats?.booths?.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No booth data yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2 font-medium">Booth Name</th>
                    <th className="text-center p-2 font-medium">Visitors</th>
                    <th className="text-center p-2 font-medium">Total Scans</th>
                    <th className="text-right p-2 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {boothStats?.booths?.map((stat) => (
                    <tr key={stat.boothId} className="border-b hover-elevate">
                      <td className="p-2">{stat.boothName}</td>
                      <td className="text-center p-2">
                        <Badge variant="secondary">{stat.uniqueVisitors}</Badge>
                      </td>
                      <td className="text-center p-2 text-muted-foreground">{stat.totalScans}</td>
                      <td className="text-right p-2">
                        <div className="flex items-center justify-end gap-1">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => downloadBoothVisitors(stat.boothId, stat.boothName)}
                            data-testid={`button-export-${stat.boothId}`}
                            disabled={stat.uniqueVisitors === 0}
                          >
                            <Download className="w-4 h-4 mr-1" />
                            Export
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => {
                              const booth = booths?.find(b => b.id === stat.boothId);
                              if (booth) {
                                setSelectedBooth(booth);
                                setQrDialogOpen(true);
                              }
                            }}
                            data-testid={`button-analytics-qr-${stat.boothId}`}
                          >
                            <QrCode className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <QrCode className="w-4 h-4 text-primary" />
              Manage Booths ({booths?.length || 0})
            </CardTitle>
            <CardDescription>
              Click icons to view QR, edit, or delete booths
            </CardDescription>
          </CardHeader>
          <CardContent>
            {boothsLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : booths?.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No booths yet. Add one to get started.</p>
            ) : (
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {booths?.map((booth) => (
                  <div
                    key={booth.id}
                    className="flex items-center justify-between p-3 rounded-lg border"
                    data-testid={`booth-item-${booth.id}`}
                  >
                    <div className="flex-1 min-w-0 mr-2">
                      <p className="font-medium truncate">{booth.name}</p>
                      {booth.description && (
                        <p className="text-sm text-muted-foreground line-clamp-1">{booth.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={() => {
                          setSelectedBooth(booth);
                          setQrDialogOpen(true);
                        }}
                        data-testid={`button-qr-${booth.id}`}
                      >
                        <QrCode className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon"
                        onClick={(e) => openEditDialog(booth, e)}
                        data-testid={`button-edit-${booth.id}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" data-testid={`button-delete-${booth.id}`}>
                            <Trash2 className="w-4 h-4 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Booth?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently delete "{booth.name}" and all associated stamp records. This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction 
                              onClick={() => deleteBoothMutation.mutate(booth.id)}
                              className="bg-destructive text-destructive-foreground"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Gift className="w-4 h-4 text-amber-500" />
              Redemptions ({redemptions?.length || 0})
            </CardTitle>
            <CardDescription>
              Prize redemption records
            </CardDescription>
          </CardHeader>
          <CardContent>
            {redemptionsLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : redemptions?.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No redemptions yet</p>
            ) : (
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {redemptions?.map((redemption) => (
                  <div
                    key={redemption.id}
                    className="p-3 rounded-lg border bg-green-500/5"
                    data-testid={`redemption-item-${redemption.id}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{redemption.visitorName || redemption.visitorEmail || 'Unknown'}</p>
                        <p className="text-sm text-muted-foreground truncate">{redemption.workEmail}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <Badge variant="secondary">{redemption.stampCount} stamps</Badge>
                        <p className="text-xs text-muted-foreground mt-1">
                          {new Date(redemption.redeemedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={qrDialogOpen} onOpenChange={setQrDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5" />
              Booth QR Code
            </DialogTitle>
            <DialogDescription>
              {selectedBooth?.name}
            </DialogDescription>
          </DialogHeader>
          {selectedBooth && (
            <div className="flex flex-col items-center gap-4">
              <div className="p-4 bg-white rounded-lg">
                <QRCodeSVG
                  ref={boothQrRef}
                  value={`${window.location.origin}/booth/${selectedBooth.qrCode}`}
                  size={240}
                  level="H"
                />
              </div>
              <p className="text-sm text-muted-foreground text-center">
                Attendees scan this to collect a stamp from this booth
              </p>
              <div className="flex gap-2">
                <Button onClick={copyBoothQrToClipboard} data-testid="button-copy-booth-qr">
                  <Copy className="w-4 h-4 mr-2" />
                  Copy QR Code
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5" />
              Add New Booth
            </DialogTitle>
            <DialogDescription>
              Create a new booth for stamp collection
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="new-booth-name">Booth Name</Label>
              <Input
                id="new-booth-name"
                value={boothName}
                onChange={(e) => setBoothName(e.target.value)}
                placeholder="Enter booth name"
                data-testid="input-new-booth-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-booth-description">Description (optional)</Label>
              <Input
                id="new-booth-description"
                value={boothDescription}
                onChange={(e) => setBoothDescription(e.target.value)}
                placeholder="Enter description"
                data-testid="input-new-booth-description"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => createBoothMutation.mutate({ name: boothName, description: boothDescription })}
              disabled={!boothName.trim() || createBoothMutation.isPending}
              data-testid="button-confirm-add-booth"
            >
              {createBoothMutation.isPending ? "Creating..." : "Add Booth"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="w-5 h-5" />
              Edit Booth
            </DialogTitle>
            <DialogDescription>
              Update booth name or description
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-booth-name">Booth Name</Label>
              <Input
                id="edit-booth-name"
                value={boothName}
                onChange={(e) => setBoothName(e.target.value)}
                placeholder="Enter booth name"
                data-testid="input-edit-booth-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-booth-description">Description (optional)</Label>
              <Input
                id="edit-booth-description"
                value={boothDescription}
                onChange={(e) => setBoothDescription(e.target.value)}
                placeholder="Enter description"
                data-testid="input-edit-booth-description"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => editingBooth && updateBoothMutation.mutate({ 
                id: editingBooth.id, 
                name: boothName, 
                description: boothDescription 
              })}
              disabled={!boothName.trim() || updateBoothMutation.isPending}
              data-testid="button-confirm-edit-booth"
            >
              {updateBoothMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function Admin() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAuthenticated, setIsAuthenticated] = useState(isAdminAuthenticated());
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [selectedFeedbackSession, setSelectedFeedbackSession] = useState<string | null>(null);
  const [selectedQaSession, setSelectedQaSession] = useState<string | null>(null);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [qrSessionId, setQrSessionId] = useState<string | null>(null);
  const [capacityEditing, setCapacityEditing] = useState<string | null>(null);
  const qrRef = useRef<SVGSVGElement>(null);

  const copyQrCodeToClipboard = async () => {
    if (!qrRef.current) return;
    
    try {
      const svgElement = qrRef.current;
      const svgData = new XMLSerializer().serializeToString(svgElement);
      
      // Create canvas with explicit size
      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        toast({ title: "Failed to copy QR code", variant: "destructive" });
        return;
      }
      
      // Fill white background
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      const img = new Image();
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      
      img.onload = async () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        
        try {
          const blob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob(resolve, 'image/png');
          });
          
          if (blob) {
            await navigator.clipboard.write([
              new ClipboardItem({ 'image/png': blob })
            ]);
            toast({ title: "QR code copied to clipboard" });
          } else {
            toast({ title: "Failed to generate image", variant: "destructive" });
          }
        } catch (err) {
          // Fallback: download as file
          const link = document.createElement('a');
          link.download = `qr-code-${qrSessionId}.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();
          toast({ title: "QR code downloaded (clipboard not supported)" });
        }
      };
      
      img.onerror = () => {
        URL.revokeObjectURL(url);
        toast({ title: "Failed to load QR code", variant: "destructive" });
      };
      
      img.src = url;
    } catch {
      toast({ title: "Failed to copy QR code", variant: "destructive" });
    }
  };

  const [newCapacity, setNewCapacity] = useState<number>(50);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setPasswordError(false);
    
    try {
      const res = await apiRequest("POST", "/api/admin/login", { password });
      if (res.ok) {
        setAdminAuthenticated();
        setIsAuthenticated(true);
      } else {
        setPasswordError(true);
      }
    } catch {
      setPasswordError(true);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    clearAdminAuth();
    setIsAuthenticated(false);
    setPassword("");
  };

  const { data: stats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ["/api/admin/stats"],
    enabled: isAuthenticated,
  });

  const { data: capacityData, isLoading: capacityLoading, refetch: refetchCapacity } = useQuery<CapacityItem[]>({
    queryKey: ["/api/admin/capacity"],
    enabled: isAuthenticated,
    refetchInterval: 10000,
  });

  const { data: attendeesData, isLoading: attendeesLoading } = useQuery<AttendeeItem[]>({
    queryKey: ["/api/admin/attendees"],
    enabled: isAuthenticated,
  });

  const { data: checkInsData, isLoading: checkInsLoading } = useQuery<CheckInItem[]>({
    queryKey: ["/api/admin/sessions", selectedSession, "checkins"],
    queryFn: async () => {
      if (!selectedSession) return [];
      const res = await fetch(`/api/admin/sessions/${selectedSession}/checkins`);
      return res.json();
    },
    enabled: !!selectedSession && isAuthenticated,
  });

  const { data: feedbackData, isLoading: feedbackLoading } = useQuery<any[]>({
    queryKey: ["/api/admin/feedback", selectedFeedbackSession],
    queryFn: async () => {
      if (!selectedFeedbackSession) return [];
      const res = await fetch(`/api/admin/feedback/${selectedFeedbackSession}`);
      return res.json();
    },
    enabled: !!selectedFeedbackSession && isAuthenticated,
  });

  const { data: allQuestionsData } = useQuery<any[]>({
    queryKey: ["/api/admin/questions"],
    enabled: isAuthenticated,
    refetchInterval: 3000,
  });

  const toggleAnsweredMutation = useMutation({
    mutationFn: async ({ id, isAnswered }: { id: string; isAnswered: boolean }) => {
      const res = await apiRequest("PATCH", `/api/admin/questions/${id}/answered`, { isAnswered });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/questions"] });
    },
    onError: () => {
      toast({ title: "Failed to update question", variant: "destructive" });
    },
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiRequest("DELETE", `/api/admin/questions/${id}`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Question deleted" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/questions"] });
    },
    onError: () => {
      toast({ title: "Failed to delete question", variant: "destructive" });
    },
  });

  const focusQuestionMutation = useMutation({
    mutationFn: async ({ id, isFocused }: { id: string; isFocused: boolean }) => {
      const res = await apiRequest("PATCH", `/api/admin/questions/${id}/focus`, { isFocused });
      return res.json();
    },
    onSuccess: (_, variables) => {
      toast({ title: variables.isFocused ? "Question is now in focus" : "Question unfocused" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/questions"] });
    },
    onError: () => {
      toast({ title: "Failed to focus question", variant: "destructive" });
    },
  });

  const [qaQrDialogOpen, setQaQrDialogOpen] = useState(false);
  const [qaQrSessionId, setQaQrSessionId] = useState<string | null>(null);
  const qaQrRef = useRef<SVGSVGElement>(null);

  const copyQaQrCodeToClipboard = async () => {
    if (!qaQrRef.current) return;
    
    try {
      const svgElement = qaQrRef.current;
      const svgData = new XMLSerializer().serializeToString(svgElement);
      
      const canvas = document.createElement('canvas');
      canvas.width = 300;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        toast({ title: "Failed to copy QR code", variant: "destructive" });
        return;
      }
      
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      const img = new Image();
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      
      img.onload = async () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        
        try {
          const blob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob(resolve, 'image/png');
          });
          
          if (blob) {
            await navigator.clipboard.write([
              new ClipboardItem({ 'image/png': blob })
            ]);
            toast({ title: "QR code copied to clipboard" });
          }
        } catch {
          const link = document.createElement('a');
          link.download = `qa-qr-${qaQrSessionId}.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();
          toast({ title: "QR code downloaded" });
        }
      };
      
      img.src = url;
    } catch {
      toast({ title: "Failed to copy QR code", variant: "destructive" });
    }
  };

  const updateCapacityMutation = useMutation({
    mutationFn: async ({ sessionId, maxCapacity }: { sessionId: string; maxCapacity: number }) => {
      const res = await apiRequest("PUT", `/api/admin/capacity/${sessionId}`, { maxCapacity });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Capacity updated" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/capacity"] });
      setCapacityEditing(null);
    },
    onError: () => {
      toast({ title: "Failed to update capacity", variant: "destructive" });
    },
  });

  const resetAttendeesMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", "/api/admin/reset/attendees");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "All data has been reset" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/attendees"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/capacity"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/feedback"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/questions"] });
    },
    onError: () => {
      toast({ title: "Failed to reset data", variant: "destructive" });
    },
  });

  const resetCapacityMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", "/api/admin/reset/capacity");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "All capacity settings removed" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/capacity"] });
    },
    onError: () => {
      toast({ title: "Failed to reset capacity", variant: "destructive" });
    },
  });

  const resetCheckInsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", "/api/admin/reset/checkins");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "All check-ins and attendees have been cleared" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/capacity"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/attendees"] });
    },
    onError: () => {
      toast({ title: "Failed to clear check-ins", variant: "destructive" });
    },
  });

  const resetFeedbackMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", "/api/admin/reset/feedback");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "All feedback has been cleared" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/feedback"] });
    },
    onError: () => {
      toast({ title: "Failed to clear feedback", variant: "destructive" });
    },
  });

  const resetQuestionsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", "/api/admin/reset/questions");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "All Q&A questions have been cleared" });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/questions"] });
    },
    onError: () => {
      toast({ title: "Failed to clear questions", variant: "destructive" });
    },
  });

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-sm">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <Lock className="w-8 h-8 text-primary" />
            </div>
            <CardTitle>Admin Access</CardTitle>
            <CardDescription>Enter the admin password to continue</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter admin password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setPasswordError(false);
                  }}
                  data-testid="input-admin-password"
                />
                {passwordError && (
                  <p className="text-sm text-destructive">Incorrect password</p>
                )}
              </div>
              <Button type="submit" className="w-full" disabled={isLoggingIn} data-testid="button-admin-login">
                {isLoggingIn ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Verifying...</> : "Access Dashboard"}
              </Button>
              <Button 
                type="button" 
                variant="ghost" 
                className="w-full" 
                onClick={() => setLocation("/")}
                data-testid="button-back-home"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Home
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  const nonBreakSessions = sessions.filter(s => !s.isBreak);
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  const getCapacityForSession = (sessionId: string) => {
    if (!capacityData) return { currentCount: 0, maxCapacity: 50 };
    const cap = capacityData.find((c: any) => c.sessionId === sessionId);
    return cap || { currentCount: 0, maxCapacity: 50 };
  };

  const showQrCode = (sessionId: string) => {
    setQrSessionId(sessionId);
    setQrDialogOpen(true);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-card border-b sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={e3Logo} alt="E3 Logo" className="h-10 w-auto" />
            <div>
              <h1 className="font-bold text-lg">Admin Dashboard</h1>
              <p className="text-sm text-muted-foreground">NHG Health E3 Conference</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setLocation("/")} data-testid="button-home">
              <Home className="w-4 h-4 mr-2" />
              Home
            </Button>
            <Button variant="outline" size="sm" onClick={handleLogout} data-testid="button-logout">
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Users className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Attendees</p>
                  <p className="text-2xl font-bold" data-testid="text-total-attendees">
                    {statsLoading ? "-" : stats?.totalAttendees || 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-500/10 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Check-ins</p>
                  <p className="text-2xl font-bold" data-testid="text-total-checkins">
                    {statsLoading ? "-" : stats?.totalCheckIns || 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-cyan-500/10 rounded-lg">
                  <Calendar className="w-5 h-5 text-cyan-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Sessions</p>
                  <p className="text-2xl font-bold" data-testid="text-total-sessions">
                    {statsLoading ? "-" : stats?.totalSessions || 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-500/10 rounded-lg">
                  <BarChart3 className="w-5 h-5 text-orange-500" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Avg Occupancy</p>
                  <p className="text-2xl font-bold" data-testid="text-avg-occupancy">
                    {statsLoading ? "-" : `${stats?.averageOccupancy || 0}%`}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="sessions" className="space-y-4">
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="sessions" data-testid="tab-sessions">Sessions & QR Codes</TabsTrigger>
            <TabsTrigger value="attendees" data-testid="tab-attendees">Attendees</TabsTrigger>
            <TabsTrigger value="checkins" data-testid="tab-checkins">Session Check-ins</TabsTrigger>
            <TabsTrigger value="feedback" data-testid="tab-feedback">Feedback</TabsTrigger>
            <TabsTrigger value="qa" data-testid="tab-qa">Q&A</TabsTrigger>
            <TabsTrigger value="booths" data-testid="tab-booths">Booths</TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings">Settings</TabsTrigger>
          </TabsList>

          <TabsContent value="sessions" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Session Capacity & QR Codes</h2>
              <Button variant="outline" size="sm" onClick={() => refetchCapacity()} data-testid="button-refresh">
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
            </div>
            
            {[1, 2].map(day => (
              <div key={day} className="space-y-3">
                <h3 className="font-medium text-muted-foreground">Day {day} - April {14 + day}, 2026</h3>
                <div className="grid gap-3">
                  {nonBreakSessions.filter(s => s.day === day).map(session => {
                    const cap = getCapacityForSession(session.id);
                    const percentage = cap.maxCapacity > 0 ? Math.round((cap.currentCount / cap.maxCapacity) * 100) : 0;
                    const track = tracks.find(t => t.id === session.trackId);
                    
                    return (
                      <Card key={session.id}>
                        <CardContent className="p-4">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <Badge variant="outline" className="text-xs">{track?.shortName}</Badge>
                                <span className="text-sm text-muted-foreground">
                                  {formatTimeRange(session.startTime, session.endTime)}
                                </span>
                              </div>
                              <h4 className="font-medium line-clamp-1">{session.title}</h4>
                              <div className="flex items-center gap-2 mt-2">
                                <div className="flex-1 bg-muted rounded-full h-2 max-w-[200px]">
                                  <div 
                                    className={`h-2 rounded-full transition-all ${
                                      percentage >= 90 ? 'bg-destructive' : percentage >= 70 ? 'bg-orange-500' : 'bg-green-500'
                                    }`}
                                    style={{ width: `${Math.min(percentage, 100)}%` }}
                                  />
                                </div>
                                <span className="text-sm text-muted-foreground whitespace-nowrap">
                                  {cap.currentCount} / {cap.maxCapacity}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {capacityEditing === session.id ? (
                                <div className="flex items-center gap-2">
                                  <Input
                                    type="number"
                                    value={newCapacity}
                                    onChange={(e) => setNewCapacity(parseInt(e.target.value) || 50)}
                                    className="w-20"
                                    min={1}
                                    data-testid={`input-capacity-${session.id}`}
                                  />
                                  <Button 
                                    size="sm" 
                                    onClick={() => updateCapacityMutation.mutate({ sessionId: session.id, maxCapacity: newCapacity })}
                                    disabled={updateCapacityMutation.isPending}
                                    data-testid={`button-save-capacity-${session.id}`}
                                  >
                                    Save
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="ghost" 
                                    onClick={() => setCapacityEditing(null)}
                                    data-testid={`button-cancel-capacity-${session.id}`}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              ) : (
                                <>
                                  <Button 
                                    variant="outline" 
                                    size="sm" 
                                    onClick={() => {
                                      setCapacityEditing(session.id);
                                      setNewCapacity(cap.maxCapacity);
                                    }}
                                    data-testid={`button-edit-capacity-${session.id}`}
                                  >
                                    <Settings className="w-4 h-4 mr-1" />
                                    Capacity
                                  </Button>
                                  <Button 
                                    variant="default" 
                                    size="sm" 
                                    onClick={() => showQrCode(session.id)}
                                    data-testid={`button-qr-${session.id}`}
                                  >
                                    <QrCode className="w-4 h-4 mr-1" />
                                    QR Code
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ))}
          </TabsContent>

          <TabsContent value="attendees" className="space-y-4">
            <h2 className="text-lg font-semibold">Registered Attendees</h2>
            {attendeesLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : !attendeesData?.length ? (
              <Card>
                <CardContent className="p-6 text-center text-muted-foreground">
                  No attendees registered yet. Attendees will appear here once they check in to a session.
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3">
                {attendeesData.map((attendee: any) => (
                  <Card key={attendee.id}>
                    <CardContent className="p-4 flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-primary font-medium">
                          {attendee.name?.charAt(0)?.toUpperCase() || "?"}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium">{attendee.name}</p>
                        <p className="text-sm text-muted-foreground">{attendee.email}</p>
                      </div>
                      {attendee.organization && (
                        <Badge variant="secondary">{attendee.organization}</Badge>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="checkins" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">View Check-ins by Session</h2>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => window.open("/api/admin/export/checkins", "_blank")}
                data-testid="button-export-checkins"
              >
                <Download className="w-4 h-4 mr-2" />
                Export to Excel
              </Button>
            </div>
            <div className="space-y-3">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {nonBreakSessions.map(session => (
                  <Button
                    key={session.id}
                    variant={selectedSession === session.id ? "default" : "outline"}
                    className="justify-start h-auto py-2 px-3 w-full overflow-hidden"
                    onClick={() => setSelectedSession(session.id)}
                    data-testid={`button-select-session-${session.id}`}
                  >
                    <div className="text-left w-full min-w-0">
                      <p className="font-medium truncate">{session.title}</p>
                      <p className="text-xs opacity-70">Day {session.day} - {session.startTime}</p>
                    </div>
                  </Button>
                ))}
              </div>
            </div>

            {selectedSession && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {sessions.find(s => s.id === selectedSession)?.title}
                  </CardTitle>
                  <CardDescription>
                    {checkInsLoading ? "Loading..." : `${checkInsData?.length || 0} check-ins`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {checkInsLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin" />
                    </div>
                  ) : !checkInsData?.length ? (
                    <p className="text-muted-foreground text-center py-8">No check-ins yet for this session.</p>
                  ) : (
                    <div className="space-y-2">
                      {checkInsData.map((item: any) => (
                        <div key={item.checkIn.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <span className="text-sm text-primary font-medium">
                              {item.attendee.name?.charAt(0)?.toUpperCase() || "?"}
                            </span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm">{item.attendee.name}</p>
                            <p className="text-xs text-muted-foreground">{item.attendee.email}</p>
                          </div>
                          <div className="text-right">
                            <div className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock className="w-3 h-3" />
                              {new Date(item.checkIn.checkedInAt).toLocaleTimeString()}
                            </div>
                            {item.checkIn.checkedOutAt ? (
                              <Badge variant="secondary" className="text-xs">Checked out</Badge>
                            ) : (
                              <Badge variant="default" className="text-xs bg-green-500">Active</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="feedback" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Session Feedback</h2>
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => window.open("/api/admin/export/feedback", "_blank")}
                data-testid="button-export-feedback"
              >
                <Download className="w-4 h-4 mr-2" />
                Export to Excel
              </Button>
            </div>
            <div className="space-y-3">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {nonBreakSessions.map(session => (
                  <Button
                    key={session.id}
                    variant={selectedFeedbackSession === session.id ? "default" : "outline"}
                    className="justify-start h-auto py-2 px-3 w-full overflow-hidden"
                    onClick={() => setSelectedFeedbackSession(session.id)}
                    data-testid={`button-select-feedback-session-${session.id}`}
                  >
                    <div className="text-left w-full min-w-0">
                      <p className="font-medium truncate">{session.title}</p>
                      <p className="text-xs opacity-70">Day {session.day} - {session.startTime}</p>
                    </div>
                  </Button>
                ))}
              </div>
            </div>

            {selectedFeedbackSession && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">
                    {sessions.find(s => s.id === selectedFeedbackSession)?.title}
                  </CardTitle>
                  <CardDescription>
                    {feedbackLoading ? "Loading..." : `${feedbackData?.length || 0} responses`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {feedbackLoading ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin" />
                    </div>
                  ) : !feedbackData?.length ? (
                    <p className="text-muted-foreground text-center py-8">No feedback yet for this session.</p>
                  ) : (
                    <div className="space-y-3">
                      {feedbackData.map((item: any) => (
                        <div key={item.id} className="p-3 rounded-lg bg-muted/50">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`w-4 h-4 ${
                                    star <= item.rating
                                      ? "fill-yellow-400 text-yellow-400"
                                      : "text-muted-foreground"
                                  }`}
                                />
                              ))}
                              <span className="text-sm font-medium ml-1">({item.rating}/5)</span>
                            </div>
                            {item.speakerLabel && (
                              <Badge variant="secondary" className="text-xs">{item.speakerLabel}</Badge>
                            )}
                          </div>
                          {item.comments && (
                            <p className="text-sm text-muted-foreground">{item.comments}</p>
                          )}
                          <p className="text-xs text-muted-foreground mt-2">
                            {new Date(item.submittedAt).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="qa" className="space-y-4">
            <h2 className="text-lg font-semibold">Live Q&A Management</h2>
            <p className="text-sm text-muted-foreground">View and manage questions submitted by attendees during sessions</p>

            <div className="grid gap-3">
              {[1, 2].map(day => (
                <div key={day} className="space-y-3">
                  <h3 className="font-medium text-muted-foreground">Day {day} - April {14 + day}, 2026</h3>
                  {nonBreakSessions.filter(s => s.day === day).map(session => {
                    const questionsForSession = allQuestionsData?.filter((q: any) => q.sessionId === session.id) || [];
                    const track = tracks.find(t => t.id === session.trackId);
                    return (
                      <Card key={session.id}>
                        <CardContent className="p-4">
                          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <Badge variant="outline" className="text-xs">{track?.shortName}</Badge>
                                <span className="text-sm text-muted-foreground">
                                  {formatTimeRange(session.startTime, session.endTime)}
                                </span>
                              </div>
                              <h4 className="font-medium line-clamp-1">{session.title}</h4>
                              <p className="text-sm text-muted-foreground mt-1">
                                {questionsForSession.length} question{questionsForSession.length !== 1 ? 's' : ''}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedQaSession(selectedQaSession === session.id ? null : session.id)}
                                data-testid={`button-view-questions-${session.id}`}
                              >
                                <MessageSquare className="w-4 h-4 mr-1" />
                                {selectedQaSession === session.id ? 'Hide' : 'View'}
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => window.open(`/qa-display/${session.id}`, '_blank')}
                                data-testid={`button-qa-display-${session.id}`}
                              >
                                <BarChart3 className="w-4 h-4 mr-1" />
                                Display
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => { setQaQrSessionId(session.id); setQaQrDialogOpen(true); }}
                                data-testid={`button-qa-qr-${session.id}`}
                              >
                                <QrCode className="w-4 h-4 mr-1" />
                                QR
                              </Button>
                            </div>
                          </div>

                          {selectedQaSession === session.id && (
                            <div className="mt-4 space-y-3 max-h-80 overflow-y-auto">
                              {questionsForSession.length === 0 ? (
                                <p className="text-sm text-muted-foreground text-center py-4">No questions submitted yet</p>
                              ) : (
                                questionsForSession
                                  .sort((a: any, b: any) => b.votes - a.votes)
                                  .map((q: any) => (
                                  <div
                                    key={q.id}
                                    className={`p-3 rounded-lg border ${
                                      q.isFocused 
                                        ? 'bg-orange-50 dark:bg-orange-950/30 border-orange-400 dark:border-orange-600 ring-2 ring-orange-400' 
                                        : q.isAnswered 
                                          ? 'bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800' 
                                          : 'bg-muted/50 border-transparent'
                                    }`}
                                  >
                                    <div className="flex gap-3">
                                      <div className="text-center min-w-[40px]">
                                        <p className="font-bold text-lg">{q.votes}</p>
                                        <p className="text-xs text-muted-foreground">votes</p>
                                      </div>
                                      <div className="flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                          <p className="text-sm flex-1">{q.questionText}</p>
                                          {q.isFocused && (
                                            <Badge className="bg-orange-500 text-white text-xs shrink-0">In Focus</Badge>
                                          )}
                                        </div>
                                        {q.authorName && (
                                          <p className="text-xs text-muted-foreground mt-1">— {q.authorName}</p>
                                        )}
                                        <div className="flex flex-wrap items-center gap-2 mt-2">
                                          <Button
                                            size="sm"
                                            variant={q.isFocused ? "default" : "outline"}
                                            className={q.isFocused ? "bg-orange-500 hover:bg-orange-600" : ""}
                                            onClick={() => focusQuestionMutation.mutate({ id: q.id, isFocused: !q.isFocused })}
                                            disabled={focusQuestionMutation.isPending}
                                            data-testid={`button-focus-question-${q.id}`}
                                          >
                                            {q.isFocused ? 'Unfocus' : 'Focus'}
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant={q.isAnswered ? "secondary" : "outline"}
                                            onClick={() => toggleAnsweredMutation.mutate({ id: q.id, isAnswered: !q.isAnswered })}
                                            disabled={toggleAnsweredMutation.isPending}
                                            data-testid={`button-toggle-answered-${q.id}`}
                                          >
                                            {q.isAnswered ? 'Answered' : 'Mark Answered'}
                                          </Button>
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            className="text-destructive hover:text-destructive"
                                            onClick={() => deleteQuestionMutation.mutate(q.id)}
                                            disabled={deleteQuestionMutation.isPending}
                                            data-testid={`button-delete-question-${q.id}`}
                                          >
                                            <Trash2 className="w-4 h-4" />
                                          </Button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              ))}
            </div>

            <Dialog open={qaQrDialogOpen} onOpenChange={setQaQrDialogOpen}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <QrCode className="w-5 h-5" />
                    Q&A QR Code
                  </DialogTitle>
                  <DialogDescription>
                    {qaQrSessionId && sessions.find(s => s.id === qaQrSessionId)?.title}
                  </DialogDescription>
                </DialogHeader>
                <div className="flex flex-col items-center gap-4">
                  <div className="p-4 bg-white rounded-lg">
                    <QRCodeSVG
                      ref={qaQrRef}
                      value={`${window.location.origin}/schedule?session=${qaQrSessionId}&qa=true`}
                      size={240}
                      level="H"
                    />
                  </div>
                  <p className="text-sm text-muted-foreground text-center">
                    Attendees can scan this QR code to submit questions for this session
                  </p>
                  <div className="flex gap-2">
                    <Button onClick={copyQaQrCodeToClipboard} data-testid="button-copy-qa-qr">
                      <Copy className="w-4 h-4 mr-2" />
                      Copy QR Code
                    </Button>
                    <Button variant="outline" onClick={() => window.open(`/qa-display/${qaQrSessionId}`, '_blank')}>
                      <BarChart3 className="w-4 h-4 mr-2" />
                      Open Display
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </TabsContent>

          <TabsContent value="booths" className="space-y-4">
            <BoothsAdminTab />
          </TabsContent>

          <TabsContent value="settings" className="space-y-4">
            <h2 className="text-lg font-semibold">Settings & Reset Options</h2>
            
            <ChatbotToggle />
            <StampsRequiredSetting />
            
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Trash2 className="w-4 h-4 text-destructive" />
                    Reset Check-ins
                  </CardTitle>
                  <CardDescription>
                    Clear all check-in records and attendee registrations. Resets session counts to 0.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" className="w-full" data-testid="button-reset-checkins">
                        Clear All Check-ins
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                          <AlertTriangle className="w-5 h-5 text-destructive" />
                          Clear All Check-ins?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          This will remove all check-in records and attendee registrations. Session attendance counts will be reset to 0. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => resetCheckInsMutation.mutate()}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          data-testid="button-confirm-reset-checkins"
                        >
                          {resetCheckInsMutation.isPending ? "Clearing..." : "Clear Check-ins"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Settings className="w-4 h-4 text-orange-500" />
                    Reset Capacity
                  </CardTitle>
                  <CardDescription>
                    Remove all session capacity settings. Seat counts will no longer be displayed.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" className="w-full" data-testid="button-reset-capacity">
                        Clear All Capacities
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                          <AlertTriangle className="w-5 h-5 text-orange-500" />
                          Clear All Capacities?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          This will remove all capacity settings. Session cards will no longer show seat counts until you set them up again. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => resetCapacityMutation.mutate()}
                          data-testid="button-confirm-reset-capacity"
                        >
                          {resetCapacityMutation.isPending ? "Clearing..." : "Clear Capacities"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Star className="w-4 h-4 text-yellow-500" />
                    Reset Feedback
                  </CardTitle>
                  <CardDescription>
                    Clear all session feedback and ratings submitted by attendees.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" className="w-full" data-testid="button-reset-feedback">
                        Clear All Feedback
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                          <AlertTriangle className="w-5 h-5 text-yellow-500" />
                          Clear All Feedback?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete all session feedback and ratings. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => resetFeedbackMutation.mutate()}
                          data-testid="button-confirm-reset-feedback"
                        >
                          {resetFeedbackMutation.isPending ? "Clearing..." : "Clear Feedback"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-blue-500" />
                    Reset Q&A
                  </CardTitle>
                  <CardDescription>
                    Clear all questions and votes from all sessions.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" className="w-full" data-testid="button-reset-questions">
                        Clear All Questions
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                          <AlertTriangle className="w-5 h-5 text-blue-500" />
                          Clear All Questions?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete all Q&A questions and their votes from all sessions. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => resetQuestionsMutation.mutate()}
                          data-testid="button-confirm-reset-questions"
                        >
                          {resetQuestionsMutation.isPending ? "Clearing..." : "Clear Questions"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </CardContent>
              </Card>

              <Card className="border-destructive/50">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="w-4 h-4 text-destructive" />
                    Reset All Data
                  </CardTitle>
                  <CardDescription>
                    Delete everything: attendees, check-ins, capacities, feedback, and Q&A. Use with caution!
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" className="w-full" data-testid="button-reset-all">
                        Reset Everything
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                          <AlertTriangle className="w-5 h-5 text-destructive" />
                          Reset All Data?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete ALL data: attendees, check-ins, capacity settings, feedback, and Q&A questions. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => resetAttendeesMutation.mutate()}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          data-testid="button-confirm-reset-all"
                        >
                          {resetAttendeesMutation.isPending ? "Resetting..." : "Reset All Data"}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={qrDialogOpen} onOpenChange={setQrDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Session QR Code</DialogTitle>
            <DialogDescription>
              {qrSessionId && sessions.find(s => s.id === qrSessionId)?.title}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-4">
            {qrSessionId && (
              <QRCodeSVG
                ref={qrRef}
                value={`${baseUrl}/checkin/${qrSessionId}`}
                size={256}
                level="H"
                includeMargin
                className="rounded-lg bg-white"
              />
            )}
            <p className="text-sm text-muted-foreground text-center">
              Attendees can scan this QR code to check in to the session.
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              <Button
                variant="outline"
                onClick={copyQrCodeToClipboard}
                data-testid="button-copy-qr"
              >
                <Copy className="w-4 h-4 mr-2" />
                Copy QR Code
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const url = `${baseUrl}/checkin/${qrSessionId}`;
                  navigator.clipboard.writeText(url);
                  toast({ title: "Link copied to clipboard" });
                }}
                data-testid="button-copy-link"
              >
                Copy Link
              </Button>
              <Button onClick={() => setQrDialogOpen(false)} data-testid="button-close-qr">
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
