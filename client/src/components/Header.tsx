import { Heart, Map, Calendar, Home, Settings, Stamp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "./ThemeToggle";
import { useFavorites } from "@/hooks/useFavorites";
import { Link, useLocation } from "wouter";
import e3BannerUrl from "@assets/e3_banner.png";

export function Header() {
  const { favorites } = useFavorites();
  const [location] = useLocation();

  return (
    <header className="sticky top-0 z-[100] w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div 
        className="absolute inset-0 opacity-10 bg-cover bg-center"
        style={{ backgroundImage: `url(${e3BannerUrl})` }}
      />
      <div className="relative flex items-center justify-between h-14 px-4">
        <Link href="/" className="flex items-center gap-2" data-testid="link-home">
          <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center">
            <span className="text-primary-foreground font-bold text-sm">E3</span>
          </div>
          <div className="hidden sm:block">
            <p className="font-semibold text-sm leading-tight">NHG Health E3</p>
            <p className="text-xs text-muted-foreground">Educate, Elevate, Evolve</p>
          </div>
        </Link>

        <nav className="flex items-center gap-1">
          <Link href="/" asChild>
            <Button 
              variant={location === "/" ? "secondary" : "ghost"} 
              size="sm"
              className="gap-2"
              data-testid="nav-home"
            >
              <Home className="w-4 h-4" />
              <span className="hidden sm:inline">Home</span>
            </Button>
          </Link>

          <Link href="/schedule" asChild>
            <Button 
              variant={location === "/schedule" ? "secondary" : "ghost"} 
              size="sm"
              className="gap-2"
              data-testid="nav-schedule"
            >
              <Calendar className="w-4 h-4" />
              <span className="hidden sm:inline">Schedule</span>
            </Button>
          </Link>
          
          <Link href="/favorites" asChild>
            <Button 
              variant={location === "/favorites" ? "secondary" : "ghost"} 
              size="sm"
              className="gap-2 relative"
              data-testid="nav-favorites"
            >
              <Heart className="w-4 h-4" />
              <span className="hidden sm:inline">Favorites</span>
              {favorites.size > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground text-xs rounded-full flex items-center justify-center font-medium">
                  {favorites.size}
                </span>
              )}
            </Button>
          </Link>
          
          <Link href="/venues" asChild>
            <Button 
              variant={location === "/venues" ? "secondary" : "ghost"} 
              size="sm"
              className="gap-2"
              data-testid="nav-venues"
            >
              <Map className="w-4 h-4" />
              <span className="hidden sm:inline">Venues</span>
            </Button>
          </Link>

          <Link href="/stamps" asChild>
            <Button 
              variant={location === "/stamps" ? "secondary" : "ghost"} 
              size="sm"
              className="gap-2"
              data-testid="nav-stamps"
            >
              <Stamp className="w-4 h-4" />
              <span className="hidden sm:inline">Stamps</span>
            </Button>
          </Link>

          <ThemeToggle />
          
          <Link href="/admin" asChild>
            <Button 
              variant="ghost" 
              size="icon"
              className="opacity-50 hover:opacity-100"
              data-testid="nav-admin"
            >
              <Settings className="w-4 h-4" />
            </Button>
          </Link>
        </nav>
      </div>
    </header>
  );
}
