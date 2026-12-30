"use client";

import {
  ACCOUNT_ACTION_HINTS_PT,
  AccountActionType,
  createUserSchema,
  formatBrPhoneMask,
  UserRole,
} from "@baba-tjba/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AppShell } from "@/components/app-shell";
import {
  BirthdayField,
  birthdayPayload,
  EMPTY_BIRTHDAY,
  type BirthdayDraft,
} from "@/components/birthday-field";
import { EmptyState } from "@/components/empty-state";
import { LoadingScreen } from "@/components/loading-screen";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
} from "@/components/ui/sheet";
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  ApiError,
  apiApplyAccountAction,
  apiCreateUser,
  apiListAccountActions,
  apiListUsers,
  apiRegenerateInvite,
  type AccountActionType as AccountAction,
  type CreatedInvite,
  type PublicUser,
} from "@/lib/api";
import {
  ACCOUNT_STATUS_LABEL,
  ROLE_LABEL,
  accountStatusClass,
} from "@/lib/finance-labels";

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

const STATUS_LABEL: Record<string, string> = {
  pendente: "Pendente",
  "primeiro acesso": "Primeiro acesso",
  ativo: "Ativo",
};

function statusClass(status: string): string {
  if (status === "ativo") return "bg-emerald-100 text-emerald-900";
  if (status === "primeiro acesso") return "bg-baba-yellow/40 text-baba-blue-deep";
  return "bg-amber-100 text-amber-950";
}

function formatActionDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("pt-BR");
}

const ACTION_LABEL: Record<AccountAction, string> = {
  BAN: "Banir",
  CANCEL: "Cancelar matrícula",
  FREEZE_MEMBERSHIP: "Congelar matrícula",
  REACTIVATE: "Reativar",
};

function canManageAccount(item: PublicUser, currentUserId?: string): boolean {
  return item.role !== UserRole.DIRETORIA && item.id !== currentUserId;
}

function accountIsActive(item: PublicUser): boolean {
  return item.active && (item.accountStatus ?? "ACTIVE") === "ACTIVE";
}

async function copyText(value: string, okMessage: string) {
  await navigator.clipboard.writeText(value);
  toast.success(okMessage);
}

function inviteMessage(invite: CreatedInvite): string {
  return [
    `Olá, ${invite.name}! Seu acesso ao Baba TJBA:`,
    `Link: ${invite.inviteUrl}`,
    `PIN temporário: ${invite.temporaryPin}`,
  ].join("\n");
}

export default function UsuariosPage() {
  const router = useRouter();
  const { ready, accessToken, user } = useRequireAuth();
  const queryClient = useQueryClient();
  const isDiretoria = user?.role === UserRole.DIRETORIA;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [birthday, setBirthday] = useState<BirthdayDraft>(EMPTY_BIRTHDAY);
  const [role, setRole] = useState<UserRole>(UserRole.ASSOCIADO);
  const [query, setQuery] = useState("");
  const [invite, setInvite] = useState<CreatedInvite | null>(null);
  const [actionTarget, setActionTarget] = useState<PublicUser | null>(null);
  const [actionType, setActionType] = useState<AccountAction | null>(null);
  const [justification, setJustification] = useState("");
  const [historyTarget, setHistoryTarget] = useState<PublicUser | null>(null);

  const usersQuery = useQuery({
    queryKey: ["users"],
    enabled: ready && isDiretoria && Boolean(accessToken),
    queryFn: () => apiListUsers(accessToken!),
  });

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
      setInvite(created);
      setName("");
      setPhone("");
      setBirthday(EMPTY_BIRTHDAY);
      setRole(UserRole.ASSOCIADO);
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

  const inviteMutation = useMutation({
    mutationFn: (userId: string) => apiRegenerateInvite(accessToken!, userId),
    onSuccess: (created) => {
      setInvite(created);
      toast.success("Novo link e PIN gerados");
      void queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError ? error.message : "Falha ao gerar convite",
      );
    },
  });

  const historyQuery = useQuery({
    queryKey: ["account-actions", historyTarget?.id],
    enabled: Boolean(accessToken && historyTarget?.id),
    queryFn: () => apiListAccountActions(accessToken!, historyTarget!.id),
  });

  const accountMutation = useMutation({
    mutationFn: () => {
      if (!actionTarget || !actionType) {
        throw new Error("Escolha a ação");
      }
      const reason = justification.trim();
      if (reason.length < 3) {
        throw new Error("Informe a justificativa");
      }
      return apiApplyAccountAction(accessToken!, actionTarget.id, {
        action: actionType,
        justification: reason,
      });
    },
    onSuccess: () => {
      toast.success("Ação registrada");
      setActionTarget(null);
      setActionType(null);
      setJustification("");
      void queryClient.invalidateQueries({ queryKey: ["users"] });
      void queryClient.invalidateQueries({ queryKey: ["account-actions"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-members"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-members-outside"] });
      void queryClient.invalidateQueries({ queryKey: ["finance-summary"] });
    },
    onError: (error) => {
      toast.error(
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : "Falha ao registrar a ação",
      );
    },
  });

  const openAction = (item: PublicUser, action: AccountAction) => {
    setActionTarget(item);
    setActionType(action);
    setJustification("");
  };

  const users = useMemo(() => {
    const list = usersQuery.data ?? [];
    const term = query.trim().toLowerCase();
    if (!term) return list;
    return list.filter((item) => {
      const haystack = `${item.name} ${item.phone} ${ROLE_LABEL[item.role] ?? item.role}`.toLowerCase();
      return haystack.includes(term);
    });
  }, [usersQuery.data, query]);

  if (!ready) {
    return <LoadingScreen variant="plain" />;
  }

  if (!isDiretoria) {
    return (
      <AppShell>
        <PageHeader
          title="Usuários"
          description="Somente a diretoria cadastra novos usuários."
        />
        <Button
          type="button"
          className="mt-6 min-h-11 font-extrabold"
          onClick={() => router.push("/")}
        >
          Voltar ao início
        </Button>
      </AppShell>
    );
  }

  return (
    <AppShell wide>
      <PageHeader
        title="Usuários"
        description="Cadastre o nome, o telefone e o perfil. Depois copie o link e o PIN para enviar."
      />

      <Card className="mt-6 border-2 border-baba-blue/15">
        <CardHeader>
          <CardTitle className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
            Novo usuário
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="novo-nome">Nome</Label>
            <Input
              id="novo-nome"
              className="min-h-11 font-semibold"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nome completo"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="novo-telefone">Telefone</Label>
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
          <div className="space-y-2">
            <Label htmlFor="novo-perfil">Perfil</Label>
            <Select
              items={ROLE_ITEMS}
              value={role as string}
              onValueChange={(value) => {
                if (typeof value === "string") setRole(value as UserRole);
              }}
            >
              <SelectTrigger id="novo-perfil" className="min-h-11 w-full font-semibold">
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
          <Button
            type="button"
            className="min-h-11 self-end font-extrabold md:col-span-2 md:justify-self-end"
            disabled={createMutation.isPending}
            onClick={() => createMutation.mutate()}
          >
            {createMutation.isPending ? "Salvando…" : "Cadastrar"}
          </Button>
        </CardContent>
      </Card>

      {invite && (
        <Card className="mt-4 border-2 border-baba-yellow bg-baba-yellow/15">
          <CardHeader>
            <CardTitle className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
              Convite de {invite.name}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-baba-blue">
                Link
              </p>
              <p className="break-all text-sm font-semibold">{invite.inviteUrl}</p>
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-baba-blue">
                PIN temporário
              </p>
              <p className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-baba-blue">
                {invite.temporaryPin}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 font-extrabold"
                onClick={() =>
                  void copyText(invite.inviteUrl, "Link copiado")
                }
              >
                <Copy />
                Copiar link
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 font-extrabold"
                onClick={() =>
                  void copyText(invite.temporaryPin, "PIN copiado")
                }
              >
                <Copy />
                Copiar PIN
              </Button>
              <Button
                type="button"
                className="min-h-11 font-extrabold"
                onClick={() =>
                  void copyText(
                    inviteMessage(invite),
                    "Mensagem copiada para o WhatsApp",
                  )
                }
              >
                <Copy />
                Copiar mensagem
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <section className="mt-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-baba-blue">
            Cadastrados
          </h2>
          <Input
            className="min-h-11 font-semibold md:max-w-xs"
            placeholder="Buscar por nome ou telefone"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        {usersQuery.isLoading ? (
          <p className="mt-4 text-sm font-semibold">Carregando usuários…</p>
        ) : users.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="Nenhum usuário encontrado"
              description="Cadastre o primeiro acesso ou ajuste a busca."
            />
          </div>
        ) : (
          <>
            <div className="mt-4 grid gap-3 lg:hidden">
              {users.map((item) => (
                <UserCard
                  key={item.id}
                  user={item}
                  currentUserId={user?.id}
                  pending={inviteMutation.isPending}
                  onRegenerate={() => inviteMutation.mutate(item.id)}
                  onAction={(action) => openAction(item, action)}
                  onHistory={() => setHistoryTarget(item)}
                />
              ))}
            </div>

            <div className="mt-4 hidden overflow-x-auto rounded-xl bg-card ring-1 ring-baba-blue/15 lg:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-secondary text-xs font-extrabold uppercase tracking-wide text-baba-blue">
                  <tr>
                    <th className="px-4 py-3">Nome</th>
                    <th className="px-4 py-3">Telefone</th>
                    <th className="px-4 py-3">Perfil</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((item) => (
                    <tr key={item.id} className="border-t border-baba-blue/10">
                      <td className="px-4 py-3 font-extrabold">{item.name}</td>
                      <td className="px-4 py-3 font-semibold">
                        {formatBrPhoneMask(item.phone)}
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        {ROLE_LABEL[item.role] ?? item.role}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          {!accountIsActive(item) ? (
                            <Badge
                              className={accountStatusClass(
                                item.accountStatus ?? "ACTIVE",
                              )}
                            >
                              {ACCOUNT_STATUS_LABEL[item.accountStatus] ??
                                item.accountStatus}
                            </Badge>
                          ) : (
                            <Badge className={statusClass(item.inviteStatus)}>
                              {STATUS_LABEL[item.inviteStatus] ??
                                item.inviteStatus}
                            </Badge>
                          )}
                          {!accountIsActive(item) && item.accountStatusReason && (
                            <p className="max-w-xs text-xs font-medium text-muted-foreground">
                              {item.accountStatusReason}
                            </p>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-2">
                          {accountIsActive(item) &&
                            item.inviteStatus !== "ativo" && (
                              <Button
                                type="button"
                                variant="outline"
                                className="min-h-11 cursor-pointer font-extrabold"
                                disabled={inviteMutation.isPending}
                                onClick={() => inviteMutation.mutate(item.id)}
                              >
                                Gerar novo link
                              </Button>
                            )}
                          <AccountActions
                            user={item}
                            currentUserId={user?.id}
                            onAction={(action) => openAction(item, action)}
                            onHistory={() => setHistoryTarget(item)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <Sheet
        open={Boolean(actionTarget && actionType)}
        onOpenChange={(open) => {
          if (!open) {
            setActionTarget(null);
            setActionType(null);
            setJustification("");
          }
        }}
      >
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>
              {actionType ? ACTION_LABEL[actionType] : "Ação"}
              {actionTarget ? ` · ${actionTarget.name}` : ""}
            </SheetTitle>
            <SheetDescription>
              {actionType
                ? ACCOUNT_ACTION_HINTS_PT[actionType as AccountActionType]
                : "Informe a justificativa."}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-2 px-4">
            <Label htmlFor="justificativa-conta">Justificativa</Label>
            <textarea
              id="justificativa-conta"
              className="min-h-28 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm font-semibold outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              value={justification}
              onChange={(event) => setJustification(event.target.value)}
              placeholder="Descreva o motivo"
            />
          </div>
          <SheetFooter>
            <Button
              type="button"
              className="min-h-11 cursor-pointer font-extrabold"
              disabled={accountMutation.isPending}
              onClick={() => accountMutation.mutate()}
            >
              {accountMutation.isPending ? "Salvando…" : "Confirmar"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet
        open={Boolean(historyTarget)}
        onOpenChange={(open) => {
          if (!open) setHistoryTarget(null);
        }}
      >
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>
              Histórico{historyTarget ? ` · ${historyTarget.name}` : ""}
            </SheetTitle>
            <SheetDescription>
              Ações da diretoria, da mais recente para a mais antiga.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-3 px-4 pb-4">
            {historyQuery.isLoading ? (
              <p className="text-sm font-semibold">Carregando histórico…</p>
            ) : (historyQuery.data ?? []).length === 0 ? (
              <p className="text-sm font-semibold text-muted-foreground">
                Nenhuma ação registrada.
              </p>
            ) : (
              (historyQuery.data ?? []).map((row) => (
                <div
                  key={row.id}
                  className="rounded-xl bg-muted px-3 py-3 text-sm"
                >
                  <p className="font-extrabold">
                    {ACTION_LABEL[row.action] ?? row.action}
                  </p>
                  <p className="mt-1 font-medium">{row.justification}</p>
                  <p className="mt-1 text-xs font-semibold text-muted-foreground">
                    {row.actorName ?? "Diretoria"} ·{" "}
                    {formatActionDate(row.createdAt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>
    </AppShell>
  );
}

function AccountActions({
  user,
  currentUserId,
  onAction,
  onHistory,
}: {
  user: PublicUser;
  currentUserId?: string;
  onAction: (action: AccountAction) => void;
  onHistory: () => void;
}) {
  if (user.role === UserRole.DIRETORIA) return null;
  return (
    <>
      {canManageAccount(user, currentUserId) && accountIsActive(user) && (
        <>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 cursor-pointer font-extrabold"
            onClick={() => onAction("BAN")}
          >
            Banir
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 cursor-pointer font-extrabold"
            onClick={() => onAction("CANCEL")}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 cursor-pointer font-extrabold"
            onClick={() => onAction("FREEZE_MEMBERSHIP")}
          >
            Congelar
          </Button>
        </>
      )}
      {canManageAccount(user, currentUserId) && !accountIsActive(user) && (
        <Button
          type="button"
          className="min-h-11 cursor-pointer font-extrabold"
          onClick={() => onAction("REACTIVATE")}
        >
          Reativar
        </Button>
      )}
      <Button
        type="button"
        variant="outline"
        className="min-h-11 cursor-pointer font-extrabold"
        onClick={onHistory}
      >
        Histórico
      </Button>
    </>
  );
}

function UserCard({
  user,
  currentUserId,
  pending,
  onRegenerate,
  onAction,
  onHistory,
}: {
  user: PublicUser;
  currentUserId?: string;
  pending: boolean;
  onRegenerate: () => void;
  onAction: (action: AccountAction) => void;
  onHistory: () => void;
}) {
  return (
    <Card className="border-2 border-baba-blue/10">
      <CardContent className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-extrabold text-baba-ink">{user.name}</p>
            <p className="text-xs font-semibold text-muted-foreground">
              {ROLE_LABEL[user.role] ?? user.role}
            </p>
            <p className="mt-1 text-sm font-semibold">
              {formatBrPhoneMask(user.phone)}
            </p>
            {!accountIsActive(user) && user.accountStatusReason && (
              <p className="mt-2 text-xs font-medium text-muted-foreground">
                {user.accountStatusReason}
                {user.accountStatusChangedAt
                  ? ` · ${formatActionDate(user.accountStatusChangedAt)}`
                  : ""}
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-2">
            {!accountIsActive(user) ? (
              <Badge
                className={accountStatusClass(user.accountStatus ?? "ACTIVE")}
              >
                {ACCOUNT_STATUS_LABEL[user.accountStatus] ?? user.accountStatus}
              </Badge>
            ) : (
              <Badge className={statusClass(user.inviteStatus)}>
                {STATUS_LABEL[user.inviteStatus] ?? user.inviteStatus}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {accountIsActive(user) && user.inviteStatus !== "ativo" && (
            <Button
              type="button"
              className="min-h-11 cursor-pointer font-extrabold"
              disabled={pending}
              onClick={onRegenerate}
            >
              Gerar novo link
            </Button>
          )}
          <AccountActions
            user={user}
            currentUserId={currentUserId}
            onAction={onAction}
            onHistory={onHistory}
          />
        </div>
      </CardContent>
    </Card>
  );
}
