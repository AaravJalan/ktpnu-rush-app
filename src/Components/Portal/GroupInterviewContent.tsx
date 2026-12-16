import SlotScreen from "@portal/SlotScreen";
import { BookingCard, useBooking, type Slot } from "@portal/TimeSelections";
import { Couch, PingPong, Vignette } from "@portal/SocialGroupBackground";
import { formatDate, useRushConfig } from "@framework/RushConfigContext";

const RINGED = [
  String.raw`     .-"""-.     `,
  String.raw`  ,-/:: .   \-,  `,
  String.raw` (-|:::.  o  |-) `,
  String.raw`  '-\::.    /-'  `,
  String.raw`     '-...-'     `,
].join("\n");
const PLAIN = [
  String.raw`     .-"""-.     `,
  String.raw`    /:: .   \    `,
  String.raw`   |:::.  o  |   `,
  String.raw`    \::.    /    `,
  String.raw`     '-...-'     `,
].join("\n");
const SPOTTY = [
  String.raw`     .-"""-.     `,
  String.raw`    /::  o  \    `,
  String.raw`   |:::.    .|   `,
  String.raw`    \::. o  /    `,
  String.raw`     '-...-'     `,
].join("\n");
export const PLANETS = [
  { color: "#b695e3", art: RINGED },
  { color: "#7ee08a", art: PLAIN },
  { color: "#ff8fab", art: SPOTTY },
];

function Planets(props: { times: Slot[]; onSelect: (t: Slot) => void }) {
  return (
    <div className="flex flex-wrap justify-center gap-x-8 gap-y-4">
      {props.times.map((t, i) => {
        const planet = PLANETS[i % PLANETS.length];
        return (
          <button key={t.i} onClick={() => props.onSelect(t)} className="rush-ascii-slot flex flex-col items-center px-2 py-1">
            <pre className="rush-planet" style={{ color: planet.color, animationDelay: `${-i * 1.3}s` }}>
              {planet.art}
            </pre>
            <span className="mt-1">{t.time}</span>
          </button>
        );
      })}
    </div>
  );
}

function Checklist(props: { times: Slot[]; onSelect: (t: Slot) => void }) {
  return (
    <ul className="mx-auto w-fit space-y-1">
      {props.times.map((t) => (
        <li key={t.i}>
          <button onClick={() => props.onSelect(t)} className="rush-board-item px-2 py-1 text-left">
            [ ] {t.time}
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function GroupInterviewContent(props: { userDBEntry: ProfileType }) {
  const { dates, rooms, techEmail = "ktpnorthwesterntech@gmail.com" } = useRushConfig();
  const tips = ["Business casual", `Need to reschedule? Email ${techEmail}`];
  const social = useBooking("social_nights", props.userDBEntry);
  const group = useBooking("group_interviews", props.userDBEntry);

  return (
    <div className="px-4 pt-6 pb-8 md:px-8 md:pt-8">
      <p className="mb-8 text-center font-mono text-sm text-[#d8c4ff] sm:text-base md:mb-8 lg:text-lg">
        Congrats, we&apos;d like to invite you to our social night and group interview!
        {!(social.booking && group.booking) && (
          <>
            <br />
            Please select a time for both events below.
          </>
        )}
      </p>
      <div className="grid justify-items-center gap-8 md:grid-cols-2">
      <div className="flex w-full flex-col items-center">
        <SlotScreen
          frame="rush-window text-[#d8c4ff] lg:text-base"
          glass="rush-window-glass"
          title="SOCIAL NIGHT"
          blurb="Hang out and get to know the chapter!"
          details={`${formatDate(dates.socialNight, true)} - ${rooms?.socialNight || "Tech F281"} - Business Casual`}
          selected={social.booking && <BookingCard booking={social.booking} date={formatDate(dates.socialNight, true)} />}
          tips={["No laptop required", ...tips]}
          status={social.status}
        >
          <Planets times={social.times} onSelect={social.selectTime} />
        </SlotScreen>
        <Vignette>
          <PingPong />
        </Vignette>
      </div>
      <div className="flex w-full flex-col items-center">
        <SlotScreen
          frame="rush-board text-[#211235] lg:text-base"
          glass="rush-board-glass"
          title="GROUP INTERVIEW"
          blurb={
            <>
              Work through a problem with other rushees!
              <br />
              Please bring a laptop!
            </>
          }
          details={`${formatDate(dates.groupInterviews, true)} - ${rooms?.groupInterviews || "Tech M345"} - Business Casual`}
          selected={group.booking && <BookingCard booking={group.booking} date={formatDate(dates.groupInterviews, true)} />}
          tips={["Bring a charged laptop", ...tips]}
          status={group.status}
        >
          <Checklist times={group.times} onSelect={group.selectTime} />
        </SlotScreen>
        <Vignette>
          <Couch />
        </Vignette>
      </div>
      </div>
    </div>
  );
}
