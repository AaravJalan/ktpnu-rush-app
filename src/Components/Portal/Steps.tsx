import { CheckIcon } from "@heroicons/react/24/solid";
import { formatDate, useRushConfig } from "@framework/RushConfigContext";

interface Step {
  id: string;
  name: string;
  date: keyof RushConfig["dates"];
  time: string;
}

const STEPS: Step[] = [
  { 
    id: "01", 
    name: "Networking Night", 
    date: "networkingNight",
    time: "7:00 PM"
  },
  { 
    id: "02", 
    name: "Coffee Chats", 
    date: "coffeeChats",
    time: "Various Times"
  },
  { 
    id: "03", 
    name: "Social Night", 
    date: "socialNight",
    time: "Times TBD"
  },
  { 
    id: "04", 
    name: "Group Interviews", 
    date: "groupInterviews",
    time: "Times TBD"
  },
  { 
    id: "05", 
    name: "Individual Interviews", 
    date: "individualInterviews",
    time: "Various Times"
  },
];

const TONES = {
  complete: "bg-[#4e2a84] text-[#d8c4ff]",
  current: "bg-[#d8c4ff] text-[#211235] font-bold",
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
              key={step.id}
              aria-current={status === "current" ? "step" : undefined}
              className={`rush-seg flex min-w-0 items-center gap-2 py-2.5 pr-5 flex-auto ${TONES[status]}`}
            >
              {status === "complete" ? <CheckIcon className="h-4 w-4 shrink-0" aria-hidden="true" /> : <span className="shrink-0">{step.id}</span>}
              <span className={`truncate ${status === "current" ? "" : "hidden xl:inline"}`}>{step.name}</span>
              {status === "current" && (
                <span className="hidden whitespace-nowrap font-normal sm:inline">
                  {formatDate(dates[step.date])} · {step.time}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
