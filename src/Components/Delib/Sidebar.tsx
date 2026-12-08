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

export function RoundSelect(props: {
  value: string;
  published: Record<string, boolean>;
  onChange: (id: string) => void;
}) {
  return (
    <Select value={props.value} onValueChange={props.onChange}>
      <SelectTrigger className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectGroup>
          {DELIB_ROUNDS.map((r) => {
            const open = isRoundUnlocked(r.id, props.published);
            return (
              <SelectItem key={r.id} value={r.id} disabled={!open}>
                {r.name}
                {!open ? " (locked)" : props.published[r.id] ? " (published)" : ""}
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
}) {
  return (
    <InputGroup>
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
    <li>
      <button
        type="button"
        onClick={props.onClick}
        className={cn(
          "flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted",
          props.selected && "bg-accent"
        )}
      >
        <Avatar>
          <AvatarImage src={a.PfpURL} className="object-cover" />
          <AvatarFallback>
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
            {[a.major, a.grade].filter(Boolean).join(" · ") || "—"}
          </p>
        </div>
        {props.children}
      </button>
    </li>
  );
}
