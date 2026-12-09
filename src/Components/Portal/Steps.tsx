import { CheckIcon } from "@heroicons/react/24/solid";
import { formatDate, useRushConfig } from "@framework/RushConfigContext";

const STEPS: { name: string; date: keyof RushConfig["dates"]; time?: string }[] = [
  { name: "Networking Night", date: "networkingNight", time: "7:00 PM" },
  { name: "Coffee Chats", date: "coffeeChats" },
  { name: "Social Night", date: "socialNight" },
  { name: "Group Interviews", date: "groupInterviews" },
  { name: "Individual Interviews", date: "individualInterviews" },
];

const TONES = {
  complete: "bg-[#4e2a84] text-[#d8c4ff]",
  current: "bg-[#d8c4ff] text-[#211235]",
  upcoming: "bg-[#30194d] text-[#9b84b8]",
};

export default function Steps(props: { stage: number }) {
  const { dates } = useRushConfig();
  const current = props.stage === 3 ? [2, 3] : props.stage === 4 ? [4] : [props.stage - 1];

  return (
    <nav aria-label="Progress" className="w-full px-4 sm:px-0">
      <ol className="flex font-mono text-xs sm:text-sm drop-shadow-lg">
        {STEPS.map((step, i) => {
          const status = current.includes(i) ? "current" : i < current[0] ? "complete" : "upcoming";
          return (
            <li
              key={step.name}
              aria-current={status === "current" ? "step" : undefined}
              className={`rush-seg flex min-w-0 items-center gap-2 py-1.5 pr-4 sm:pr-5 ${status === "current" ? "flex-auto" : "flex-none xl:flex-auto"} ${TONES[status]}`}
            >
              {status === "complete" ? (
                <CheckIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <span className={`shrink-0 ${status === "current" ? "max-sm:hidden" : ""}`}>0{i + 1}</span>
              )}
              <span className={`min-w-0 flex-col ${status === "current" ? "flex" : "hidden xl:flex"}`}>
                <span className={`truncate ${status === "current" ? "font-bold" : ""}`}>{step.name}</span>
                <span className="truncate opacity-80">
                  {formatDate(dates[step.date])}
                  {step.time && ` · ${step.time}`}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
