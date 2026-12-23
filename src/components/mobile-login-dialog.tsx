import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Smartphone } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MOBILE_CODE_MAX, MOBILE_CODE_MIN } from "@/lib/access";
import { getMobileLogin, setMobileLogin } from "@/lib/mobile-access.functions";

const key = ["mobile-login"];

/** Where the owner creates the phone account and sets or replaces its password. */
export function MobileLoginDialog({ trigger }: { trigger?: ReactNode } = {}) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const qc = useQueryClient();
  const load = useServerFn(getMobileLogin);
  const save = useServerFn(setMobileLogin);
  const status = useQuery({ queryKey: key, queryFn: () => load(), enabled: open });
  const mutation = useMutation({
    mutationFn: (value: string) => save({ data: { password: value } }),
    onSuccess: (result) => {
      toast.success(result.created ? "Mobil-login er oprettet." : "Koden er skiftet.");
      setPassword("");
      setOpen(false);
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Mobil-login kunne ikke gemmes."),
  });
  const tooShort = password.length < MOBILE_CODE_MIN;

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setPassword(""); }}>
      <DialogTrigger asChild>
        {trigger ?? (
          <button className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-muted-foreground hover:bg-[var(--brand-50)] hover:text-[var(--brand-900)] transition-colors">
            <Smartphone className="h-4 w-4" />
            Mobil-login
          </button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Mobil-login</DialogTitle>
          <DialogDescription>
            Et login, der kun giver adgang til mobilsiden. Koden skal kun tastes én gang på telefonen.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => { e.preventDefault(); if (!tooShort) mutation.mutate(password); }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="mobile-login-username">Brugernavn</Label>
            <Input id="mobile-login-username" value={status.data?.username ?? "kristian"} readOnly />
            <p className="text-xs text-muted-foreground">
              {status.isPending ? "Henter…" : status.isError ? "Status kunne ikke hentes." : status.data.exists ? "Login er oprettet. Skriv en ny kode for at skifte den." : "Ikke oprettet endnu. Vælg en kode for at oprette det."}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mobile-login-password">{status.data?.exists ? "Ny kode" : "Kode"}</Label>
            <Input id="mobile-login-password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={MOBILE_CODE_MAX} />
            <p className="text-xs text-muted-foreground">Mindst {MOBILE_CODE_MIN} tegn. Koden vises ikke igen, når den er gemt.</p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={tooShort || mutation.isPending}>
              {mutation.isPending ? "Gemmer…" : status.data?.exists ? "Skift kode" : "Opret login"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
