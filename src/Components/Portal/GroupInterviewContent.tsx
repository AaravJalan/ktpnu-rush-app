import TimeSelections from "@portal/TimeSelections";
import { useContext, useEffect, useState } from "react";
import { httpsCallable } from "firebase/functions";
import { FirebaseContext } from "@framework/FirebaseContext";
import { formatDate, useRushConfig } from "@framework/RushConfigContext";
import { CheckCircleIcon, ClockIcon } from "@heroicons/react/24/outline";

type Slot = {
  time: string;
  i: number;
  j: number;
  location: string;
  date?: string;
};

export default function GroupInterviewContent(props: {
  userDBEntry: ProfileType;
}) {
  const { functions } = useContext(FirebaseContext);
  const { dates } = useRushConfig();
  const [groupTimes, setGroupTimes] = useState<Slot[]>([]);
  const [socialTimes, setSocialTimes] = useState<Slot[]>([]);
  const [isLoadingGroupTimes, setIsLoadingGroupTimes] = useState(false);
  const [isLoadingSocialTimes, setIsLoadingSocialTimes] = useState(false);

  useEffect(() => {
    if (!props.userDBEntry) return;
    if (!props.userDBEntry.selected_gi_timeslot) {
      setIsLoadingGroupTimes(true);
      httpsCallable(functions, "getGITimes")({ type: "group" })
        .then((res: any) => {
          setGroupTimes(res.data);
          setIsLoadingGroupTimes(false);
        })
        .catch(() => {
          setGroupTimes([]);
          setIsLoadingGroupTimes(false);
        });
    }
    if (!props.userDBEntry.selected_social_timeslot) {
      setIsLoadingSocialTimes(true);
      httpsCallable(functions, "getGITimes")({ type: "social" })
        .then((res: any) => {
          setSocialTimes(res.data);
          setIsLoadingSocialTimes(false);
        })
        .catch(() => {
          setSocialTimes([]);
          setIsLoadingSocialTimes(false);
        });
    }
  }, [functions, props.userDBEntry]);

  const needsGroupSelection = !props.userDBEntry?.selected_gi_timeslot;
  const needsSocialSelection = !props.userDBEntry?.selected_social_timeslot;
  const needsAnySelection = needsGroupSelection || needsSocialSelection;
  const isLoadingNeededTimes =
    (needsGroupSelection && isLoadingGroupTimes) ||
    (needsSocialSelection && isLoadingSocialTimes);
  const noTimesAvailableForNeededSelection =
    (needsGroupSelection && groupTimes.length === 0 && !isLoadingGroupTimes) ||
    (needsSocialSelection && socialTimes.length === 0 && !isLoadingSocialTimes);
  const bothConfirmed =
    !!props.userDBEntry?.selected_gi_timeslot &&
    !!props.userDBEntry?.selected_social_timeslot;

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
                  Social & Group Interviews
                </span>
              </div>
            </h2>

            <div className="mt-8 space-y-6">
              {needsAnySelection ? (
                <p className="text-lg leading-8 text-slate-700">
                  Please select one timeslot for{" "}
                  <strong>Social Night</strong> (Wednesday) and one for{" "}
                  <strong>Group Interview</strong> (Thursday). Each event has two
                  available times.
                </p>
              ) : (
                <p className="text-lg leading-8 text-slate-700">
                  Your timeslots are confirmed. Please review the event details
                  below before attending.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div className="rounded-xl bg-blue-50 px-4 py-3 border border-blue-100">
                  <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide mb-1">
                    Social Night
                  </p>
                  <p className="text-lg font-bold text-slate-900">Tech F281</p>
                  <p className="text-xs text-slate-600 mt-1">{formatDate(dates.socialNight, true)}</p>
                </div>
                <div className="rounded-xl bg-blue-50 px-4 py-3 border border-blue-100">
                  <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide mb-1">
                    Group Interview
                  </p>
                  <p className="text-lg font-bold text-slate-900">Tech M345</p>
                  <p className="text-xs text-slate-600 mt-1">
                    {formatDate(dates.groupInterviews, true)} · Laptop required
                  </p>
                </div>
                <div className="rounded-xl bg-blue-50 px-4 py-3 border border-blue-100">
                  <p className="text-sm font-semibold text-blue-600 uppercase tracking-wide mb-1">
                    Dress Code
                  </p>
                  <p className="text-lg font-bold text-slate-900">Business Casual</p>
                  <p className="text-xs text-slate-600 mt-1">Required for both events</p>
                </div>
              </div>
            </div>

            {needsAnySelection && isLoadingNeededTimes && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <div className="animate-spin">
                  <ClockIcon className="h-6 w-6 text-blue-600" />
                </div>
                <p className="text-lg font-medium text-blue-700">
                  Loading available timeslots...
                </p>
              </div>
            )}

            {needsAnySelection &&
              !isLoadingNeededTimes &&
              noTimesAvailableForNeededSelection && (
                <div className="mt-8 rounded-xl bg-amber-50 border border-amber-200 px-6 py-4">
                  <p className="text-base font-semibold text-amber-800">
                    No available timeslots right now for one or more required
                    events.
                  </p>
                  <p className="mt-1 text-sm text-amber-700">
                    Please check back soon or contact help@ktpnu.com.
                  </p>
                </div>
              )}

            {bothConfirmed && (
              <div className="mt-8 space-y-6">
                <div className="rounded-2xl border border-blue-200 bg-blue-50 px-6 py-6 sm:px-8 sm:py-8">
                  <div className="flex items-center justify-center gap-3 mb-5">
                    <CheckCircleIcon className="h-6 w-6 text-blue-600" />
                    <p className="text-lg font-bold text-slate-900">
                      Time Slots Confirmed
                    </p>
                  </div>

                  <div className="space-y-4 text-left">
                    <div className="rounded-xl border border-blue-100 bg-white px-4 py-4">
                      <p className="text-sm font-semibold text-slate-600 uppercase mb-1">
                        Social Event
                      </p>
                      <p className="text-xl font-bold text-slate-900">
                        {props.userDBEntry.selected_social_timeslot}
                      </p>
                    </div>
                    <div className="rounded-xl border border-blue-100 bg-white px-4 py-4">
                      <p className="text-sm font-semibold text-slate-600 uppercase mb-1">
                        Group Interview
                      </p>
                      <p className="text-xl font-bold text-slate-900">
                        {props.userDBEntry.selected_gi_timeslot}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-blue-200 bg-blue-50 px-6 py-4 text-left">
                  <p className="text-sm font-semibold text-blue-700 uppercase tracking-wide mb-2">
                    Preparation
                  </p>
                  <ul className="text-base leading-7 text-slate-700 space-y-2 list-disc list-inside">
                    <li>Bring a charged laptop to the group interview.</li>
                    <li>Arrive on time in business casual attire.</li>
                    <li>
                      Contact help@ktpnu.com if you need to reschedule.
                    </li>
                  </ul>
                </div>
              </div>
            )}

            {needsSocialSelection && socialTimes.length > 0 && (
              <div className="mt-8 text-left">
                <p className="text-sm font-semibold text-blue-700 uppercase tracking-wide mb-1">
                  Social Night · {formatDate(dates.socialNight, true)}
                </p>
                <p className="text-sm text-slate-600 mb-2">
                  Tech F281 · choose one of two times
                </p>
                <TimeSelections
                  times={socialTimes}
                  userDBEntry={props.userDBEntry}
                  selectMethod={"social_interviews"}
                  name={"Social Night"}
                  layout="grid"
                />
              </div>
            )}

            {needsGroupSelection && groupTimes.length > 0 && (
              <div className="mt-8 text-left">
                <p className="text-sm font-semibold text-blue-700 uppercase tracking-wide mb-1">
                  Group Interview · {formatDate(dates.groupInterviews, true)}
                </p>
                <p className="text-sm text-slate-600 mb-2">
                  Tech M345 · choose one of two times
                </p>
                <TimeSelections
                  times={groupTimes}
                  userDBEntry={props.userDBEntry}
                  selectMethod={"group_interviews"}
                  name={"Group Interviews"}
                  layout="grid"
                />
              </div>
            )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
