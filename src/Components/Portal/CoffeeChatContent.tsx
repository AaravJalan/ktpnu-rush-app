import TimeSelections from "@portal/TimeSelections";
import { useContext, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { FirebaseContext } from "@framework/FirebaseContext";

const CONFIRMED = [
  "can't find your interviewer? call them",
  "must reschedule? text them asap",
];

type Slot = { time: string; location: string; date: string; i: number; j: number };

export default function CoffeeChatContent(props: { userDBEntry: ProfileType }) {
  const { functions } = useContext(FirebaseContext);
  const [times, setTimes] = useState<Slot[]>([]);
  const [isLoadingTimes, setIsLoadingTimes] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const selected = props.userDBEntry?.selected_cc_timeslot;

  useEffect(() => {
    if (!props.userDBEntry) return;
    if (props.userDBEntry.selected_cc_timeslot) {
      setIsLoadingTimes(false);
      return;
    }
    setLoadFailed(false);
    setIsLoadingTimes(true);
    httpsCallable(functions, "getCCTimes")()
      .then((res: any) => setTimes(res.data))
      .catch(() => setLoadFailed(true))
      .finally(() => setIsLoadingTimes(false));
  }, [functions, props.userDBEntry]);

  const status = isLoadingTimes
    ? "loading slots..."
    : loadFailed
      ? "couldn't load slots. refresh or email help@ktpnu.com"
      : times.length === 0
        ? "no slots open. check back soon"
        : null;

  return (
    <div className="flex justify-center px-4 pt-6 pb-8">
      <div className="rush-screen pointer-events-auto font-mono text-xs text-[#d8c4ff] sm:text-sm">
        <div className="rush-screen-glass px-5 py-5 sm:px-8 sm:py-6">
          <pre className="text-center text-sm font-bold sm:text-base">{"* COFFEE CHATS *"}</pre>
          {!selected && <p className="mt-1 text-center">chat with 1-2 members so we learn more about you!</p>}
          <p className="mt-1 mb-4 text-center text-[#9b84b8]">
            {selected ? "see you there!" : "business casual, ~20 min chats"}
          </p>
          {selected ? (
            <div className="space-y-3 text-center">
              <p className="mx-auto max-w-xs border border-dashed border-[#d8c4ff] p-3 text-sm">{selected}</p>
              {CONFIRMED.map((line) => (
                <p key={line} className="text-[#9b84b8]">{line}</p>
              ))}
            </div>
          ) : status ? (
            <p className="py-8 text-center">{status}</p>
          ) : (
            <TimeSelections times={times} userDBEntry={props.userDBEntry} selectMethod="coffee_chats" name="Coffee Chat times" layout="banner" />
          )}
        </div>
      </div>
    </div>
  );
}
