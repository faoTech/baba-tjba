"use client";

import {
  BIRTHDAY_MONTH_LABELS,
  daysInBirthdayMonth,
  type Birthday,
} from "@baba-tjba/shared";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type BirthdayDraft = { day: number | null; month: number | null };

export const EMPTY_BIRTHDAY: BirthdayDraft = { day: null, month: null };

export function toBirthdayDraft(birthday: Birthday | null | undefined): BirthdayDraft {
  return birthday ? { day: birthday.day, month: birthday.month } : EMPTY_BIRTHDAY;
}

/** Mantém preenchimento parcial para que o schema acuse o campo faltante. */
export function birthdayPayload(draft: BirthdayDraft): BirthdayDraft | null {
  return draft.day == null && draft.month == null ? null : draft;
}

const MONTH_ITEMS = BIRTHDAY_MONTH_LABELS.map((label, index) => ({
  value: String(index + 1),
  label,
}));

function BirthdaySelect({
  id,
  label,
  placeholder,
  items,
  value,
  onChange,
  className,
}: {
  id: string;
  label: string;
  placeholder: string;
  items: { value: string; label: string }[];
  value: number | null;
  onChange: (value: number) => void;
  className?: string;
}) {
  return (
    <Select
      items={items}
      value={value != null ? String(value) : null}
      onValueChange={(next) => {
        if (typeof next === "string") onChange(Number(next));
      }}
    >
      <SelectTrigger id={id} aria-label={label} className={cn("w-full min-w-0", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-72">
        {items.map((item) => (
          <SelectItem key={item.value} value={item.value} className="cursor-pointer">
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function BirthdayField({
  id,
  value,
  onChange,
  className,
  labelClassName,
  triggerClassName,
}: {
  id: string;
  value: BirthdayDraft;
  onChange: (value: BirthdayDraft) => void;
  className?: string;
  labelClassName?: string;
  triggerClassName?: string;
}) {
  const maxDay = value.month != null ? daysInBirthdayMonth(value.month) : 31;
  const dayItems = Array.from({ length: maxDay }, (_, index) => ({
    value: String(index + 1),
    label: String(index + 1),
  }));
  const filled = value.day != null || value.month != null;

  return (
    <div role="group" aria-label="Aniversário" className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={`${id}-dia`} className={labelClassName}>
        Aniversário (opcional)
      </Label>
      <div className="flex items-stretch gap-2">
        <div className="w-24 shrink-0">
          <BirthdaySelect
            id={`${id}-dia`}
            label="Dia do aniversário"
            placeholder="Dia"
            items={dayItems}
            value={value.day}
            onChange={(day) => onChange({ ...value, day })}
            className={triggerClassName}
          />
        </div>
        <div className="min-w-0 flex-1">
          <BirthdaySelect
            id={`${id}-mes`}
            label="Mês do aniversário"
            placeholder="Mês"
            items={MONTH_ITEMS}
            value={value.month}
            onChange={(month) =>
              onChange({
                month,
                day:
                  value.day != null && value.day > daysInBirthdayMonth(month)
                    ? null
                    : value.day,
              })
            }
            className={triggerClassName}
          />
        </div>
        {filled && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Limpar aniversário"
            title="Limpar aniversário"
            className="h-auto"
            onClick={() => onChange(EMPTY_BIRTHDAY)}
          >
            <X />
          </Button>
        )}
      </div>
    </div>
  );
}
