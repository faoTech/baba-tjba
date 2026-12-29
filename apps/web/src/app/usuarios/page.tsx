"use client";

import {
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
import { useRequireAuth } from "@/hooks/use-require-auth";
import {
  ApiError,
  apiCreateUser,
  apiListUsers,
  apiRegenerateInvite,
  type CreatedInvite,
  type PublicUser,
} from "@/lib/api";
import { ROLE_LABEL } from "@/lib/finance-labels";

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
                  pending={inviteMutation.isPending}
                  onRegenerate={() => inviteMutation.mutate(item.id)}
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
                        <Badge className={statusClass(item.inviteStatus)}>
                          {STATUS_LABEL[item.inviteStatus] ?? item.inviteStatus}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {item.inviteStatus !== "ativo" ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="min-h-11 font-extrabold"
                            disabled={inviteMutation.isPending}
                            onClick={() => inviteMutation.mutate(item.id)}
                          >
                            Gerar novo link
                          </Button>
                        ) : (
                          <span className="text-xs font-semibold text-muted-foreground">
                            —
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </AppShell>
  );
}

function UserCard({
  user,
  pending,
  onRegenerate,
}: {
  user: PublicUser;
  pending: boolean;
  onRegenerate: () => void;
}) {
  return (
    <Card className="border-2 border-baba-blue/10">
      <CardContent className="flex items-start justify-between gap-3">
        <div>
          <p className="font-extrabold text-baba-ink">{user.name}</p>
          <p className="text-xs font-semibold text-muted-foreground">
            {ROLE_LABEL[user.role] ?? user.role}
          </p>
          <p className="mt-1 text-sm font-semibold">
            {formatBrPhoneMask(user.phone)}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <Badge className={statusClass(user.inviteStatus)}>
            {STATUS_LABEL[user.inviteStatus] ?? user.inviteStatus}
          </Badge>
          {user.inviteStatus !== "ativo" && (
            <Button
              type="button"
              className="min-h-11 font-extrabold"
              disabled={pending}
              onClick={onRegenerate}
            >
              Gerar novo link
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
