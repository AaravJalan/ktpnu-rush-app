import { FirebaseContext } from "@framework/FirebaseContext";
import { useRushConfig } from "@framework/RushConfigContext";
import { httpsCallable } from "firebase/functions";
import { get, ref } from "firebase/database";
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

export function useBooking(event: "coffee_chats" | "social_nights" | "group_interviews" | "indiv_interviews") {
  const { auth, database, functions } = useContext(FirebaseContext);
  const [booking, setBooking] = useState<Booking | null>();
  const uid = auth.currentUser?.uid;

  useEffect(() => {
    if (!uid) return;
    (async () => {
      const b = (await get(ref(database, `rush_bookings/${event}/${uid}`))).val();
      if (!b) return setBooking(null);
      setBooking({ ...b, interviewers: [] });
      const res: any = await httpsCallable(functions, "getInterviewers")({ event });
      setBooking({ ...b, interviewers: res.data });
    })();
  }, [database, functions, uid, event]);

  return booking;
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

export function useSelectTime(selectMethod: string, userDBEntry: ProfileType) {
  const { functions } = useContext(FirebaseContext);
  const { contactEmail = "ktpnorthwestern@gmail.com" } = useRushConfig();

  function handleReservationResult(res: any) {
    if (res.data) {
      window.location.reload();
    } else {
      Swal.fire({
        icon: "error",
        text:
          "This time slot is no longer available. Please refresh the page and try again.",
      }).then(() => {
        window.location.reload();
      });
    }
  }

  function handleReservationError(err: any) {
    const errorMessage =
      err?.message ||
      `We could not reserve your timeslot. Please try again. If this continues, contact ${contactEmail}.`;
    Swal.fire({
      icon: "error",
      title: "Unable to reserve timeslot",
      text: errorMessage,
    });
  }

  function selectTime(time: Slot) {
    const coffeeOptions: any = {
      icon: "info",
      title: "Are you sure you want to select this time slot?",
      text:
        "You will not be able to change this time slot after you select it. Enter your phone number to confirm your selection.",
      input: "text",
      showCancelButton: true,
    };
    const indivOptions: any = {
      icon: "info",
      title: "Are you sure you want to select this time slot?",
      text:
        "You will not be able to change this time slot after you select it. Enter your phone number to confirm your selection.",
      input: "text",
      showCancelButton: true,
    };
    const groupOptions: any = {
      icon: "info",
      title: "Are you sure you want to select this time slot?",
      text:
        "You will not be able to change this time slot after you select it.",
      showCancelButton: true,
    };
    const needsPhone =
      selectMethod === "coffee_chats" ||
      selectMethod === "indiv_interviews";
    Swal.fire(
      selectMethod === "coffee_chats"
        ? coffeeOptions
        : selectMethod === "indiv_interviews"
          ? indivOptions
          : groupOptions
    ).then((res) => {
      if (res.isConfirmed) {
        if (
          needsPhone &&
          (!res.value || res.value.trim().length === 0)
        ) {
          Swal.fire({
            icon: "error",
            text: "Please enter a phone number to continue.",
          });
          return;
        }
        const phone = res.value;
        Swal.fire({
          icon: "info",
          text: "Please wait while your timeslot is reserved...",
          allowOutsideClick: false,
          allowEscapeKey: false,
          allowEnterKey: false,
        });
        Swal.showLoading();
        if (selectMethod === "coffee_chats") {
          httpsCallable(functions, "reserveCCTime")({
            i: time.i,
            name: userDBEntry.fullName,
            phone,
          })
            .then(handleReservationResult)
            .catch(handleReservationError);
        } else if (selectMethod === "group_interviews") {
          httpsCallable(functions, "reserveGITime")({
            i: time.i,
            name: userDBEntry.fullName,
            type: "group",
          })
            .then(handleReservationResult)
            .catch(handleReservationError);
        } else if (selectMethod === "social_interviews") {
          httpsCallable(functions, "reserveGITime")({
            i: time.i,
            name: userDBEntry.fullName,
            type: "social",
          })
            .then(handleReservationResult)
            .catch(handleReservationError);
        } else {
          httpsCallable(functions, "reserveIndivTime")({
            i: time.i,
            j: time.j,
            name: userDBEntry.fullName,
            phone,
          })
            .then(handleReservationResult)
            .catch(handleReservationError);
        }
      }
    });
  }

  return selectTime;
}

export default function TimeSelections(props: {
  times: Slot[];
  userDBEntry: ProfileType;
  selectMethod: string;
  name: string;
  layout?: "table" | "banner";
}) {
  const layout = props.layout || "table";
  const selectTime = useSelectTime(props.selectMethod, props.userDBEntry);

  if (layout === "banner") {
    const lines = (t: (typeof props.times)[number]) => [t.time, t.date ?? "", t.location].filter(Boolean);
    const w = Math.max(...props.times.flatMap(lines).map((l) => l.length));
    return (
      <ScrollArea className="@container [&_[data-slot=scroll-area-viewport]]:max-h-[44vh]">
        <div className="grid justify-center gap-3 pr-3 @md:grid-cols-[auto_auto]">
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
