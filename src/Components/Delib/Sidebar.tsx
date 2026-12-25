import { ReactNode } from "react";
import { SearchIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { DELIB_ROUNDS, isRoundUnlocked } from "@delib/delibRounds";
import { Avatar, AvatarFallback, AvatarImage } from "@/Components/ui/avatar";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/Components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/Components/ui/select";

const RATING_BADGE_COLORS: Record<number, string> = {
  1: "border-red-200 bg-red-100 text-red-900",
  2: "border-orange-200 bg-orange-100 text-orange-900",
  3: "border-yellow-200 bg-yellow-100 text-yellow-900",
  4: "border-green-200 bg-green-100 text-green-900",
  5: "border-emerald-300 bg-emerald-200 text-emerald-950",
};

const ACTIVE_ITEM_BOX = "data-[state=on]:z-10 data-[state=on]:!border-l data-[state=on]:not-first:-ml-px";

export const RATING_ACTIVE_COLORS: Record<number, string> = {
  1: `${ACTIVE_ITEM_BOX} data-[state=on]:!bg-red-100 data-[state=on]:!text-red-900 data-[state=on]:!border-red-300`,
  2: `${ACTIVE_ITEM_BOX} data-[state=on]:!bg-orange-100 data-[state=on]:!text-orange-900 data-[state=on]:!border-orange-300`,
  3: `${ACTIVE_ITEM_BOX} data-[state=on]:!bg-yellow-100 data-[state=on]:!text-yellow-900 data-[state=on]:!border-yellow-300`,
  4: `${ACTIVE_ITEM_BOX} data-[state=on]:!bg-green-100 data-[state=on]:!text-green-900 data-[state=on]:!border-green-300`,
  5: `${ACTIVE_ITEM_BOX} data-[state=on]:!bg-emerald-200 data-[state=on]:!text-emerald-950 data-[state=on]:!border-emerald-400`,
};

export function ratingBadgeClass(score: number) {
  const bucket = Math.min(5, Math.max(1, Math.round(score)));
  return RATING_BADGE_COLORS[bucket];
}

const GRADE_LABELS: Record<string, string> = {
  "First Year": "Freshman",
  "Second Year": "Sophomore",
  "Third Year": "Junior",
  "Fourth Year": "Senior",
};

export function formatGrade(grade?: string) {
  return grade ? GRADE_LABELS[grade] ?? grade : "";
}

export type FilterOption<T extends string> = { value: T; label: string; count?: number; dot?: string };

export function FilterSelect<T extends string>(props: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: FilterOption<T>[];
}) {
  return (
    <Select value={props.value} onValueChange={(v) => props.onChange(v as T)}>
      <SelectTrigger size="sm" aria-label={props.label} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectGroup>
          {props.options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.dot && <span className={cn("size-2 rounded-full", o.dot)} />}
              {o.label}
              {o.count !== undefined && (
                <span className="text-muted-foreground tabular-nums">{o.count}</span>
              )}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function RoundSelect(props: {
  value: string;
  published: Record<string, boolean>;
  onChange: (id: string) => void;
  size?: "sm" | "default";
}) {
  return (
    <Select value={props.value} onValueChange={props.onChange}>
      <SelectTrigger size={props.size} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectGroup>
          {DELIB_ROUNDS.map((r) => {
            const open = isRoundUnlocked(r.id, props.published);
            return (
              <SelectItem key={r.id} value={r.id} disabled={!open}>
                {r.name}
                {!open ? " (Locked)" : props.published[r.id] ? " (Published)" : ""}
              </SelectItem>
            );
          })}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function SearchInput(props: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <InputGroup className={props.className}>
      <InputGroupAddon>
        <SearchIcon />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        autoCorrect="off"
        placeholder="Search"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
      />
    </InputGroup>
  );
}

export function ApplicantRow(props: {
  applicant: ProfileType;
  selected: boolean;
  onClick: () => void;
  children?: ReactNode;
}) {
  const a = props.applicant;
  return (
    <li
      className={cn(
        "flex w-full items-center gap-2 border-b border-border/40 px-4 py-2 hover:bg-muted/70",
        props.selected && "bg-accent hover:bg-accent"
      )}
    >
      <button
        type="button"
        onClick={props.onClick}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <Avatar className="size-14 shrink-0">
          <AvatarImage src={a.PfpURL} className="object-cover" />
          <AvatarFallback className="text-base font-semibold">
            {a.fullName
              .split(" ")
              .map((w) => w[0])
              .join("")
              .slice(0, 2)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{a.fullName}</p>
          <p className="truncate text-xs text-muted-foreground">
            {[a.major, a.grade ? GRADE_LABELS[a.grade] ?? a.grade : ""].filter(Boolean).join(" · ") || "—"}
          </p>
        </div>
      </button>
      {props.children}
    </li>
  );
}
