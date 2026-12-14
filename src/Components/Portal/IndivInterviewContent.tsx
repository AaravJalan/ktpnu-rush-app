import TimeSelections, { BookingCard, useBooking, type Slot } from "@portal/TimeSelections";
import SlotScreen from "@portal/SlotScreen";
import { Ship } from "@framework/SpaceshipBackground";
import { useContext, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { FirebaseContext } from "@framework/FirebaseContext";
import { formatDate, useRushConfig } from "@framework/RushConfigContext";

const CONFIRMED = [
  "arrive five minutes early",
  "bring a copy of your resume",
  "need to reschedule? email ktpnorthwestern@gmail.com",
];

export default function IndivInterviewContent(props: { userDBEntry: ProfileType }) {
  const { functions } = useContext(FirebaseContext);
  const [times, setTimes] = useState<Slot[]>([]);
  const [isLoadingTimes, setIsLoadingTimes] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const { dates } = useRushConfig();
  const booking = useBooking("indiv_interviews");

  useEffect(() => {
    if (booking === undefined) return;
    if (booking) {
      setIsLoadingTimes(false);
      return;
    }
    setLoadFailed(false);
    setIsLoadingTimes(true);
    httpsCallable(functions, "getIndivTimes")()
      .then((res: any) => setTimes(res.data))
      .catch(() => setLoadFailed(true))
      .finally(() => setIsLoadingTimes(false));
  }, [functions, booking]);

  const status = isLoadingTimes
    ? "loading slots..."
    : loadFailed
      ? "couldn't load slots. refresh or email ktpnorthwestern@gmail.com"
      : times.length === 0
        ? "no slots open. check back soon"
        : null;

  return (
    <div className="mx-auto flex max-w-xl flex-col px-4 pt-6 pb-8 sm:px-0">
      <svg
        viewBox="12 44 282 82"
        shapeRendering="crispEdges"
        className="w-[200px] self-center sm:w-[300px]"
      >
        <Ship />
      </svg>
      <SlotScreen
        title="INDIVIDUAL INTERVIEWS"
        blurb="final round! one-on-one with leadership"
        details="business casual - 60 min"
        selected={booking && <BookingCard booking={booking} date={formatDate(dates.individualInterviews, true)} />}
        tips={CONFIRMED}
        status={status}
        frame="text-base text-[#d8c4ff] sm:text-xl"
        glass="rush-hull-space"
      >
        <TimeSelections times={times} userDBEntry={props.userDBEntry} selectMethod="indiv_interviews" name="Individual Interviews" layout="banner" />
      </SlotScreen>
    </div>
  );
}
