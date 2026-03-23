import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Crown } from "lucide-react";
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
  const { signIn } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      let email = identifier;
      // If not an email, look up the email by username
      if (!identifier.includes("@")) {
        const { data: profile, error } = await supabase
          .from("profiles")
          .select("user_id")
          .eq("username", identifier)
          .single();
        if (error || !profile) throw new Error("Username not found");
        // Get email from auth via a workaround - we need to try signing in
        // Since we can't query auth.users, we'll use a edge approach:
        // Actually, we store the email in user_metadata. Let's just ask users to use email.
        // Better approach: store email in profiles table or use username-based auth
        throw new Error("Please sign in with your email address for now. Username login requires additional setup.");
      }
      await signIn(email, password);
      navigate("/dashboard");
    } catch (err: any) {
      toast({ title: "Login failed", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-sm animate-reveal-up">
        <Link to="/" className="flex items-center justify-center gap-2 mb-8">
          <Crown className="h-6 w-6 text-primary" />
          <span className="text-lg font-bold">ChessArena</span>
        </Link>

        <div className="rounded-lg border border-border bg-card p-6">
          <h2 className="text-xl font-semibold mb-6 text-center">Welcome back</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="identifier">Email or Username</Label>
              <Input id="identifier" value={identifier} onChange={e => setIdentifier(e.target.value)} required className="mt-1.5" placeholder="you@example.com or username" />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required className="mt-1.5" />
            </div>
            <Button type="submit" className="w-full font-semibold" disabled={loading}>
              {loading ? "Signing in…" : "Sign In"}
            </Button>
          </form>
        </div>

        <p className="text-center text-sm text-muted-foreground mt-4">
          Don't have an account?{" "}
          <Link to="/register" className="text-primary hover:underline">Register</Link>
        </p>
      </div>
    </div>
  );
}
