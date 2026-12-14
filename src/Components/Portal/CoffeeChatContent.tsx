import TimeSelections, { BookingCard, useBooking, type Slot } from "@portal/TimeSelections";
import SlotScreen from "@portal/SlotScreen";
import { useContext, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { FirebaseContext } from "@framework/FirebaseContext";
import { formatDate, useRushConfig } from "@framework/RushConfigContext";

const CONFIRMED = [
  "can't find your interviewer? call them",
  "must reschedule? text them asap",
];

export default function CoffeeChatContent(props: { userDBEntry: ProfileType }) {
  const { functions } = useContext(FirebaseContext);
  const [times, setTimes] = useState<Slot[]>([]);
  const [isLoadingTimes, setIsLoadingTimes] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const { dates } = useRushConfig();
  const booking = useBooking("coffee_chats");

  useEffect(() => {
    if (booking === undefined) return;
    if (booking) {
      setIsLoadingTimes(false);
      return;
    }
    setLoadFailed(false);
    setIsLoadingTimes(true);
    httpsCallable(functions, "getCCTimes")()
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
    <div className="flex justify-center px-4 pt-6 pb-8">
      <SlotScreen
        title="COFFEE CHATS"
        blurb={
          <>
            Congrats, we&apos;d like to invite you to a coffee chat!
            <br />
            Select a time to chat with 1-2 of our brothers below.
          </>
        }
        details="business casual, ~20 min chats, no laptop"
        selected={booking && <BookingCard booking={booking} date={formatDate(dates.coffeeChats, true)} />}
        tips={CONFIRMED}
        status={status}
      >
        <TimeSelections times={times} userDBEntry={props.userDBEntry} selectMethod="coffee_chats" name="Coffee Chat times" layout="banner" />
      </SlotScreen>
    </div>
  );
}
