import { useContext, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { child, get, onValue, ref, set } from "firebase/database";
import { FirebaseContext } from "@framework/FirebaseContext";
import Swal from "sweetalert2";
import {
  DELIB_ROUNDS,
  getDelibRound,
  isInDelibRound,
  isRoundUnlocked,
} from "@delib/delibRounds";
import { emailKey, isNorthwesternEmail } from "@delib/voterAccess";
import StarIcon from "@delib/StarIcon";

type Applicant = {
  uid: string;
  fullName: string;
  major?: string;
  grade?: string;
  PfpURL?: string;
};

const DEFAULT_STARS = 3;

const STAR_THEME: Record<number, { fill: string; empty: string }> = {
  1: { fill: "#ef4444", empty: "#fecaca" }, // red
  2: { fill: "#f97316", empty: "#fed7aa" }, // orange
  3: { fill: "#eab308", empty: "#fef08a" }, // yellow
  4: { fill: "#38bdf8", empty: "#bae6fd" }, // light blue
  5: { fill: "#39ff14", empty: "#bbf7d0" }, // neon green
};

function StarPicker(props: {
  value: number;
  onChange: (stars: number) => void;
  disabled?: boolean;
}) {
  const theme = STAR_THEME[props.value] || STAR_THEME[DEFAULT_STARS];
  return (
    <div className="flex shrink-0 items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => {
        const active = n <= props.value;
        return (
          <button
            key={n}
            type="button"
            disabled={props.disabled}
            onClick={() => props.onChange(n)}
            className="flex h-8 w-8 items-center justify-center rounded-md transition hover:opacity-90 disabled:opacity-60"
            style={{
              backgroundColor: active ? theme.fill : theme.empty,
              color: active ? "#111827" : "#9ca3af",
            }}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
          >
            <StarIcon className="h-4 w-4" />
          </button>
        );
      })}
    </div>
  );
}

export default function VoteRound(props: { user: any }) {
  const { roundId } = useParams();
  const firebase = useContext(FirebaseContext).firebase;
  const database = useContext(FirebaseContext).database;
  const round = getDelibRound(roundId);
  const voterKey = emailKey((props.user?.email || "").trim().toLowerCase());
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [myVotes, setMyVotes] = useState<Record<string, number>>({});
  const [votesReady, setVotesReady] = useState(false);
  const [canVote, setCanVote] = useState(false);
  const [denyReason, setDenyReason] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    if (!props.user || !roundId || !round || !voterKey) return undefined;

    let cancelled = false;

    async function checkVoterAccess() {
      const email = (props.user.email || "").trim().toLowerCase();
      if (!isNorthwesternEmail(email)) {
        if (!cancelled) {
          setCanVote(false);
          setDenyReason("Sign in with your Northwestern email to vote.");
        }
        return;
      }

      try {
        const memberSnap = await get(
          child(ref(database), `ktp_member_emails/${emailKey(email)}`)
        );
        const isMember = memberSnap.exists() && memberSnap.val() === true;
        if (!cancelled) {
          setCanVote(isMember);
          setDenyReason(
            isMember
              ? null
              : "Only KTP members with a nuKTPsite account can vote. Ask an admin if you should be on the member list."
          );
        }
      } catch {
        if (!cancelled) {
          setCanVote(false);
          setDenyReason("Could not verify member access. Try signing in again.");
        }
      }
    }

    checkVoterAccess();

    const metaUnsub = onValue(child(ref(database), "delib_rounds"), (snap) => {
      const data = snap.val() || {};
      const published: Record<string, boolean> = {};
      DELIB_ROUNDS.forEach((r) => {
        published[r.id] = !!data[r.id]?.published;
      });
      setUnlocked(isRoundUnlocked(roundId, published));
    });

    const usersUnsub = onValue(child(ref(database), "rush_users"), (snap) => {
      const users = snap.val() || {};
      const list: Applicant[] = Object.keys(users)
        .filter((uid) => isInDelibRound(users[uid], roundId))
        .map((uid) => {
          const u = users[uid];
          return {
            uid,
            fullName: u.fullName,
            major: u.major,
            grade: u.grade,
            PfpURL: u.PfpURL,
          };
        });
      list.sort((a, b) => a.fullName.localeCompare(b.fullName));
      setApplicants(list);
    });

    // Key votes by NU email so each person gets exactly one ballot (not per auth uid).
    const votesUnsub = onValue(
      child(ref(database), `delib_votes/${roundId}/${voterKey}`),
      (snap) => {
        const votes = snap.val() || {};
        const mapped: Record<string, number> = {};
        Object.keys(votes).forEach((applicantUid) => {
          mapped[applicantUid] = Number(votes[applicantUid].stars) || 0;
        });
        setMyVotes(mapped);
        setVotesReady(true);
      }
    );

    return () => {
      cancelled = true;
      metaUnsub();
      usersUnsub();
      votesUnsub();
    };
  }, [database, props.user, round, roundId, voterKey]);

  // Persist default 3★ for anyone not yet rated (overwrite only).
  useEffect(() => {
    if (!props.user || !roundId || !voterKey || !canVote || !unlocked || !votesReady)
      return;
    const missing = applicants.filter((a) => !(myVotes[a.uid] > 0));
    if (missing.length === 0) return;

    missing.forEach((a) => {
      set(
        child(ref(database), `delib_votes/${roundId}/${voterKey}/${a.uid}`),
        { stars: DEFAULT_STARS, updatedAt: Date.now() }
      ).catch(() => {});
    });
  }, [
    applicants,
    canVote,
    database,
    myVotes,
    props.user,
    roundId,
    unlocked,
    votesReady,
    voterKey,
  ]);

  const ratedCount = useMemo(
    () => applicants.filter((a) => (myVotes[a.uid] || 0) > 0).length,
    [applicants, myVotes]
  );

  async function saveVote(applicantUid: string, stars: number) {
    if (!props.user || !roundId || !voterKey || !canVote || !unlocked) return;
    const next = Math.min(5, Math.max(1, Math.round(stars)));
    setSaving(applicantUid);
    try {
      await set(
        child(
          ref(database),
          `delib_votes/${roundId}/${voterKey}/${applicantUid}`
        ),
        { stars: next, updatedAt: Date.now() }
      );
    } catch (e: any) {
      Swal.fire({
        icon: "error",
        title: "Could not save vote",
        text: e?.message || "Check your permissions and try again.",
      });
    } finally {
      setSaving(null);
    }
  }

  if (!round) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f3fb] text-[#5c4a72]">
        Unknown voting round.
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f3fb] text-[#211235]">
      <header className="border-b border-[#c4b4d8] bg-white">
        <div className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4e2a84]">
            Deliberations vote
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight sm:text-3xl">
            {round.name}
          </h1>
          <p className="mt-1 text-sm text-[#5c4a72]">
            Rate each applicant 1–5 stars (default 3). Progress: {ratedCount}/
            {applicants.length}
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
        {!unlocked && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            This round unlocks after the previous round’s results are published.
          </div>
        )}

        {denyReason && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {denyReason}
          </div>
        )}

        <ul className="mt-3 space-y-2">
          {unlocked &&
            canVote &&
            applicants.map((a) => {
              const stars = myVotes[a.uid] || DEFAULT_STARS;
              return (
                <li
                  key={a.uid}
                  className="rounded-xl border border-[#c4b4d8] bg-white px-3.5 py-3"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        a.PfpURL ||
                        "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/Windows_10_Default_Profile_Picture.svg/1200px-Windows_10_Default_Profile_Picture.svg.png"
                      }
                      alt=""
                      className="h-10 w-10 shrink-0 rounded-full object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold leading-tight text-[#211235]">
                        {a.fullName}
                      </p>
                      <p className="truncate text-xs leading-snug text-[#5c4a72]">
                        {[a.major, a.grade].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </div>
                    <StarPicker
                      value={stars}
                      disabled={saving === a.uid}
                      onChange={(next) => saveVote(a.uid, next)}
                    />
                  </div>
                </li>
              );
            })}
        </ul>

        {unlocked && canVote && applicants.length === 0 && (
          <p className="mt-8 text-center text-sm text-[#5c4a72]">
            No applicants in this round yet.
          </p>
        )}

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() =>
              firebase
                .auth()
                .signOut()
                .then(() => (window.location.href = "/login#delibs"))
            }
            className="text-sm font-medium text-[#4e2a84] underline"
          >
            Sign out
          </button>
        </div>
      </main>
    </div>
  );
}
