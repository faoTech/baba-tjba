"use client";

import {
  createUserSchema,
  formatBrPhoneMask,
  UserRole,
} from "@baba-tjba/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  BirthdayField,
  birthdayPayload,
  EMPTY_BIRTHDAY,
  type BirthdayDraft,
} from "@/components/birthday-field";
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
import { ApiError, apiCreateUser, type CreatedInvite } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/finance-labels";
import { useAuthStore } from "@/stores/auth-store";

const ROLE_OPTIONS = [
  UserRole.ASSOCIADO,
  UserRole.GOLEIRO,
  UserRole.SOCIO_TORCEDOR,
  UserRole.DIRETORIA,
] as const;

const ROLE_ITEMS = ROLE_OPTIONS.map((option) => ({
  value: option as string,
  label: ROLE_LABEL[option] ?? option,
}));

export function CreateUserSheet({
  onCreated,
}: {
  onCreated: (invite: CreatedInvite) => void;
}) {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthday, setBirthday] = useState<BirthdayDraft>(EMPTY_BIRTHDAY);
  const [role, setRole] = useState<UserRole>(UserRole.ASSOCIADO);

  const resetForm = () => {
    setName("");
    setPhone("");
    setBirthday(EMPTY_BIRTHDAY);
    setRole(UserRole.ASSOCIADO);
  };

  const createMutation = useMutation({
    mutationFn: () => {
      const parsed = createUserSchema.safeParse({
        name,
        phone,
        role,
        birthday: birthdayPayload(birthday),
      });
      if (!parsed.success) {
        throw new Error(parsed.error.issues[0]?.message ?? "Dados inválidos");
      }
      return apiCreateUser(accessToken!, parsed.data);
    },
    onSuccess: (created) => {
      onCreated(created);
      resetForm();
      setOpen(false);
      toast.success("Usuário cadastrado. Copie o link e o PIN.");
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Falha ao cadastrar usuário",
      );
    },
  });

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetForm();
      }}
    >
      <SheetTrigger
        render={
          <Button
            type="button"
            className="min-h-11 bg-baba-yellow px-4 font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
          />
        }
      >
        <Plus strokeWidth={3} aria-hidden />
        Novo usuário
      </SheetTrigger>
      <SheetContent
        side="right"
        className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-baba-blue">
            Novo usuário
          </SheetTitle>
          <SheetDescription className="font-medium">
            Cadastre o acesso e envie o convite.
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
            <div className="flex flex-col gap-2">
              <Label htmlFor="novo-nome" className="text-xs font-bold">
                Nome
              </Label>
              <Input
                id="novo-nome"
                className="min-h-11 font-semibold"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Nome completo"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="novo-telefone" className="text-xs font-bold">
                Telefone
              </Label>
              <Input
                id="novo-telefone"
                type="tel"
                inputMode="numeric"
                className="min-h-11 font-semibold"
                value={phone}
                maxLength={16}
                placeholder="(71) 99999-9999"
                onChange={(event) =>
                  setPhone(formatBrPhoneMask(event.target.value))
                }
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="novo-perfil" className="text-xs font-bold">
                Perfil
              </Label>
              <Select
                items={ROLE_ITEMS}
                value={role as string}
                onValueChange={(value) => {
                  if (typeof value === "string") setRole(value as UserRole);
                }}
              >
                <SelectTrigger
                  id="novo-perfil"
                  className="min-h-11 w-full font-semibold"
                >
                  <SelectValue placeholder="Perfil" />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {ROLE_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {role === UserRole.GOLEIRO && (
                <p className="text-xs font-semibold text-muted-foreground">
                  Posição definida automaticamente: Goleiro.
                </p>
              )}
            </div>
            <BirthdayField
              id="novo-aniversario"
              value={birthday}
              onChange={setBirthday}
              triggerClassName="min-h-11 font-semibold"
            />
          </div>
          <SheetFooter className="pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="min-h-11 bg-baba-yellow font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
            >
              {createMutation.isPending ? "Salvando…" : "Cadastrar"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
