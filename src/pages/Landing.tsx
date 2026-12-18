import { Link, useNavigate } from "react-router-dom";
import { Crown, ArrowUpRight, ArrowRight, Zap, Trophy, Eye, Check, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/ThemeToggle";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useState } from "react";

const pieces: Record<number, string> = { 0: "♜", 3: "♛", 6: "♚", 9: "♟", 10: "♟", 13: "♟", 15: "♟", 18: "♞", 20: "♝", 28: "♟", 35: "♙", 37: "♘", 42: "♗", 48: "♙", 49: "♙", 53: "♙", 54: "♙", 55: "♙", 56: "♖", 59: "♕", 62: "♔" };
const features = [
  { icon: Swords, number: "01", title: "Your next rival awaits.", desc: "Find a live opponent, make your move, and build your Elo. Every game is a new challenge.", label: "Live multiplayer" },
  { icon: Trophy, number: "02", title: "Play for the final.", desc: "Host or join knockout tournaments. Follow the bracket from your first match to the last.", label: "Knockout tournaments" },
  { icon: Eye, number: "03", title: "Watch. Learn. Repeat.", desc: "Take a front-row seat to live matches. Follow every move, without touching the board.", label: "Live spectating" },
];

export default function Landing() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const [guestLoading, setGuestLoading] = useState(false);
  const playAsGuest = async () => {
    if (user) { navigate("/dashboard"); return; }
    setGuestLoading(true);
    try {
      const { error } = await supabase.auth.signInAnonymously();
      if (error) throw error;
      navigate("/dashboard");
    } catch (err: any) {
      toast({ title: "Guest login failed", description: err.message, variant: "destructive" });
    } finally { setGuestLoading(false); }
  };

  return (
    <div className="site-shell min-h-screen">
      <nav className="site-nav" aria-label="Main navigation">
        <Link to="/" className="brand-lockup"><span className="brand-icon"><Crown className="h-5 w-5" /></span>chess8<span className="brand-dot">.</span></Link>
        <div className="hidden items-center gap-7 text-sm text-muted-foreground md:flex"><a href="#experience" className="transition-colors hover:text-foreground">The experience</a><Link to="/tournaments" className="transition-colors hover:text-foreground">Tournaments</Link></div>
        <div className="flex items-center gap-2 sm:gap-4"><ThemeToggle /><Button variant="ghost" asChild className="rounded-xl"><Link to="/login">Sign In <ArrowUpRight className="ml-2 h-4 w-4" /></Link></Button></div>
      </nav>
      <main>
        <section className="landing-hero">
          <div className="hero-copy">
            <div className="eyebrow"><span className="h-1.5 w-1.5 rounded-full bg-primary" /> THE GAME IS ALWAYS ON</div>
            <h1 className="mt-6 text-[clamp(3.4rem,6.4vw,6.1rem)] font-semibold leading-[1.02] tracking-[-0.065em]">A classic game.<br />A <span className="text-primary">new move.</span></h1>
            <p className="mt-7 max-w-md text-base leading-7 text-muted-foreground sm:text-lg">Your place for live chess. Find your rival, take on a tournament, or watch the next great move.</p>
            <div className="mt-9 flex flex-wrap gap-3"><Button onClick={playAsGuest} disabled={guestLoading} size="lg" className="h-14 rounded-xl px-7 font-semibold shadow-lg shadow-primary/20">{guestLoading ? "Joining…" : "Play as Guest"}<ArrowRight className="ml-3 h-4 w-4" /></Button><Button asChild variant="outline" size="lg" className="h-14 rounded-xl border-border/70 bg-card/40 px-6"><Link to="/register">Create Account</Link></Button></div>
            <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground"><Check className="h-3.5 w-3.5 text-primary" />100% free. No subscriptions. No hidden costs.</div>
          </div>
          <div className="hero-board-wrap" aria-label="Chessboard illustration">
            <div className="preview-player"><span className="preview-avatar">♚</span><div><p className="text-sm font-semibold">A little strategy.</p><p className="text-xs text-muted-foreground">A world of possibilities.</p></div><span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Live chess</span></div>
            <div className="preview-board" aria-hidden="true">{Array.from({ length: 64 }, (_, i) => <div key={i} className={`preview-square ${(Math.floor(i / 8) + i % 8) % 2 ? "preview-dark" : "preview-light"} ${i === 37 ? "preview-selected" : ""}`}><span className={i < 32 ? "preview-black-piece" : "preview-white-piece"}>{pieces[i] || ""}</span>{i % 8 === 0 && <small className="rank-label">{8 - Math.floor(i / 8)}</small>}{i >= 56 && <small className="file-label">{"abcdefgh"[i % 8]}</small>}</div>)}</div>
            <div className="preview-bottom"><span className="flex items-center gap-2 text-sm"><Zap className="h-4 w-4 text-primary" />One board. Endless possibilities.</span><span className="font-mono text-xs text-muted-foreground">YOUR MOVE</span></div>
          </div>
        </section>
        <section id="experience" className="experience-section">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><div className="eyebrow">MORE THAN A CHESSBOARD</div><h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Made for your kind of game.</h2></div><span className="rounded-full border border-border px-4 py-2 text-xs text-muted-foreground">All features. Always free.</span></div>
          <div className="grid gap-4 md:grid-cols-3">{features.map(f => <article key={f.number} className="experience-card"><div className="flex items-center justify-between"><f.icon className="h-6 w-6 text-primary" /><span className="font-mono text-xs text-muted-foreground">/{f.number}</span></div><p className="mt-8 text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">{f.label}</p><h3 className="mt-2 text-xl font-semibold tracking-tight">{f.title}</h3><p className="mt-3 text-sm leading-6 text-muted-foreground">{f.desc}</p></article>)}</div>
        </section>
      </main>
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-border/50 px-6 py-8 text-xs text-muted-foreground"><span className="flex items-center gap-2"><Crown className="h-4 w-4 text-primary" />chess8 · A good move starts here.</span><span>Free to play. Built for the love of chess.</span></footer>
    </div>
  );
}
