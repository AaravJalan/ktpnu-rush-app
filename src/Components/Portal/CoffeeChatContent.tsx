import TimeSelections, { BookingCard, useBooking, type Slot } from "@portal/TimeSelections";
import SlotScreen from "@portal/SlotScreen";
import { useContext, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { FirebaseContext } from "@framework/FirebaseContext";
import { formatDate, useRushConfig } from "@framework/RushConfigContext";

const CONFIRMED = [
  "Can't find your interviewer? Call them",
  "Must reschedule? Text them asap",
];

export default function CoffeeChatContent(props: { userDBEntry: ProfileType }) {
  const { functions } = useContext(FirebaseContext);
  const [times, setTimes] = useState<Slot[]>([]);
  const [isLoadingTimes, setIsLoadingTimes] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const { dates, techEmail = "ktpnorthwesterntech@gmail.com", contactEmail = "ktpnorthwestern@gmail.com" } = useRushConfig();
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
    ? "Loading slots..."
    : loadFailed
      ? `Couldn't load slots. Refresh or email ${techEmail}`
      : times.length === 0
        ? "No slots open. Check back soon"
        : null;

  return (
    <div className="flex flex-col items-center gap-4 px-4 pt-6 pb-8">
      <SlotScreen
        title="COFFEE CHATS"
        blurb={
          <>
            Congrats, we&apos;d like to invite you to a coffee chat!
            <br />
            Select a time to chat with 1-2 of our brothers below.
          </>
        }
        selected={booking && <BookingCard booking={booking} date={formatDate(dates.coffeeChats, true)} />}
        tips={CONFIRMED}
        status={status}
      >
        <TimeSelections times={times} userDBEntry={props.userDBEntry} selectMethod="coffee_chats" name="Coffee Chat times" layout="banner" />
      </SlotScreen>
      <div className="pointer-events-auto flex w-full max-w-xl flex-col gap-3 font-mono text-xs text-[#d8c4ff] sm:text-sm lg:hidden">
        <div className="border-[3px] border-[#4e2a84] bg-[#160e27] px-5 py-3">
          <p className="text-center font-bold text-[#7ee08a]">
            ALL TIMES ON {formatDate(dates.coffeeChats).toUpperCase()}
          </p>
          <div className="my-2 h-px w-full bg-[#654095]" />
          <div className="space-y-1">
            <p>→ Dress Code: Business Casual</p>
            <p>→ No laptop required</p>
            <p>→ Chat with 1-2 brothers</p>
          </div>
        </div>
        <div className="border-[3px] border-[#4e2a84] bg-[#160e27] px-5 py-3 text-center">
          <p className="font-bold text-[#7ee08a]">HAVE ANY QUESTIONS?</p>
          <div className="my-2 h-px w-full bg-[#654095]" />
          <p>
            Please reach out to{" "}
            <a href={`mailto:${contactEmail}`} className="underline decoration-[#654095] underline-offset-2 hover:text-[#7ee08a]">
              {contactEmail}
            </a>
            !
          </p>
        </div>
      </div>
    </div>
  );
}
