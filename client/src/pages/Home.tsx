import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar, MapPin, Users, Clock, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import e3BannerUrl from "@assets/e3_banner.png";
import e3LogoUrl from "@assets/e3_logo.png";

export default function Home() {
  const highlights = [
    {
      icon: Calendar,
      title: "2 Days",
      description: "April 15-16, 2026",
      testId: "highlight-days",
    },
    {
      icon: Users,
      title: "60+ Sessions",
      description: "Across 9 tracks",
      testId: "highlight-sessions",
    },
    {
      icon: MapPin,
      title: "CHI Singapore",
      description: "Centre for Healthcare Innovation",
      testId: "highlight-venue",
    },
    {
      icon: Clock,
      title: "Full Day",
      description: "8:00 AM - 5:30 PM",
      testId: "highlight-time",
    },
  ];

  const tracks = [
    { name: "Plenary", color: "bg-blue-500 dark:bg-blue-400" },
    { name: "Admin", color: "bg-purple-500 dark:bg-purple-400" },
    { name: "AINE", color: "bg-cyan-500 dark:bg-cyan-400" },
    { name: "EDU FUNdamentals", color: "bg-green-500 dark:bg-green-400" },
    { name: "EduResearch", color: "bg-orange-500 dark:bg-orange-400" },
    { name: "HuMe", color: "bg-pink-500 dark:bg-pink-400" },
    { name: "Simulation & Innovation", color: "bg-yellow-500 dark:bg-yellow-400" },
    { name: "Informatics", color: "bg-red-500 dark:bg-red-400" },
    { name: "IPE", color: "bg-indigo-500 dark:bg-indigo-400" },
  ];

  return (
    <div className="flex-1 overflow-auto">
      <div className="relative w-full h-48 sm:h-64 overflow-hidden bg-gradient-to-r from-[hsl(220,35%,12%)] via-[hsl(280,70%,25%)] to-[hsl(220,35%,12%)]">
        <img 
          src={e3BannerUrl} 
          alt="NHG Health E3 Conference Banner" 
          className="w-full h-full object-cover opacity-90"
          data-testid="img-e3-banner"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
      </div>
      <div className="max-w-4xl mx-auto px-4 -mt-16 relative z-10">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-2xl overflow-hidden border-4 border-background shadow-xl mb-4">
            <img 
              src={e3LogoUrl} 
              alt="E3 Logo" 
              className="w-full h-full object-cover"
              data-testid="img-e3-logo"
            />
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold mb-2" data-testid="text-conference-title">E3</h1>
          <p className="text-lg sm:text-xl text-primary font-semibold mb-1" data-testid="text-tagline">
            Educate, Elevate, Evolve
          </p>
          <p className="text-muted-foreground" data-testid="text-dates">
            15-16 April 2026 | Centre for Healthcare Innovation
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8" data-testid="section-highlights">
          {highlights.map((item) => (
            <Card key={item.testId} className="text-center" data-testid={`card-${item.testId}`}>
              <CardContent className="p-4">
                <item.icon className="w-8 h-8 mx-auto mb-2 text-primary" />
                <p className="font-semibold text-sm" data-testid={`text-${item.testId}-title`}>{item.title}</p>
                <p className="text-xs text-muted-foreground" data-testid={`text-${item.testId}-desc`}>{item.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center mb-8">
          <Link href="/schedule" asChild>
            <Button size="lg" className="gap-2" data-testid="button-view-schedule">
              View Schedule
              <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
          <Link href="/favorites" asChild>
            <Button size="lg" variant="outline" className="gap-2" data-testid="button-my-schedule">
              My Schedule
            </Button>
          </Link>
        </div>

        <Card className="mb-8" data-testid="section-tracks">
          <CardContent className="p-4">
            <h2 className="font-semibold mb-3 text-center" data-testid="heading-tracks">Conference Tracks</h2>
            <div className="flex flex-wrap gap-2 justify-center">
              {tracks.map((track) => (
                <Badge 
                  key={track.name} 
                  variant="secondary"
                  className="gap-2"
                  data-testid={`badge-track-${track.name.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <span className={`w-2 h-2 rounded-full ${track.color}`} />
                  <span data-testid={`text-track-${track.name.toLowerCase().replace(/\s+/g, '-')}`}>{track.name}</span>
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="mb-8" data-testid="section-about">
          <CardContent className="p-4">
            <h2 className="font-semibold mb-2" data-testid="heading-about">About E3 Conference</h2>
            <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-about-description">
              The NHG Health E3 Conference brings together healthcare educators, 
              researchers, and innovators from across Singapore's healthcare ecosystem. 
              This annual event focuses on advancing healthcare education through 
              cutting-edge research, simulation, technology, and interprofessional collaboration.
            </p>
          </CardContent>
        </Card>

        <div className="text-center pb-4">
          <Link href="/venues" asChild>
            <Button variant="ghost" size="sm" className="gap-2" data-testid="button-venue-info">
              <MapPin className="w-4 h-4" />
              View Venue Information
            </Button>
          </Link>
        </div>

        <div className="text-center pb-8">
          <div className="inline-block px-4 py-2 rounded-lg bg-muted/50" data-testid="credit-container">
            <p className="text-sm text-muted-foreground" data-testid="text-credit">
              This site and attendance tracking system was vibe coded in 10 minutes by{" "}
              <span className="font-medium text-primary">AINE (AI-eNabled Education)</span>, Group Clinical Education, NHG Health
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
