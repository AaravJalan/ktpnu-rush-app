import TimeSelections, { BookingCard, useBooking } from "@portal/TimeSelections";
import SlotScreen from "@portal/SlotScreen";
import { Ship } from "@framework/SpaceshipBackground";
import { formatDate, useRushConfig } from "@framework/RushConfigContext";

const BASE_CONFIRMED = [
  "60 min · Business Casual",
  "Bring a copy of your resume",
  "Arrive 5 minutes early",
];

export default function IndivInterviewContent(props: { userDBEntry: ProfileType }) {
  const { dates, contactEmail = "ktpnorthwestern@gmail.com" } = useRushConfig();
  const confirmedTips = [...BASE_CONFIRMED, `Need to reschedule? Email ${contactEmail}`];
  const { booking, times, status, selectTime } = useBooking("indiv_interviews", props.userDBEntry);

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
        <TimeSelections times={times} onSelect={selectTime} name="Individual Interviews" layout="banner" />
      </SlotScreen>
    </div>
  );
}
