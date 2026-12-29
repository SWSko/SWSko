import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRoundIcon, Loader2Icon, MailIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { userError } from "@/lib/user-errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DELETE_CONFIRM_WORD, deleteMyAccount } from "@/lib/account.functions";

const MIN_PASSWORD = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Prihlasovacie údaje: zmena hesla a e-mailu. */
export function LoginSettings() {
  const [email, setEmail] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [busy, setBusy] = useState<"email" | "password" | null>(null);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? ""));
  }, []);

  const changePassword = async () => {
    if (password.length < MIN_PASSWORD) {
      toast.error(`Heslo musí mať aspoň ${MIN_PASSWORD} znakov.`);
      return;
    }
    if (password !== password2) {
      toast.error("Heslá sa nezhodujú.");
      return;
    }
    setBusy("password");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(null);
    if (error) {
      const msg = error.message;
      toast.error(
        /reauth|recent/i.test(msg)
          ? "Z bezpečnostných dôvodov sa odhlás, znova prihlás a zmeň heslo hneď potom."
          : /same|different/i.test(msg)
            ? "Nové heslo musí byť iné ako doterajšie."
            : "Heslo sa nepodarilo zmeniť.",
      );
      return;
    }
    setPassword("");
    setPassword2("");
    toast.success("Heslo bolo zmenené.");
  };

  const changeEmail = async () => {
    const next = newEmail.trim();
    if (!EMAIL_RE.test(next)) {
      toast.error("Zadaj platný e-mail.");
      return;
    }
    if (next.toLowerCase() === email.toLowerCase()) {
      toast.error("Toto je tvoj súčasný e-mail.");
      return;
    }
    setBusy("email");
    const { error } = await supabase.auth.updateUser(
      { email: next },
      { emailRedirectTo: `${window.location.origin}/profil?tab=ucet` },
    );
    setBusy(null);
    if (error) {
      toast.error(
        /registered|exists/i.test(error.message)
          ? "Tento e-mail už používa iný účet."
          : "E-mail sa nepodarilo zmeniť.",
      );
      return;
    }
    setNewEmail("");
    toast.success(
      "Na nový e-mail sme poslali odkaz na potvrdenie. Zmena platí až po jeho otvorení.",
      {
        duration: 8000,
      },
    );
  };

  return (
    <Card className="border-border bg-surface">
      <CardHeader>
        <CardTitle className="text-xl text-foreground">Prihlasovanie</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="acc-email">E-mail</Label>
          <p className="text-xs text-muted-foreground">
            Súčasný: <span className="font-medium text-foreground">{email || "…"}</span>
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id="acc-email"
              type="email"
              autoComplete="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="novy@email.sk"
              className="bg-background"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => void changeEmail()}
              disabled={busy !== null || !newEmail}
            >
              {busy === "email" ? (
                <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <MailIcon className="mr-2 h-4 w-4" />
              )}
              Zmeniť e-mail
            </Button>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="acc-pass">Nové heslo</Label>
          <Input
            id="acc-pass"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={`Aspoň ${MIN_PASSWORD} znakov`}
            className="bg-background"
          />
          <Input
            id="acc-pass2"
            type="password"
            autoComplete="new-password"
            aria-label="Nové heslo znova"
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
            placeholder="Nové heslo znova"
            className="bg-background"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => void changePassword()}
            disabled={busy !== null || !password}
          >
            {busy === "password" ? (
              <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <KeyRoundIcon className="mr-2 h-4 w-4" />
            )}
            Zmeniť heslo
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/** Zmazanie účtu (GDPR) s potvrdením napísaním slova. */
export function DeleteAccount({ isStaff }: { isStaff: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const remove = useServerFn(deleteMyAccount);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (confirm.trim() !== DELETE_CONFIRM_WORD) return;
    setBusy(true);
    try {
      await remove({ data: { confirm: DELETE_CONFIRM_WORD } });
      await queryClient.cancelQueries();
      queryClient.clear();
      await supabase.auth.signOut().catch(() => {});
      toast.success("Účet bol zmazaný. Ďakujeme, že si bol s nami.");
      await router.navigate({ to: "/", replace: true });
    } catch (err) {
      toast.error(userError(err, "Účet sa nepodarilo zmazať."));
      setBusy(false);
    }
  };

  return (
    <Card className="border-destructive/40 bg-surface">
      <CardHeader>
        <CardTitle className="text-xl text-foreground">Zmazanie účtu</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Zmaže sa tvoj profil, okres, obľúbené miesta, nastavenia a všetky zariadenia s
          upozorneniami. Tvoje hlásenia počasia ostanú na mape bez tvojho mena. Zmazanie sa nedá
          vrátiť.
        </p>
        {isStaff ? (
          <p className="text-sm text-muted-foreground">
            Účet admina alebo moderátora sa tu zmazať nedá – napíš na info@swsko.sk.
          </p>
        ) : !open ? (
          <Button
            type="button"
            variant="outline"
            className="border-destructive/60 text-destructive hover:bg-destructive/10"
            onClick={() => setOpen(true)}
          >
            <Trash2Icon className="mr-2 h-4 w-4" />
            Zmazať účet
          </Button>
        ) : (
          <div className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3">
            <Label htmlFor="acc-delete">
              Na potvrdenie napíš <span className="font-mono font-bold">{DELETE_CONFIRM_WORD}</span>
            </Label>
            <Input
              id="acc-delete"
              autoComplete="off"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="bg-background"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="destructive"
                disabled={busy || confirm.trim() !== DELETE_CONFIRM_WORD}
                onClick={() => void run()}
              >
                {busy ? (
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Trash2Icon className="mr-2 h-4 w-4" />
                )}
                Natrvalo zmazať účet
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setOpen(false);
                  setConfirm("");
                }}
              >
                Zrušiť
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
