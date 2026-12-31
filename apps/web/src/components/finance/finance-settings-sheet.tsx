"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Settings } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  ApiError,
  apiFinanceSettings,
  apiUpdateFinanceSettings,
} from "@/lib/api";
import { centsToInput, inputToCents } from "@/lib/money";
import { useAuthStore } from "@/stores/auth-store";

export function FinanceSettingsSheet() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [open, setOpen] = useState(false);
  const [memberFeeInput, setMemberFeeInput] = useState("");
  const [guestFeeInput, setGuestFeeInput] = useState("");

  const settingsQuery = useQuery({
    queryKey: ["finance-settings"],
    enabled: open && Boolean(accessToken),
    queryFn: () => apiFinanceSettings(accessToken!),
  });

  useEffect(() => {
    const settings = settingsQuery.data;
    if (!open || !settings) return;
    setMemberFeeInput(centsToInput(settings.memberFeeCents));
    setGuestFeeInput(centsToInput(settings.guestFeeCents));
  }, [open, settingsQuery.data]);

  const settingsMutation = useMutation({
    mutationFn: () => {
      const memberFeeCents = inputToCents(memberFeeInput);
      const guestFeeCents = inputToCents(guestFeeInput);
      if (memberFeeCents == null || guestFeeCents == null) {
        throw new Error("Informe os dois valores padrão.");
      }
      return apiUpdateFinanceSettings(accessToken!, {
        memberFeeCents,
        guestFeeCents,
      });
    },
    onSuccess: () => {
      toast.success("Valores padrão atualizados");
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["finance-settings"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-summary"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-members"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-members-outside"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-guest-fees"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-member"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-me"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Falha ao salvar valores",
      );
    },
  });

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            type="button"
            className="min-h-11 bg-baba-yellow px-4 font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
          />
        }
      >
        <Settings strokeWidth={3} aria-hidden />
        Configurações
      </SheetTrigger>
      <SheetContent
        side="right"
        className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-baba-blue">
            Configurações
          </SheetTitle>
          <SheetDescription className="font-medium">
            Valores padrão
          </SheetDescription>
        </SheetHeader>
        <form
          className="flex flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            settingsMutation.mutate();
          }}
        >
          <div className="flex flex-col gap-4 px-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="member-fee" className="text-xs font-bold">
                Mensalidade (R$)
              </Label>
              <Input
                id="member-fee"
                inputMode="decimal"
                className="min-h-11 font-semibold"
                value={memberFeeInput}
                onChange={(event) => setMemberFeeInput(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="guest-fee" className="text-xs font-bold">
                Convidado (R$)
              </Label>
              <Input
                id="guest-fee"
                inputMode="decimal"
                className="min-h-11 font-semibold"
                value={guestFeeInput}
                onChange={(event) => setGuestFeeInput(event.target.value)}
              />
            </div>
          </div>
          <SheetFooter className="pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              type="submit"
              disabled={settingsMutation.isPending || settingsQuery.isLoading}
              className="min-h-11 bg-baba-yellow font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
            >
              {settingsMutation.isPending ? "Salvando…" : "Salvar"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
