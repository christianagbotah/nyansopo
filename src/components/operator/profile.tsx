"use client";
/* ── Wave 145 · Operator profile & security ────────────────────────────────
 * The operator's own account page: update contact details (name, phone,
 * title) and rotate the password (current password verified server-side,
 * scrypt-hashed). Session metadata (role, last sign-in, member since)
 * rounds it out. Backed by /api/platform/profile.
 * ──────────────────────────────────────────────────────────────────────── */
import { useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { useStore } from "@/lib/store";
import { toast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { CalendarClock, CheckCircle2, KeyRound, Loader2, Mail, Save, ShieldCheck, UserCog } from "lucide-react";
import { initials, relTime } from "./data";

type OperatorProfile = {
  id: string; email: string; fullName: string; phone: string | null;
  title: string | null; role: string; lastLoginAt: string | null; createdAt: string;
};

export function OperatorProfile() {
  const session = useStore((s) => s.session);
  const setSession = useStore((s) => s.setSession);
  const [profile, setProfile] = useState<OperatorProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  // profile form
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [title, setTitle] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileDirty, setProfileDirty] = useState(false);

  // password form
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    apiGet<{ profile: OperatorProfile }>("/api/platform/profile")
      .then(({ profile: p }) => {
        setProfile(p);
        setFullName(p.fullName);
        setPhone(p.phone ?? "");
        setTitle(p.title ?? "");
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  const saveProfile = async () => {
    setSavingProfile(true);
    try {
      const res = await apiPost<{ profile: OperatorProfile }>("/api/platform/profile", {
        action: "profile.update",
        fullName: fullName.trim(),
        phone: phone.trim(),
        title: title.trim(),
      });
      setProfile(res.profile);
      setProfileDirty(false);
      // keep the client session label in sync so the header greets the new name
      if (session) setSession({ ...session, fullName: res.profile.fullName, phone: res.profile.phone, title: res.profile.title });
      toast({ title: "Profile updated", description: "Your operator details were saved." });
    } catch (e) {
      toast({ title: "Could not save", description: e instanceof Error ? e.message : String(e), variant: "destructive" });
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async () => {
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords do not match", description: "Re-type the new password in both boxes.", variant: "destructive" });
      return;
    }
    setSavingPassword(true);
    try {
      await apiPost("/api/platform/profile", {
        action: "password.change",
        currentPassword,
        newPassword,
      });
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      toast({ title: "Password changed", description: "Use the new password at your next sign-in." });
    } catch (e) {
      toast({ title: "Could not change password", description: e instanceof Error ? e.message : String(e), variant: "destructive" });
    } finally {
      setSavingPassword(false);
    }
  };

  if (error) {
    return (
      <div role="alert" className="mx-auto max-w-md rounded-xl border border-destructive/40 bg-destructive/10 p-6 text-center">
        <div className="font-semibold">Could not load your profile</div>
        <p className="text-sm text-muted-foreground mt-1">{error}</p>
      </div>
    );
  }
  if (!profile) {
    return <div className="grid place-items-center py-24 text-muted-foreground" role="status"><div className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" /> Loading your account…</div></div>;
  }

  const pwValid = currentPassword.length > 0 && newPassword.length >= 8 && newPassword === confirmPassword && newPassword !== currentPassword;
  const strong = newPassword.length >= 12 || /[A-Z]/.test(newPassword) && /[a-z]/.test(newPassword) && /\d/.test(newPassword) && newPassword.length >= 8;

  return (
    <div className="grid lg:grid-cols-3 gap-5 items-start max-w-5xl">
      {/* identity */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><UserCog className="size-4 text-primary" /> Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="grid place-items-center size-14 rounded-2xl bg-primary text-primary-foreground text-lg font-bold">{initials(profile.fullName)}</span>
            <div className="min-w-0">
              <div className="font-semibold truncate">{profile.fullName}</div>
              <div className="text-xs text-muted-foreground truncate">{profile.title || "Platform operator"}</div>
              <Badge className="mt-1.5 bg-[#0e5f3f] hover:bg-[#0e5f3f] gap-1"><ShieldCheck className="size-3" /> SYSTEM_ADMIN</Badge>
            </div>
          </div>
          <Separator />
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center gap-2.5"><Mail className="size-4 text-muted-foreground" /><span className="truncate">{profile.email}</span></div>
            <div className="flex items-center gap-2.5"><CalendarClock className="size-4 text-muted-foreground" /> last sign-in {relTime(profile.lastLoginAt)}</div>
            <div className="flex items-center gap-2.5"><CheckCircle2 className="size-4 text-muted-foreground" /> operator since {new Date(profile.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</div>
          </div>
        </CardContent>
      </Card>

      {/* update profile */}
      <Card className="lg:col-span-2">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Update profile</CardTitle>
          <CardDescription>How the console greets you and how schools see you in the money trail (payments record your name).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pr-name">Full name</Label>
              <Input id="pr-name" value={fullName} onChange={(e) => { setFullName(e.target.value); setProfileDirty(true); }} placeholder="e.g. Ama Serwaa Osei" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pr-phone">Phone</Label>
              <Input id="pr-phone" value={phone} onChange={(e) => { setPhone(e.target.value); setProfileDirty(true); }} placeholder="+233 24 000 0000" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="pr-title">Title <span className="text-muted-foreground font-normal">(shows under your name)</span></Label>
              <Input id="pr-title" value={title} onChange={(e) => { setTitle(e.target.value); setProfileDirty(true); }} placeholder="e.g. Platform Operations — Lightworld" />
            </div>
          </div>
          <div className="flex justify-end">
            <Button className="gap-1.5" disabled={!profileDirty || fullName.trim().length < 3 || savingProfile} onClick={saveProfile}>
              {savingProfile ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
              {savingProfile ? "Saving…" : "Save profile"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* change password */}
      <Card className="lg:col-span-3">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><KeyRound className="size-4 text-primary" /> Change password</CardTitle>
          <CardDescription>Your current password is verified before the new one is accepted. Live sessions stay signed in.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-3 gap-3 max-w-3xl">
            <div className="space-y-1.5">
              <Label htmlFor="pw-current">Current password</Label>
              <Input id="pw-current" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw-new">New password</Label>
              <Input id="pw-new" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" />
              {newPassword && (
                <div className="flex items-center gap-1.5 text-xs" aria-live="polite">
                  {strong ? (
                    <><CheckCircle2 className="size-3.5 text-emerald-600" /><span className="text-emerald-600">strong password</span></>
                  ) : (
                    <span className="text-amber-600">mix letters &amp; numbers, 8+ characters</span>
                  )}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw-confirm">Confirm new password</Label>
              <Input id="pw-confirm" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
              {confirmPassword && confirmPassword !== newPassword && <div className="text-xs text-destructive">does not match yet</div>}
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button className="gap-1.5" disabled={!pwValid || savingPassword} onClick={changePassword}>
              {savingPassword ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
              {savingPassword ? "Changing…" : "Change password"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
