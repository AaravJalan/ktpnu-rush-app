import { FirebaseContext } from "@framework/FirebaseContext";
import { useRushConfig } from "@framework/RushConfigContext";
import { httpsCallable } from "firebase/functions";
import { onValue, ref } from "firebase/database";
import { useContext, useEffect, useState } from "react";
import Swal from "sweetalert2";
import { Button } from "@/Components/ui/button";
import { ScrollArea } from "@/Components/ui/scroll-area";

const asciiBox = (lines: string[], w: number) => {
  const edge = `+${"-".repeat(w + 2)}+`;
  return [edge, ...lines.map((l) => `| ${l.slice(0, w).padEnd(w)} |`), edge].join("\n");
};

export type Slot = { time: string; location: string; i: number; j: number; date?: string };

type Interviewer = { name: string; phone?: string };
export type Booking = { time: string; location: string; interviewers: Interviewer[] };

type BookingEvent = "coffee_chats" | "indiv_interviews" | "social_nights" | "group_interviews";
const events: Record<BookingEvent, { list: string; reserve: string; type?: "social" | "group" }> = {
  coffee_chats: { list: "getCCTimes", reserve: "reserveCCTime" },
  indiv_interviews: { list: "getIndivTimes", reserve: "reserveIndivTime" },
  social_nights: { list: "getGITimes", reserve: "reserveGITime", type: "social" },
  group_interviews: { list: "getGITimes", reserve: "reserveGITime", type: "group" },
};

export function useBooking(event: BookingEvent, user: ProfileType) {
  const { auth, database, functions } = useContext(FirebaseContext);
  const {
    techEmail = "ktpnorthwesterntech@gmail.com",
    contactEmail = "ktpnorthwestern@gmail.com",
  } = useRushConfig();
  const uid = auth.currentUser?.uid;
  const { list, reserve, type } = events[event];
  const [booking, setBooking] = useState<Booking | null>();
  const [times, setTimes] = useState<Slot[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!uid) return undefined;
    let revision = 0;
    const bookingRef = ref(database, `rush_bookings/${event}/${uid}`);
    const unsubscribe = onValue(bookingRef, (snapshot) => {
      const current = ++revision;
      const saved = snapshot.val();
      setBooking(saved ? { ...saved, interviewers: [] } : null);
      if (!saved || type) return;
      // Show the confirmed time immediately. Contact details can arrive later.
      httpsCallable<{ event: string }, Interviewer[]>(functions, "getInterviewers")({ event })
        .then(({ data }) => {
          if (current === revision) setBooking({ ...saved, interviewers: data });
        })
        .catch((error) => console.error("Could not load interviewers", error));
    }, () => setFailed(true));
    return () => {
      revision++;
      unsubscribe();
    };
  }, [database, event, functions, type, uid]);

  useEffect(() => {
    // Wait for Firebase to confirm there is no booking before reading Sheets.
    if (booking !== null) return undefined;
    let active = true;
    setTimes(null);
    setFailed(false);
    httpsCallable<{ type: string } | undefined, Slot[]>(functions, list)(type ? { type } : undefined)
      .then(({ data }) => { if (active) setTimes(data); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [booking, functions, list, type, refresh]);

  async function selectTime(time: Slot) {
    const confirmation = await Swal.fire({
      icon: "info",
      title: "Are you sure you want to select this time slot?",
      text: "You will not be able to change this time slot after you select it." +
        (type ? "" : " Enter your 10-digit phone number to confirm your selection."),
      ...(type ? {} : {
        input: "tel" as const,
        inputAttributes: { inputmode: "numeric", autocomplete: "tel-national" },
        inputValidator: (value: string) => /^[0-9]{10}$/.test(value)
          ? undefined : "Enter exactly 10 digits without spaces or dashes.",
      }),
      showCancelButton: true,
    });
    if (!confirmation.isConfirmed) return;
    const phone = confirmation.value;
    Swal.fire({
      icon: "info",
      text: "Please wait while your timeslot is reserved...",
      allowOutsideClick: false,
      allowEscapeKey: false,
      allowEnterKey: false,
    });
    Swal.showLoading();
    try {
      const payload = {
        i: time.i,
        name: user.fullName,
        ...(type ? { type } : { phone }),
        ...(event === "indiv_interviews" ? { j: time.j } : {}),
      };
      const result = await httpsCallable<typeof payload, boolean>(functions, reserve)(payload);
      if (result.data) {
        // The callable can finish before the listener delivers the saved room and contacts.
        setBooking((saved) => saved ?? { time: time.time, location: time.location, interviewers: [] });
        Swal.close();
      } else {
        setRefresh((n) => n + 1);
        Swal.fire({ icon: "error", text: "This time slot is no longer available. Please try another time." });
      }
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Unable to reserve timeslot",
        text: (error instanceof Error && error.message) ||
          `We could not reserve your timeslot. Please try again. If this continues, contact ${contactEmail}.`,
      });
    }
  }

  const status = failed
    ? `Couldn't load slots. Refresh or email ${techEmail}`
    : !times
      ? "Loading slots..."
      : times.length === 0 ? "No slots open. Check back soon" : null;
  return { booking, times: times ?? [], status, selectTime };
}

export function BookingCard(props: { booking: Booking; date: string }) {
  return (
    <>
      <span className="block font-bold">{props.booking.time}</span>
      <span className="block">{props.date} - {props.booking.location}</span>
      {props.booking.interviewers.map((p) => (
        <span key={p.name} className="mt-2 block">
          {p.name}
          {p.phone && (
            <>
              {" - "}
              <a href={`tel:${p.phone}`} className="underline">{p.phone}</a>
            </>
          )}
        </span>
      ))}
    </>
  );
}

export default function TimeSelections(props: {
  times: Slot[];
  onSelect: (time: Slot) => void;
  name: string;
  layout?: "table" | "banner";
}) {
  const layout = props.layout || "table";
  const selectTime = props.onSelect;

  if (layout === "banner") {
    const lines = (t: Slot) => [t.time, t.location].filter(Boolean);
    const w = Math.max(...props.times.flatMap(lines).map((l) => l.length));
    // The ASCII border and its inner spaces add four monospace characters.
    const slotWidth = w + 4;
    return (
      <ScrollArea className="@container [&_[data-slot=scroll-area-viewport]]:max-h-[44vh]">
        <div
          className={`mx-auto grid w-[100cqw] justify-center gap-x-3 gap-y-[9px] px-1.5 font-mono leading-[18px] ${slotWidth > 20 ? "sm:text-[13px]" : ""}`}
          style={{
            gridTemplateColumns: `repeat(auto-fit, ${slotWidth}ch)`,
            // Cap at three columns with two gaps and a half-gap on each side.
            maxWidth: `calc(${3 * slotWidth}ch + 2.25rem + 1px)`,
          }}
        >
          {props.times.map((time) => (
            <button
              key={`${time.i}-${time.j}-${time.time}`}
              onClick={() => selectTime(time)}
              className="rush-ascii-slot text-left"
            >
              <pre>{asciiBox(lines(time), w)}</pre>
            </button>
          ))}
        </div>
      </ScrollArea>
    );
  }

  return (
    <div className="flex justify-center">
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="mt-8 flow-root">
          <div className="-my-2 -mx-4 overflow-x-auto sm:-mx-6 lg:-mx-8">
            <div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8">
              <div className="overflow-hidden shadow-sm ring-1 ring-black/5 sm:rounded-lg">
                <table className="min-w-full divide-y divide-gray-300">
                  <thead className="bg-gray-50">
                    <tr>
                      <th></th>
                      <th
                        scope="col"
                        className="py-3.5 font-semibold text-gray-900 text-center"
                      >
                        {props.name}
                      </th>
                      <th></th>
                    </tr>
                  </thead>
                  <thead className="bg-gray-50">
                    <tr>
                      <th
                        scope="col"
                        className="py-3.5 pl-4 pr-10 text-left text-sm font-semibold text-gray-900 sm:pl-6"
                      >
                        Time
                      </th>
                      <th
                        scope="col"
                        className="px-10 py-3.5 text-left text-sm font-semibold text-gray-900"
                      >
                        Location
                      </th>
                      <th
                        scope="col"
                        className="px-10 py-3.5 text-left text-sm font-semibold text-gray-900"
                      ></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 bg-white">
                    {props.times.map((time) => (
                      <tr key={`${time.i}-${time.j}-${time.time}`}>
                        <td className="whitespace-nowrap py-4 pl-4 pr-10 text-sm font-medium text-gray-900 sm:pl-6">
                          {time.time}
                        </td>
                        <td className="whitespace-nowrap px-10 py-4 text-sm text-gray-500">
                          {time.location}
                        </td>
                        <td className="whitespace-nowrap px-10 py-4 text-sm text-gray-500">
                          <Button onClick={() => selectTime(time)}>
                            Select Time
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
