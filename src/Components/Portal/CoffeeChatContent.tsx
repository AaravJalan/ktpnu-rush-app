import TimeSelections from "@portal/TimeSelections";
import { useContext, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { FirebaseContext } from "@framework/FirebaseContext";
import { CheckCircleIcon, ClockIcon } from "@heroicons/react/24/outline";
import Swal from "sweetalert2";

export default function CoffeeChatContent(props: { userDBEntry: ProfileType }) {
  const { functions } = useContext(FirebaseContext);
  const [times, setTimes]: [
    {
      time: string;
      location: string;
      date: string;
      i: number;
      j: number;
    }[],
    any,
  ] = useState([]);
  const [isLoadingTimes, setIsLoadingTimes] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  if (window.innerWidth < 660) {
    Swal.fire({
      icon: "warning",
      title: "Please use a non-mobile device to select your coffee chat times.",
      showConfirmButton: false,
      allowOutsideClick: false,
      allowEscapeKey: false,
      allowEnterKey: false,
    });
  }

  useEffect(() => {
    if (window.innerWidth < 660) {
      setIsLoadingTimes(false);
      return;
    }
    if (!props.userDBEntry) return;
    if (props.userDBEntry.selected_cc_timeslot) {
      setIsLoadingTimes(false);
      return;
    }
    setLoadFailed(false);
    setIsLoadingTimes(true);
    httpsCallable(functions, "getCCTimes")()
      .then((res: any) => {
        setTimes(res.data);
        setIsLoadingTimes(false);
      })
      .catch(() => {
        setLoadFailed(true);
        setIsLoadingTimes(false);
      });
  }, [functions, props.userDBEntry]);

  return (
    <div className="bg-transparent">
      <div className="bg-transparent pt-6 pb-8 sm:pt-8 flex items-start px-4 sm:px-0">
        <div className="mx-auto max-w-7xl w-full sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-blue-200 bg-white px-5 pt-12 pb-8 sm:px-10 sm:pt-14 sm:pb-10 text-center shadow-lg">
            <div className="mx-auto w-full max-w-4xl">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900">
              Congrats! You moved on to
              <div className="mt-3">
                <span className="bg-gradient-to-r from-blue-600 to-blue-700 bg-clip-text text-transparent text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight">
                  Coffee Chats
                </span>
              </div>
            </h2>

            {!props.userDBEntry?.selected_cc_timeslot && (
              <div className="mt-8 space-y-6">
                <p className="text-base leading-7 text-slate-700">
                  The coffee chats are meant to be a <strong>casual and relaxed two-way conversation</strong> (20 minutes) for us to get to know you better, and for you to get to know us! This is an informal chance to connect with our members.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
                  <div className="rounded-xl bg-blue-50 px-4 py-3 border border-blue-100">
                    <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide mb-1">
                      Format
                    </p>
                    <p className="text-lg font-bold text-slate-900">One-on-One</p>
                  </div>
                  <div className="rounded-xl bg-blue-50 px-4 py-3 border border-blue-100">
                    <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide mb-1">
                      Duration
                    </p>
                    <p className="text-lg font-bold text-slate-900">20 Minutes</p>
                  </div>
                  <div className="rounded-xl bg-blue-50 px-4 py-3 border border-blue-100">
                    <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide mb-1">
                      Dress Code
                    </p>
                    <p className="text-lg font-bold text-slate-900">Casual</p>
                  </div>
                </div>

                <p className="text-base leading-7 text-slate-600 pt-2">
                  Please select a timeslot for your coffee chat below.
                </p>
              </div>
            )}

            {!props.userDBEntry?.selected_cc_timeslot && isLoadingTimes && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  <div className="animate-spin">
                    <ClockIcon className="h-6 w-6 text-blue-600" />
                  </div>
                  <p className="text-lg font-medium text-amber-700">
                    Loading available timeslots...
                  </p>
                </div>
              )}

            {!props.userDBEntry?.selected_cc_timeslot &&
              !isLoadingTimes &&
              !loadFailed &&
              times.length === 0 && (
                <div className="mt-8 rounded-xl bg-amber-50 border border-amber-200 px-6 py-4">
                  <p className="text-base font-semibold text-amber-800">
                    No coffee chat timeslots are available right now.
                  </p>
                  <p className="mt-1 text-sm text-amber-700">
                    Please check back soon or contact help@ktpnu.com.
                  </p>
                </div>
              )}

            {!props.userDBEntry?.selected_cc_timeslot && !isLoadingTimes && loadFailed && (
              <div className="mt-8 rounded-xl bg-red-50 border border-red-200 px-6 py-4">
                <p className="text-base font-semibold text-red-800">
                  We could not load coffee chat timeslots.
                </p>
                <p className="mt-1 text-sm text-red-700">
                  Please refresh the page in a moment. If this continues, contact help@ktpnu.com.
                </p>
              </div>
            )}

            {props.userDBEntry?.selected_cc_timeslot && (
              <div className="mt-8 space-y-6">
                <div className="rounded-2xl border border-blue-200 bg-blue-50 px-6 py-6 sm:px-8 sm:py-8">
                  <div className="flex items-center justify-center gap-3 mb-4">
                    <CheckCircleIcon className="h-6 w-6 text-blue-600" />
                    <p className="text-lg font-bold text-slate-900">Time Slot Confirmed</p>
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-slate-900 my-2">
                    {props.userDBEntry.selected_cc_timeslot}
                  </p>
                </div>

                <div className="rounded-xl bg-blue-50 border border-blue-200 px-6 py-4">
                  <p className="text-sm font-semibold text-blue-700 uppercase mb-2">Important</p>
                  <p className="text-base leading-7 text-slate-700">
                    If you cannot find your interviewer, reach out via phone. If you absolutely must reschedule, text your interviewer as soon as possible.
                  </p>
                </div>
              </div>
            )}

            {times.length > 0 && !props.userDBEntry?.selected_cc_timeslot && (
              <TimeSelections
                times={times}
                userDBEntry={props.userDBEntry}
                selectMethod={"coffee_chats"}
                name="Coffee Chat times"
                layout="grid"
              />
            )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
