"use client";

import { MatchType, UserRole } from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { BaviMatchup } from "@/components/bavi/bavi-teams";
import { GoalkeeperPicker } from "@/components/goalkeeper-picker";
import { TideDayOverview } from "@/components/tide-day-overview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ApiError, apiCreateMatch, apiUserDirectory } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

const MATCH_TYPE_ITEMS: { value: string; label: string }[] = [
  { value: MatchType.REGULAR, label: "Baba" },
  { value: MatchType.BAVI, label: "BaVi" },
];

export function CreateMatchSheet({
  variant,
  baviOnly = false,
}: {
  variant: "nav" | "header";
  baviOnly?: boolean;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [open, setOpen] = useState(false);
  const [matchType, setMatchType] = useState<MatchType>(
    baviOnly ? MatchType.BAVI : MatchType.REGULAR,
  );
  const [startsLocal, setStartsLocal] = useState("");
  // null mantém o título padrão do tipo escolhido.
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const [refereeName, setRefereeName] = useState("");
  const [goalkeeperIds, setGoalkeeperIds] = useState<string[]>([]);
  const directoryQuery = useQuery({
    queryKey: ["users-directory"],
    enabled: open && Boolean(accessToken),
    queryFn: () => apiUserDirectory(accessToken!),
  });
  const goalkeeperOptions = (directoryQuery.data ?? [])
    .filter((user) => user.role === UserRole.GOLEIRO)
    .map((user) => ({ id: user.id, name: user.name }));
  const isBavi = matchType === MatchType.BAVI;
  const defaultTitle = isBavi
    ? `BaVi ${(startsLocal ? new Date(startsLocal) : new Date()).getFullYear()}`
    : "Baba TJBA";
  const title = customTitle?.trim() || defaultTitle;

  const createMutation = useMutation({
    mutationFn: () => {
      if (!startsLocal) throw new Error("Informe data e hora");
      return apiCreateMatch(accessToken!, {
        startsAt: new Date(startsLocal).toISOString(),
        title,
        type: matchType,
        location: "Praia de Piatã",
        refereeName: refereeName.trim() || undefined,
        goalkeeperIds,
      });
    },
    onSuccess: (match) => {
      toast.success(isBavi ? "BaVi criado" : "Partida criada");
      setOpen(false);
      setMatchType(baviOnly ? MatchType.BAVI : MatchType.REGULAR);
      setStartsLocal("");
      setCustomTitle(null);
      setRefereeName("");
      setGoalkeeperIds([]);
      void queryClient.invalidateQueries({ queryKey: ["matches"] });
      void queryClient.invalidateQueries({ queryKey: ["bavi"] });
      router.push(`/partidas/${match.id}`);
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError || error instanceof Error
          ? error.message
          : "Falha ao criar partida",
      );
    },
  });

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {variant === "nav" ? (
        <SheetTrigger
          aria-label="Nova partida"
          className="-mt-5 flex cursor-pointer size-14 items-center justify-center rounded-full border-4 border-white bg-baba-blue text-baba-yellow shadow-lg outline-none transition-transform focus-visible:ring-3 focus-visible:ring-baba-yellow active:scale-95"
        >
          <Plus className="size-7" strokeWidth={3} aria-hidden />
        </SheetTrigger>
      ) : (
        <SheetTrigger
          render={
            <Button
              type="button"
              className={`min-h-11 bg-baba-yellow px-4 font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90 ${baviOnly ? "" : "hidden md:inline-flex"}`}
            />
          }
        >
          <Plus strokeWidth={3} aria-hidden />
          {baviOnly ? "Novo BaVi" : "Nova partida"}
        </SheetTrigger>
      )}
      <SheetContent
        side={variant === "nav" ? "bottom" : "right"}
        className="overflow-y-auto data-[side=bottom]:max-h-[90dvh] data-[side=bottom]:rounded-t-2xl data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-baba-blue">
            {baviOnly ? "Novo BaVi" : "Nova partida"}
          </SheetTitle>
          <SheetDescription className="font-medium">
            Praia de Piatã
          </SheetDescription>
        </SheetHeader>
        <form
          className="flex flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            createMutation.mutate();
          }}
        >
          <div className="flex flex-col gap-4 px-4">
            {!baviOnly && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="match-type" className="text-xs font-bold">
                Tipo
              </Label>
              <Select
                items={MATCH_TYPE_ITEMS}
                value={matchType as string}
                onValueChange={(value) => {
                  if (typeof value === "string") setMatchType(value as MatchType);
                }}
              >
                <SelectTrigger id="match-type" className="min-h-11 w-full font-semibold">
                  <SelectValue placeholder="Tipo" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {MATCH_TYPE_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            )}
            {isBavi && <BaviMatchup compact label={title} />}
            <div className="flex flex-col gap-2">
              <Label htmlFor="match-title" className="text-xs font-bold">
                {isBavi ? "Título do BaVi" : "Título"}
              </Label>
              <Input
                id="match-title"
                className="min-h-11 font-semibold"
                maxLength={160}
                placeholder={defaultTitle}
                value={customTitle ?? defaultTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="match-starts" className="text-xs font-bold">
                Data e hora
              </Label>
              <Input
                id="match-starts"
                type="datetime-local"
                required
                className="min-h-11 font-semibold"
                value={startsLocal}
                onChange={(e) => setStartsLocal(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="match-referee" className="text-xs font-bold">
                Juiz
              </Label>
              <Input
                id="match-referee"
                className="min-h-11 font-semibold"
                maxLength={120}
                placeholder="Nome do juiz"
                value={refereeName}
                onChange={(e) => setRefereeName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label className="text-xs font-bold">Goleiros</Label>
              <p className="text-xs font-medium text-muted-foreground">
                Escolha os goleiros desta partida. O time fica para a escalação.
              </p>
              <GoalkeeperPicker
                options={goalkeeperOptions}
                value={goalkeeperIds}
                onChange={setGoalkeeperIds}
              />
            </div>
            {accessToken && (
              <TideDayOverview token={accessToken} startsLocal={startsLocal} />
            )}
          </div>
          <SheetFooter className="pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className={`min-h-11 font-extrabold ${isBavi ? "bg-[linear-gradient(90deg,#006cb5,#004a85_45%,#151515_55%,#c8101a)] text-white hover:opacity-90" : "bg-baba-yellow text-baba-blue-deep hover:bg-baba-yellow/90"}`}
            >
              {createMutation.isPending
                ? "Criando…"
                : isBavi
                  ? "Criar BaVi"
                  : "Criar partida"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
