import TimeSelections, { BookingCard, useBooking } from "@portal/TimeSelections";
import SlotScreen from "@portal/SlotScreen";
import { formatDate, useRushConfig } from "@framework/RushConfigContext";

const CONFIRMED = [
  "Can't find your interviewer? Call them",
  "Must reschedule? Text them asap",
];

export default function CoffeeChatContent(props: { userDBEntry: ProfileType }) {
  const { dates, contactEmail = "ktpnorthwestern@gmail.com" } = useRushConfig();
  const { booking, times, status, selectTime } = useBooking("coffee_chats", props.userDBEntry);

  return (
    <div className="flex flex-col items-center gap-4 px-4 pt-6 pb-8">
      <SlotScreen
        title="COFFEE CHATS"
        wideSlots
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
        <TimeSelections times={times} onSelect={selectTime} name="Coffee Chat times" layout="banner" />
      </SlotScreen>
      <div className="pointer-events-auto flex w-full max-w-xl flex-col gap-3 font-mono text-xs text-[#d8c4ff] sm:text-sm xl:hidden">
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
