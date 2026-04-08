import { Link, useNavigate } from "react-router-dom";
import { Crown, Zap, Users, Trophy, Eye, Shield, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/ThemeToggle";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";

const features = [
  { icon: Zap, title: "Real-Time Multiplayer", desc: "Instant move sync — play anyone in the world with zero lag." },
  { icon: Trophy, title: "Tournaments & Brackets", desc: "Create or join knockout tournaments with live bracket tracking." },
  { icon: Eye, title: "Spectator Mode", desc: "Watch live games and tournament matches as they unfold." },
  { icon: Users, title: "Elo Matchmaking", desc: "Smart matchmaking finds opponents at your skill level." },
  { icon: Shield, title: "100% Free Forever", desc: "No paywalls, no premium tiers, no ads. Every feature is free." },
  { icon: Sparkles, title: "Beautiful UI", desc: "A clean, modern interface designed for the best chess experience." },
];

export default function Landing() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [guestLoading, setGuestLoading] = useState(false);

  const playAsGuest = async () => {
    setGuestLoading(true);
    try {
      const { error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
      navigate("/dashboard");
    } catch (err: any) {
      toast({ title: "Guest login failed", description: err.message, variant: "destructive" });
    } finally {
      setGuestLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Nav */}
      <nav className="border-b border-border/50 px-6 py-4 flex items-center justify-between bg-card/60 backdrop-blur-xl sticky top-0 z-50">
        <Link to="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
          <Crown className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold tracking-tight">chess8</span>
        </Link>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <Link to="/login">
            <Button variant="ghost" size="sm" className="rounded-xl">Log In</Button>
          </Link>
          <Link to="/register">
            <Button size="sm" className="rounded-xl">Register</Button>
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <main className="flex-1 flex items-center justify-center px-6 py-16 sm:py-24">
        <div className="max-w-3xl text-center animate-reveal-up">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 backdrop-blur-sm px-5 py-2 text-sm font-medium text-primary mb-8">
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            100% Free — No Ads, No Paywalls
          </div>

          <h1 className="text-5xl sm:text-7xl font-extrabold tracking-tight leading-[1.05] text-balance mb-6">
            Play Chess.<br />
            <span className="text-primary">Compete Live.</span>
          </h1>

          <p className="text-lg sm:text-xl text-muted-foreground max-w-xl mx-auto mb-12 text-pretty leading-relaxed">
            The modern chess platform — real-time multiplayer, knockout tournaments, spectator mode, and Elo rankings. Completely free, forever.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Button
              size="lg"
              onClick={playAsGuest}
              disabled={guestLoading}
              className="px-10 py-7 text-lg font-bold rounded-2xl active:scale-[0.97] transition-all shadow-xl shadow-primary/25 hover:shadow-primary/40 min-w-[200px]"
            >
              <Zap className="h-5 w-5 mr-2" />
              {guestLoading ? "Joining…" : "Play as Guest"}
            </Button>
            <Link to="/register">
              <Button
                variant="outline"
                size="lg"
                className="px-10 py-7 text-lg font-semibold rounded-2xl active:scale-[0.97] transition-all min-w-[200px]"
              >
                Create Account
              </Button>
            </Link>
          </div>

          <p className="text-sm text-muted-foreground mt-6">
            Already have an account?{" "}
            <Link to="/login" className="text-primary hover:underline font-medium">Sign in</Link>
          </p>
        </div>
      </main>

      {/* Features */}
      <section className="border-t border-border/50 px-6 py-20">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-bold text-center mb-4 tracking-tight">Everything you need to play chess</h2>
          <p className="text-center text-muted-foreground mb-12 max-w-lg mx-auto">All features included. No premium tier. No hidden costs.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, i) => (
              <div
                key={f.title}
                className="rounded-2xl border border-border/50 bg-card/60 backdrop-blur-sm p-6 shadow-md hover:shadow-lg hover:bg-card/80 transition-all duration-300 animate-reveal-up"
                style={{ animationDelay: `${i * 80 + 200}ms` }}
              >
                <div className="inline-flex items-center justify-center h-12 w-12 rounded-xl bg-primary/10 mb-4">
                  <f.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-semibold text-lg mb-2">{f.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/50 px-6 py-8">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
            <Crown className="h-4 w-4 text-primary" />
            <span>chess8 — Free forever</span>
          </div>
          <div className="flex gap-4 text-sm text-muted-foreground">
            <Link to="/login" className="hover:text-foreground transition-colors">Sign In</Link>
            <Link to="/register" className="hover:text-foreground transition-colors">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
