import TimeSelections from "@portal/TimeSelections";
import { useEffect, useState, useContext } from "react";
import { httpsCallable } from "firebase/functions";
import { FirebaseContext } from "@framework/FirebaseContext";
import { useRushConfig } from "@framework/RushConfigContext";
import { CheckCircleIcon, ClockIcon } from "@heroicons/react/24/outline";
import Swal from "sweetalert2";

export default function IndivInterviewContent(props: {
  userDBEntry: ProfileType;
}) {
  const { functions } = useContext(FirebaseContext);
  const { vpTechContact } = useRushConfig();
  const [times, setTimes]: [
    { time: string; i: number; j: number; location: string; date?: string }[],
    any,
  ] = useState([]);
  const [isLoadingTimes, setIsLoadingTimes] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!props.userDBEntry) return;
    if (props.userDBEntry.selected_indiv_timeslot) {
      setIsLoadingTimes(false);
      return;
    }
    setLoadFailed(false);
    setIsLoadingTimes(true);
    httpsCallable(functions, "getIndivTimes")({ cs: props.userDBEntry.cs })
      .then((res: any) => {
        setTimes(res.data);
        setIsLoadingTimes(false);
        if (res.data.length === 0) {
          Swal.fire({
            icon: "error",
            title: "No more available timeslots",
            text: `Please contact ${vpTechContact} to let him know. Thank you!`,
          });
        }
      })
      .catch(() => {
        setLoadFailed(true);
        setIsLoadingTimes(false);
      });
  }, [functions, props.userDBEntry, vpTechContact]);

  const needsSelection = !props.userDBEntry?.selected_indiv_timeslot;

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
                    Individual Interviews
                  </span>
                </div>
              </h2>

              <div className="mt-8 space-y-6">
                {needsSelection ? (
                  <p className="text-base sm:text-lg leading-7 sm:leading-8 text-slate-700">
                    The individual interviews are the{" "}
                    <strong>final round</strong> in the KTP rush process. This is
                    a focused one-on-one conversation with our leadership team.
                  </p>
                ) : (
                  <p className="text-base sm:text-lg leading-7 sm:leading-8 text-slate-700">
                    Your timeslot is confirmed. Please review the event details
                    below before attending.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pt-2">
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
                    <p className="text-lg font-bold text-slate-900">60 Minutes</p>
                  </div>
                  <div className="rounded-xl bg-blue-50 px-4 py-3 border border-blue-100">
                    <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide mb-1">
                      Dress Code
                    </p>
                    <p className="text-lg font-bold text-slate-900">
                      Business Casual
                    </p>
                  </div>
                </div>
              </div>

              {needsSelection && isLoadingTimes && (
                <div className="mt-8 flex items-center justify-center gap-3">
                  <div className="animate-spin">
                    <ClockIcon className="h-6 w-6 text-blue-600" />
                  </div>
                  <p className="text-lg font-medium text-blue-700">
                    Loading available timeslots...
                  </p>
                </div>
              )}

              {needsSelection &&
                !isLoadingTimes &&
                !loadFailed &&
                times.length === 0 && (
                  <div className="mt-8 rounded-xl bg-amber-50 border border-amber-200 px-6 py-4">
                    <p className="text-base font-semibold text-amber-800">
                      No individual interview timeslots are available right now.
                    </p>
                    <p className="mt-1 text-sm text-amber-700">
                      Please check back soon or contact help@ktpnu.com.
                    </p>
                  </div>
                )}

              {needsSelection && !isLoadingTimes && loadFailed && (
                <div className="mt-8 rounded-xl bg-red-50 border border-red-200 px-6 py-4">
                  <p className="text-base font-semibold text-red-800">
                    We could not load individual interview timeslots.
                  </p>
                  <p className="mt-1 text-sm text-red-700">
                    Please refresh the page in a moment. If this continues,
                    contact help@ktpnu.com.
                  </p>
                </div>
              )}

              {!needsSelection && (
                <div className="mt-8 space-y-6">
                  <div className="rounded-2xl border border-blue-200 bg-blue-50 px-6 py-6 sm:px-8 sm:py-8">
                    <div className="flex items-center justify-center gap-3 mb-4">
                      <CheckCircleIcon className="h-6 w-6 text-blue-600" />
                      <p className="text-lg font-bold text-slate-900">
                        Time Slot Confirmed
                      </p>
                    </div>
                    <p className="text-xl sm:text-2xl font-bold text-slate-900 my-2">
                      {props.userDBEntry.selected_indiv_timeslot}
                    </p>
                  </div>

                  <div className="rounded-xl border border-blue-200 bg-blue-50 px-6 py-4 text-left">
                    <p className="text-sm font-semibold text-blue-700 uppercase tracking-wide mb-2">
                      Preparation
                    </p>
                    <ul className="text-base leading-7 text-slate-700 space-y-2 list-disc list-inside">
                      <li>Arrive five minutes early.</li>
                      <li>Bring a copy of your resume.</li>
                      <li>
                        Contact help@ktpnu.com if you need to reschedule.
                      </li>
                    </ul>
                  </div>
                </div>
              )}

              {times.length > 0 && needsSelection && (
                <TimeSelections
                  times={times}
                  userDBEntry={props.userDBEntry}
                  selectMethod={"indiv_interviews"}
                  name={"Individual Interviews"}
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
