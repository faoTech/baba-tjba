"use client";

import { FeeStatus } from "@baba-tjba/shared";
import { useEffect, useState } from "react";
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
} from "@/components/ui/sheet";
import {
  centsToInput,
  inputToCents,
  toDateInputValue,
} from "@/lib/money";

export type FeePaymentValues = {
  status: "PAID" | "PENDING" | "OVERDUE";
  amountCents?: number;
  paidAt?: string;
  notes?: string;
};

type FeePaymentSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  defaultAmountCents: number | null;
  initialStatus?: "PAID" | "PENDING" | "OVERDUE";
  initialAmountCents?: number | null;
  initialPaidAt?: string | null;
  initialNotes?: string | null;
  pending?: boolean;
  onSubmit: (values: FeePaymentValues) => void;
};

export function FeePaymentSheet({
  open,
  onOpenChange,
  title,
  description,
  defaultAmountCents,
  initialStatus = "PAID",
  initialAmountCents,
  initialPaidAt,
  initialNotes,
  pending,
  onSubmit,
}: FeePaymentSheetProps) {
  const [side, setSide] = useState<"bottom" | "right">("bottom");
  const [status, setStatus] = useState<"PAID" | "PENDING" | "OVERDUE">(
    initialStatus,
  );
  const [amount, setAmount] = useState("");
  const [paidAt, setPaidAt] = useState(toDateInputValue());
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => setSide(media.matches ? "right" : "bottom");
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open) return;
    setStatus(initialStatus);
    setAmount(
      centsToInput(initialAmountCents ?? defaultAmountCents ?? null),
    );
    setPaidAt(toDateInputValue(initialPaidAt));
    setNotes(initialNotes ?? "");
    setError(null);
  }, [
    open,
    initialStatus,
    initialAmountCents,
    initialPaidAt,
    initialNotes,
    defaultAmountCents,
  ]);

  const submit = () => {
    const amountCents = inputToCents(amount);
    if (status === FeeStatus.PAID && amountCents == null) {
      setError("Informe o valor recebido.");
      return;
    }
    onSubmit({
      status,
      amountCents: amountCents ?? undefined,
      paidAt: status === FeeStatus.PAID ? paidAt : undefined,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={side}
        className="w-full overflow-y-auto sm:max-w-md data-[side=bottom]:max-h-[90dvh] data-[side=bottom]:rounded-t-2xl"
      >
        <SheetHeader>
          <SheetTitle className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-baba-blue">
            {title}
          </SheetTitle>
          {description && (
            <SheetDescription className="font-medium">
              {description}
            </SheetDescription>
          )}
        </SheetHeader>
        <div className="space-y-4 px-4">
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["PAID", "Pago"],
                ["PENDING", "Pendente"],
                ["OVERDUE", "Atrasado"],
              ] as const
            ).map(([value, label]) => (
              <Button
                key={value}
                type="button"
                variant={status === value ? "default" : "outline"}
                className="min-h-11 font-extrabold"
                onClick={() => setStatus(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor="fee-amount">Valor (R$)</Label>
            <Input
              id="fee-amount"
              inputMode="decimal"
              className="min-h-11 font-semibold"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0,00"
            />
          </div>
          {status === FeeStatus.PAID && (
            <div className="space-y-2">
              <Label htmlFor="fee-paid-at">Data do pagamento</Label>
              <Input
                id="fee-paid-at"
                type="date"
                className="min-h-11 font-semibold"
                value={paidAt}
                onChange={(event) => setPaidAt(event.target.value)}
              />
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="fee-notes">Observação</Label>
            <Input
              id="fee-notes"
              className="min-h-11 font-semibold"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Opcional"
            />
          </div>
          {error && (
            <p className="text-sm font-bold text-red-700">{error}</p>
          )}
        </div>
        <SheetFooter>
          <Button
            type="button"
            className="min-h-11 font-extrabold"
            disabled={pending}
            onClick={submit}
          >
            Salvar lançamento
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
