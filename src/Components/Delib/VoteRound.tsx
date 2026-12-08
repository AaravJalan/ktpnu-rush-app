import { useContext, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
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
import ApplicantDetails from "@delib/ApplicantDetails";
import PortalNav from "@framework/PortalNav";
import { ROLE_TABS, useRole } from "@framework/roles";
import { CheckCircleIcon } from "@heroicons/react/20/solid";

type Applicant = ProfileType & { uid: string };
type Vote = { stars: number; note?: string };

const STAR_THEME: Record<number, { fill: string; empty: string }> = {
  0: { fill: "#e5e7eb", empty: "#e5e7eb" },
  1: { fill: "#ef4444", empty: "#fecaca" },
  2: { fill: "#f97316", empty: "#fed7aa" },
  3: { fill: "#eab308", empty: "#fef08a" },
  4: { fill: "#38bdf8", empty: "#bae6fd" },
  5: { fill: "#39ff14", empty: "#bbf7d0" },
};

function StarPicker(props: {
  value: number;
  onChange: (stars: number) => void;
}) {
  const theme = STAR_THEME[props.value];
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => {
        const active = n <= props.value;
        return (
          <button
            key={n}
            type="button"
            onClick={() => props.onChange(n)}
            className="flex h-10 w-10 items-center justify-center rounded-md transition hover:opacity-90"
            style={{
              backgroundColor: active ? theme.fill : theme.empty,
              color: active ? "#111827" : "#9ca3af",
            }}
            aria-label={`${n} star${n === 1 ? "" : "s"}`}
          >
            <StarIcon className="h-5 w-5" />
          </button>
        );
      })}
    </div>
  );
}

function VotePanel(props: {
  applicant: Applicant;
  vote?: Vote;
  onSubmit: (vote: Vote) => Promise<boolean>;
}) {
  const [stars, setStars] = useState(props.vote?.stars || 0);
  const [note, setNote] = useState(props.vote?.note || "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <form
      className="flex w-80 shrink-0 flex-col gap-4 border-l border-[#c4b4d8] bg-white p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        const ok = await props.onSubmit({ stars, note: note.trim() });
        setSaving(false);
        if (!ok) return;
        setSaved(true);
        setTimeout(() => setSaved(false), 1500);
      }}
    >
      <h2 className="text-lg font-bold">{props.applicant.fullName}</h2>
      <StarPicker value={stars} onChange={setStars} />
      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={8}
        maxLength={500}
        placeholder="Brief justification"
        className="block w-full rounded-md border-[#c4b4d8] text-sm focus:border-[#4e2a84] focus:ring-[#4e2a84]"
      />
      <button
        type="submit"
        disabled={!stars || saving}
        className={`rounded-md px-4 py-2 text-sm font-semibold text-white transition-colors disabled:opacity-50 ${
          saved ? "bg-green-600" : "bg-[#4e2a84]"
        }`}
      >
        {saved ? "Saved" : props.vote ? "Update vote" : "Submit vote"}
      </button>
    </form>
  );
}

export default function VoteRound(props: { user: any }) {
  const { roundId } = useParams();
  const navigate = useNavigate();
  const { database } = useContext(FirebaseContext);
  const role = useRole(props.user);
  const round = getDelibRound(roundId);
  const voterKey = emailKey((props.user?.email || "").trim().toLowerCase());
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [myVotes, setMyVotes] = useState<Record<string, Vote>>({});
  const [canVote, setCanVote] = useState(false);
  const [denyReason, setDenyReason] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [published, setPublished] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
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
      setPublished(published);
      setUnlocked(isRoundUnlocked(roundId, published));
    });

    const usersUnsub = onValue(child(ref(database), "rush_users"), (snap) => {
      const users = snap.val() || {};
      const list: Applicant[] = Object.keys(users)
        .filter((uid) => isInDelibRound(users[uid], roundId))
        .map((uid) => ({ ...users[uid], uid }));
      list.sort((a, b) => a.fullName.localeCompare(b.fullName));
      setApplicants(list);
    });

    const votesUnsub = onValue(
      child(ref(database), `delib_votes/${roundId}/${voterKey}`),
      (snap) => {
        setMyVotes(snap.val() || {});
      }
    );

    return () => {
      cancelled = true;
      metaUnsub();
      usersUnsub();
      votesUnsub();
    };
  }, [database, props.user, round, roundId, voterKey]);

  const selected = applicants.find((a) => a.uid === selectedUid);
  const visible = applicants.filter((a) =>
    a.fullName.toLowerCase().includes(search.trim().toLowerCase())
  );

  async function saveVote(applicantUid: string, vote: Vote) {
    try {
      await set(
        child(
          ref(database),
          `delib_votes/${roundId}/${voterKey}/${applicantUid}`
        ),
        { ...vote, updatedAt: Date.now() }
      );
      return true;
    } catch (e: any) {
      Swal.fire({
        icon: "error",
        title: "Could not save vote",
        text: e?.message || "Check your permissions and try again.",
      });
      return false;
    }
  }

  useEffect(() => {
    if (roundId || !props.user) return;
    get(child(ref(database), "delib_rounds")).then((snap) => {
      const rounds = snap.val() || {};
      const open =
        DELIB_ROUNDS.find((r) => !rounds[r.id]?.published) ||
        DELIB_ROUNDS[DELIB_ROUNDS.length - 1];
      navigate(`/vote/${open.id}`, { replace: true });
    });
  }, [database, navigate, props.user, roundId]);

  if (!roundId) return null;

  if (!round) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f3fb] text-[#5c4a72]">
        Unknown voting round.
      </div>
    );
  }

  const field =
    "block w-full rounded-md border-[#c4b4d8] py-1.5 text-sm focus:border-[#4e2a84] focus:ring-[#4e2a84]";
  const notice = !unlocked
    ? "This round unlocks after the previous round’s results are published."
    : denyReason;

  return (
    <div className="flex h-screen flex-col bg-[#f7f3fb] text-[#211235]">
      <PortalNav
        tabs={ROLE_TABS[role === "admin" ? "admin" : "voter"]}
        active="vote"
        onSelect={(key) => key === "delibs" && navigate("/delibs")}
        email={props.user?.email}
      />
      <div className="flex min-h-0 flex-1">
      <aside className="flex w-80 shrink-0 flex-col border-r border-[#c4b4d8] bg-white">
        <div className="space-y-2 border-b border-[#c4b4d8] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4e2a84]">
            Voting
          </p>
          <select
            value={roundId}
            onChange={(e) => {
              setSelectedUid(null);
              navigate(`/vote/${e.target.value}`);
            }}
            className={field}
          >
            {DELIB_ROUNDS.map((r) => {
              const open = isRoundUnlocked(r.id, published);
              return (
                <option key={r.id} value={r.id} disabled={!open}>
                  {r.name}
                  {!open ? " (locked)" : published[r.id] ? " (published)" : ""}
                </option>
              );
            })}
          </select>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            className={field}
          />
        </div>
        <ul className="flex-1 overflow-y-auto">
          {unlocked &&
            canVote &&
            visible.map((a) => (
              <li key={a.uid}>
                <button
                  type="button"
                  onClick={() => setSelectedUid(a.uid)}
                  className={`flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-[#f7f3fb] ${
                    a.uid === selectedUid ? "bg-[#ede5f7]" : ""
                  }`}
                >
                  <img
                    src={
                      a.PfpURL ||
                      "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/Windows_10_Default_Profile_Picture.svg/1200px-Windows_10_Default_Profile_Picture.svg.png"
                    }
                    alt=""
                    className="h-9 w-9 shrink-0 rounded-full object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {a.fullName}
                    </p>
                    <p className="truncate text-xs text-[#5c4a72]">
                      {[a.major, a.grade].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </div>
                  {myVotes[a.uid] && (
                    <CheckCircleIcon className="h-5 w-5 shrink-0 text-green-600" />
                  )}
                </button>
              </li>
            ))}
        </ul>
      </aside>

      {notice || !selected ? (
        <main className="flex-1 p-6">
          {notice ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {notice}
            </div>
          ) : (
            <p className="mt-8 text-center text-sm text-[#5c4a72]">
              {applicants.length
                ? "Select an applicant."
                : "No applicants in this round yet."}
            </p>
          )}
        </main>
      ) : (
        <>
          <main className="flex-1 overflow-y-auto bg-white">
            <ApplicantDetails
              isAdmin={false}
              user={selected}
              uid={selected.uid}
              database={null}
              swapTech={null}
            />
          </main>
          <VotePanel
            key={selected.uid}
            applicant={selected}
            vote={myVotes[selected.uid]}
            onSubmit={(vote) => saveVote(selected.uid, vote)}
          />
        </>
      )}
      </div>
    </div>
  );
}
