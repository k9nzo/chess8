import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Crown, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

export default function Login() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const { signIn } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let email = identifier;
      if (!identifier.includes("@")) {
        const { data, error } = await supabase.rpc("get_email_by_username", {
          lookup_username: identifier,
        });
        if (error || !data) throw new Error("Username not found");
        email = data as string;
      }
      await signIn(email, password);
      navigate("/dashboard");
    } catch (err: any) {
      toast({ title: "Login failed", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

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
    <div className="min-h-screen bg-background flex flex-col px-6">
      <div className="pt-5 pl-1">
        <Link to="/" className="flex items-center gap-2 w-fit hover:opacity-80 transition-opacity">
          <Crown className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold">chess8</span>
        </Link>
      </div>

      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-sm animate-reveal-up">
          <div className="rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl p-6 shadow-lg">
            <h2 className="text-xl font-semibold mb-6 text-center">Welcome back</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="identifier">Email or Username</Label>
                <Input id="identifier" value={identifier} onChange={e => setIdentifier(e.target.value)} required className="mt-1.5 rounded-xl" placeholder="you@example.com or username" />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required className="mt-1.5 rounded-xl" />
              </div>
              <Button type="submit" className="w-full font-semibold rounded-xl" disabled={loading}>
                {loading ? "Signing in…" : "Sign In"}
              </Button>
            </form>

            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border/50" /></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-card px-2 text-muted-foreground">or</span></div>
            </div>

            <Button
              variant="outline"
              className="w-full font-semibold rounded-xl gap-2"
              onClick={playAsGuest}
              disabled={guestLoading}
            >
              <Zap className="h-4 w-4" />
              {guestLoading ? "Joining…" : "Play as Guest"}
            </Button>

            <div className="text-center mt-3">
              <Link to="/forgot-password" className="text-sm text-primary hover:underline">
                Forgot password?
              </Link>
            </div>
          </div>

          <p className="text-center text-sm text-muted-foreground mt-4">
            Don't have an account?{" "}
            <Link to="/register" className="text-primary hover:underline">Register</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
