import { Link } from "react-router-dom";
import { Crown, Zap, Users, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/ThemeToggle";

const features = [
  { icon: Zap, title: "Real-Time Play", desc: "Instant move sync via WebSockets" },
  { icon: Users, title: "Matchmaking", desc: "Find opponents at your skill level" },
  { icon: Trophy, title: "Elo Rating", desc: "Track your competitive progress" },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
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

      <main className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-2xl text-center animate-reveal-up">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/50 bg-secondary/60 backdrop-blur-sm px-4 py-1.5 text-sm text-muted-foreground mb-8">
            <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            Live multiplayer chess
          </div>
          <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight leading-[1.05] text-balance mb-6">
            Play Chess.<br />Climb the Ranks.
          </h1>
          <p className="text-lg text-muted-foreground max-w-lg mx-auto mb-10 text-pretty">
            A clean, real-time chess platform. Match with players, track your Elo, and sharpen your game.
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link to="/register">
              <Button size="lg" className="px-8 font-semibold rounded-2xl active:scale-[0.97] transition-transform shadow-lg shadow-primary/20">
                Start Playing
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" size="lg" className="px-8 font-semibold rounded-2xl active:scale-[0.97] transition-transform">
                Sign In
              </Button>
            </Link>
          </div>
        </div>
      </main>

      <section className="border-t border-border/50 px-6 py-16">
        <div className="max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-3 gap-8">
          {features.map((f, i) => (
            <div key={f.title} className="text-center animate-reveal-up" style={{ animationDelay: `${i * 100 + 200}ms` }}>
              <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-secondary/60 backdrop-blur-sm mb-4 shadow-sm">
                <f.icon className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-semibold mb-1">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
