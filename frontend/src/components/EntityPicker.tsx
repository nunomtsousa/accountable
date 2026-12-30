import { Check, ChevronDown } from "lucide-react";
import { Command } from "cmdk";
import { Popover } from "radix-ui";
import { useState } from "react";

import { controlClass } from "@/components/ui/Input";
import { cn } from "@/lib/cn";

export interface PickerOption {
  id: number;
  name: string;
  /** A second line, for example the organization a contact works at. */
  hint?: string | null;
}

interface EntityPickerProps {
  id?: string;
  value: number | null;
  onChange: (id: number | null) => void;
  options: PickerOption[];
  /** The label for the "none" choice, which is also what shows when nothing is picked. */
  noneLabel: string;
  searchPlaceholder?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  disabled?: boolean;
}

/** A searchable select with a None choice, for organizations, contacts and deals. */
export function EntityPicker({ id, value, onChange, options, noneLabel, searchPlaceholder, disabled, ...aria }: EntityPickerProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.id === value);

  function choose(next: number | null) {
    onChange(next);
    setOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          disabled={disabled}
          className={cn(controlClass, "flex h-10 items-center justify-between gap-2 text-left", !selected && "text-muted")}
          {...aria}
        >
          <span className="truncate">{selected ? selected.name : noneLabel}</span>
          <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-muted" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="z-[60] w-[var(--radix-popover-trigger-width)] min-w-64 overflow-hidden rounded-card bg-panel shadow-float"
        >
          <Command label={searchPlaceholder ?? "Search"} filter={(_value, search, keywords) => ((keywords ?? []).join(" ").toLowerCase().includes(search.toLowerCase()) ? 1 : 0)}>
            <Command.Input
              placeholder={searchPlaceholder ?? "Search"}
              className="h-11 w-full border-b border-divider bg-transparent px-3 text-sm outline-none placeholder:text-muted"
            />
            <Command.List className="max-h-64 overflow-y-auto p-1.5">
              <Command.Empty className="px-3 py-6 text-center text-sm text-muted">Nothing matches.</Command.Empty>
              <Command.Item
                value="__none__"
                keywords={[noneLabel]}
                onSelect={() => choose(null)}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted data-[selected=true]:bg-well"
              >
                <span className="grow">{noneLabel}</span>
                {value === null && <Check size={16} aria-hidden="true" />}
              </Command.Item>
              {options.map((option) => (
                <Command.Item
                  key={option.id}
                  value={String(option.id)}
                  keywords={[option.name, option.hint ?? ""]}
                  onSelect={() => choose(option.id)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm data-[selected=true]:bg-well"
                >
                  <span className="grow truncate">
                    {option.name}
                    {option.hint && <span className="ml-2 text-[13px] text-muted">{option.hint}</span>}
                  </span>
                  {value === option.id && <Check size={16} aria-hidden="true" />}
                </Command.Item>
              ))}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
