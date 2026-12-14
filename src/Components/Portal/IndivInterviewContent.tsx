import TimeSelections, { BookingCard, useBooking, type Slot } from "@portal/TimeSelections";
import SlotScreen from "@portal/SlotScreen";
import { Ship } from "@framework/SpaceshipBackground";
import { useContext, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { FirebaseContext } from "@framework/FirebaseContext";
import { formatDate, useRushConfig } from "@framework/RushConfigContext";

const BASE_CONFIRMED = [
  "60 min · Business Casual",
  "Bring a copy of your resume",
  "Bring a copy of your resume",
  "Arrive 5 minutes early",
];

export default function IndivInterviewContent(props: { userDBEntry: ProfileType }) {
  const { functions } = useContext(FirebaseContext);
  const [times, setTimes] = useState<Slot[]>([]);
  const [isLoadingTimes, setIsLoadingTimes] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const { dates, contactEmail = "ktpnorthwestern@gmail.com", techEmail = "ktpnorthwesterntech@gmail.com" } = useRushConfig();
  const confirmedTips = [...BASE_CONFIRMED, `Need to reschedule? Email ${contactEmail}`];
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
    ? "Loading slots..."
    : loadFailed
      ? `Couldn't load slots. Refresh or email ${techEmail}`
      : times.length === 0
        ? "No slots open. Check back soon"
        : null;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-3 px-4 pt-6 pb-8 sm:px-0">
      <svg
        viewBox="12 44 282 82"
        shapeRendering="crispEdges"
        className="w-[200px] self-center sm:w-[300px]"
      >
        <Ship />
      </svg>
      <SlotScreen
        title="INDIVIDUAL INTERVIEWS"
        blurb="Final round! One-on-one with leadership"
        details="Business Casual - 60 min"
        selected={booking && <BookingCard booking={booking} date={formatDate(dates.individualInterviews, true)} />}
        tips={confirmedTips}
        status={status}
      >
        <TimeSelections times={times} userDBEntry={props.userDBEntry} selectMethod="indiv_interviews" name="Individual Interviews" layout="banner" />
      </SlotScreen>
    </div>
  );
}
