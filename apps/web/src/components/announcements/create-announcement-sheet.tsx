"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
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
import { ApiError, apiCreateAnnouncement } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

const TITLE_MIN = 3;
const TITLE_MAX = 160;
const BODY_MIN = 3;

export function CreateAnnouncementSheet() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const resetForm = () => {
    setTitle("");
    setBody("");
  };

  const titleValue = title.trim();
  const bodyValue = body.trim();
  const canPublish =
    titleValue.length >= TITLE_MIN &&
    titleValue.length <= TITLE_MAX &&
    bodyValue.length >= BODY_MIN;

  const createMutation = useMutation({
    mutationFn: () =>
      apiCreateAnnouncement(accessToken!, {
        title: titleValue,
        body: bodyValue,
        publish: true,
      }),
    onSuccess: () => {
      toast.success("Comunicado publicado");
      resetForm();
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["announcements"] });
      void queryClient.invalidateQueries({ queryKey: ["unread-count"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error) =>
      toast.error(
        error instanceof ApiError ? error.message : "Falha ao publicar",
      ),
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
        Novo comunicado
      </SheetTrigger>
      <SheetContent
        side="right"
        className="overflow-y-auto data-[side=right]:w-full data-[side=right]:sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-baba-blue">
            Novo comunicado
          </SheetTitle>
          <SheetDescription className="font-medium">
            O aviso entra no app e notifica o grupo.
          </SheetDescription>
        </SheetHeader>
        <form
          className="flex flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            if (!canPublish || createMutation.isPending) return;
            createMutation.mutate();
          }}
        >
          <div className="flex flex-col gap-4 px-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="comunicado-titulo" className="text-xs font-bold">
                Título
              </Label>
              <Input
                id="comunicado-titulo"
                className="min-h-11 font-semibold"
                value={title}
                maxLength={TITLE_MAX}
                placeholder="Título do aviso"
                onChange={(event) => setTitle(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="comunicado-mensagem" className="text-xs font-bold">
                Mensagem
              </Label>
              <textarea
                id="comunicado-mensagem"
                className="min-h-32 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm font-semibold outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                rows={6}
                value={body}
                placeholder="Texto do comunicado"
                onChange={(event) => setBody(event.target.value)}
              />
            </div>
          </div>
          <SheetFooter className="pb-[max(1rem,env(safe-area-inset-bottom))]">
            <Button
              type="submit"
              disabled={!canPublish || createMutation.isPending}
              className="min-h-11 bg-baba-yellow font-extrabold text-baba-blue-deep hover:bg-baba-yellow/90"
            >
              {createMutation.isPending ? "Publicando…" : "Publicar"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}
