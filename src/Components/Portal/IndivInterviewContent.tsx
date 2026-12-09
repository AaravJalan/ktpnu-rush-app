import TimeSelections, { type Slot } from "@portal/TimeSelections";
import SlotScreen from "@portal/SlotScreen";
import { Astronaut } from "@portal/NetworkingNightBackground";
import { useContext, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { FirebaseContext } from "@framework/FirebaseContext";

const CONFIRMED = [
  "arrive five minutes early",
  "bring a copy of your resume",
  "need to reschedule? email help@ktpnu.com",
];

export default function IndivInterviewContent(props: { userDBEntry: ProfileType }) {
  const { functions } = useContext(FirebaseContext);
  const [times, setTimes] = useState<Slot[]>([]);
  const [isLoadingTimes, setIsLoadingTimes] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const selected = props.userDBEntry?.selected_indiv_timeslot;

  useEffect(() => {
    if (!props.userDBEntry) return;
    if (props.userDBEntry.selected_indiv_timeslot) {
      setIsLoadingTimes(false);
      return;
    }
    setLoadFailed(false);
    setIsLoadingTimes(true);
    httpsCallable(functions, "getIndivTimes")()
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
      <SlotScreen
        title="INDIVIDUAL INTERVIEWS"
        blurb="final round! one-on-one with leadership"
        details="business casual - 60 min"
        selected={selected}
        tips={CONFIRMED}
        status={status}
        frame="rush-hull text-[#d8c4ff]"
        glass="rush-hull-space"
      >
        <TimeSelections
          times={times}
          userDBEntry={props.userDBEntry}
          selectMethod="indiv_interviews"
          name="Individual Interviews"
          layout="banner"
          thumb={
            <svg viewBox="-8 -20 16 21" shapeRendering="crispEdges" className="rush-spacewalker">
              <g transform="scale(-1 1)"><Astronaut /></g>
            </svg>
          }
        />
      </SlotScreen>
    </div>
  );
}
