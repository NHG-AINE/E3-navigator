import { Switch, Route, useRoute } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/hooks/useTheme";
import { FavoritesProvider } from "@/hooks/useFavorites";
import { Header } from "@/components/Header";
import { Chatbot } from "@/components/Chatbot";
import Home from "@/pages/Home";
import Schedule from "@/pages/Schedule";
import Favorites from "@/pages/Favorites";
import Venues from "@/pages/Venues";
import CheckIn from "@/pages/CheckIn";
import Admin from "@/pages/Admin";
import QADisplay from "@/pages/QADisplay";
import Redemption from "@/pages/Redemption";
import NotFound from "@/pages/not-found";

function MainRouter() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/schedule" component={Schedule} />
      <Route path="/favorites" component={Favorites} />
      <Route path="/venues" component={Venues} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppContent() {
  const [isCheckIn] = useRoute("/checkin/:sessionId");
  const [isAdmin] = useRoute("/admin");
  const [isQADisplay] = useRoute("/qa-display/:sessionId");
  const [isRedemptionBooth] = useRoute("/redemption/:boothId");
  const [isRedemptionMain] = useRoute("/redemption");

  const stickyFooter = (
    <footer className="fixed bottom-0 left-0 right-0 bg-muted/80 backdrop-blur-sm border-t py-2 px-4 z-50">
      <p className="text-xs text-center text-muted-foreground">
        This site, feedback, attendance tracking, and Q&A system was{" "}
        <a 
          href="https://www.dropbox.com/scl/fo/7jhaqro3o84p802iyoelb/ABtxwgUe14iI71Ie43x3_Lk?rlkey=12xms9mau6k69m69nha4bvhf5&st=mkjc1w0u&dl=0" 
          target="_blank" 
          rel="noopener noreferrer"
          className="underline hover:text-primary"
        >
          vibe coded
        </a>{" "}
        by{" "}
        <span className="font-medium text-primary">AINE (AI-eNabled Education)</span>, Group Clinical Education, NHG Health
      </p>
    </footer>
  );

  if (isCheckIn) {
    return (
      <>
        <CheckIn />
        {stickyFooter}
      </>
    );
  }

  if (isAdmin) {
    return (
      <>
        <Admin />
        {stickyFooter}
      </>
    );
  }

  if (isQADisplay) {
    return <QADisplay />;
  }

  if (isRedemptionBooth || isRedemptionMain) {
    return (
      <>
        <Redemption />
        {stickyFooter}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 flex flex-col overflow-hidden pb-10">
        <MainRouter />
      </main>
      {stickyFooter}
      <Chatbot />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <FavoritesProvider>
          <TooltipProvider>
            <AppContent />
            <Toaster />
          </TooltipProvider>
        </FavoritesProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
