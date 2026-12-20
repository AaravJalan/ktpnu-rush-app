import type { ReactNode } from "react";

export default function SlotScreen(props: {
  title: string;
  blurb: ReactNode;
  details?: string;
  selected?: ReactNode;
  tips: string[];
  status: string | null;
  wideSlots?: boolean;
  frame?: string;
  glass?: string;
  children: ReactNode;
}) {
  const wide = props.wideSlots && !props.selected;
  return (
    <div className={`${props.frame ?? "rush-screen text-[#d8c4ff]"} flex w-full [&_:is(button,[data-slot=scroll-area])]:pointer-events-auto ${wide ? "max-w-[624px]" : "max-w-xl"} flex-1 flex-col font-mono text-xs sm:text-sm`}>
      <div className={`${props.glass ?? "rush-screen-glass"} flex flex-1 flex-col justify-center px-5 py-5 sm:py-6 ${wide ? "sm:px-3" : "sm:px-8"}`}>
        <pre className="text-center text-sm font-bold sm:text-base lg:text-lg">{`* ${props.title} *`}</pre>
        {!props.selected && <p className="mt-1 text-center">{props.blurb}</p>}
        {(props.selected || props.details) ? (
          <p className="mt-1 mb-4 text-center text-[0.92em] opacity-75">{props.selected ? "See you there!" : props.details}</p>
        ) : (
          <div className="mb-4" />
        )}
        {props.selected ? (
          <div className="space-y-3 text-center">
            <div className="mx-auto max-w-xs border border-dashed border-current p-3 text-sm">{props.selected}</div>
            {props.tips.map((line) => (
              <p key={line} className="opacity-70">{line}</p>
            ))}
          </div>
        ) : props.status ? (
          <p className="py-8 text-center">{props.status}</p>
        ) : (
          props.children
        )}
      </div>
    </div>
  );
}
