"use client";

type GoalkeeperOption = { id: string; name: string };

export function GoalkeeperPicker({
  options,
  value,
  onChange,
  disabled = false,
}: {
  options: GoalkeeperOption[];
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  if (options.length === 0) {
    return (
      <p className="text-sm font-semibold text-muted-foreground">
        Nenhum goleiro ativo cadastrado.
      </p>
    );
  }

  return (
    <ul className="max-h-40 space-y-1 overflow-y-auto rounded-md border-2 border-baba-blue/20 p-2">
      {options.map((option) => {
        const checked = value.includes(option.id);
        return (
          <li key={option.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-semibold">
              <input
                type="checkbox"
                className="size-4 accent-[var(--baba-blue)]"
                checked={checked}
                disabled={disabled}
                onChange={() =>
                  onChange(
                    checked
                      ? value.filter((id) => id !== option.id)
                      : [...value, option.id],
                  )
                }
              />
              {option.name}
            </label>
          </li>
        );
      })}
    </ul>
  );
}
