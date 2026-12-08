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
import ApplicantDetails from "@delib/ApplicantDetails";
import PortalNav from "@framework/PortalNav";
import { ROLE_TABS, useRole } from "@framework/roles";
import { CheckCircle2Icon, EyeOffIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/Components/ui/button";
import { Textarea } from "@/Components/ui/textarea";
import { Toggle } from "@/Components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/Components/ui/toggle-group";
import { Alert, AlertDescription } from "@/Components/ui/alert";
import { ApplicantRow, RoundSelect, SearchInput } from "@delib/Sidebar";

type Applicant = ProfileType & { uid: string };
type Vote = { stars: number; note?: string; anonymous?: boolean };

function VotePanel(props: {
  applicant: Applicant;
  vote?: Vote;
  onSubmit: (vote: Vote) => Promise<boolean>;
}) {
  const [stars, setStars] = useState(props.vote?.stars || 0);
  const [note, setNote] = useState(props.vote?.note || "");
  const [anonymous, setAnonymous] = useState(!!props.vote?.anonymous);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <form
      className="flex w-80 shrink-0 flex-col gap-4 border-l bg-background p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        const ok = await props.onSubmit({ stars, note: note.trim(), anonymous });
        setSaving(false);
        if (!ok) return;
        setSaved(true);
        setTimeout(() => setSaved(false), 1500);
      }}
    >
      <h2 className="text-lg font-bold">{props.applicant.fullName}</h2>
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={0}
        className="w-full"
        value={stars ? String(stars) : ""}
        onValueChange={(v) => v && setStars(Number(v))}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <ToggleGroupItem key={n} value={String(n)} className="flex-1">
            {n}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <Textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={8}
        maxLength={500}
        placeholder="Brief justification"
      />
      <Toggle variant="outline" pressed={anonymous} onPressedChange={setAnonymous}>
        <EyeOffIcon data-icon="inline-start" />
        Anonymous
      </Toggle>
      <Button
        type="submit"
        disabled={!stars || saving}
        className={cn(saved && "bg-green-600 hover:bg-green-600")}
      >
        {saved ? "Saved" : props.vote ? "Update vote" : "Submit vote"}
      </Button>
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
      <div className="flex min-h-screen items-center justify-center bg-muted text-muted-foreground">
        Unknown voting round.
      </div>
    );
  }

  const notice = !unlocked
    ? "This round unlocks after the previous round’s results are published."
    : denyReason;

  return (
    <div className="flex h-screen flex-col bg-muted">
      <PortalNav
        tabs={ROLE_TABS[role === "admin" ? "admin" : "voter"]}
        active="vote"
        onSelect={(key) => key === "delibs" && navigate("/delibs")}
        email={props.user?.email}
      />
      <div className="flex min-h-0 flex-1">
      <aside className="flex w-80 shrink-0 flex-col border-r bg-background">
        <div className="flex flex-col gap-2 border-b p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Voting
          </p>
          <RoundSelect
            value={roundId}
            published={published}
            onChange={(id) => {
              setSelectedUid(null);
              navigate(`/vote/${id}`);
            }}
          />
          <SearchInput value={search} onChange={setSearch} />
        </div>
        <ul className="flex-1 overflow-y-auto">
          {unlocked &&
            canVote &&
            visible.map((a) => (
              <ApplicantRow
                key={a.uid}
                applicant={a}
                selected={a.uid === selectedUid}
                onClick={() => setSelectedUid(a.uid)}
              >
                {myVotes[a.uid] && (
                  <CheckCircle2Icon className="size-5 shrink-0 text-green-600" />
                )}
              </ApplicantRow>
            ))}
        </ul>
      </aside>

      {notice || !selected ? (
        <main className="flex-1 p-6">
          {notice ? (
            <Alert>
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          ) : (
            <p className="mt-8 text-center text-sm text-muted-foreground">
              {applicants.length
                ? "Select an applicant."
                : "No applicants in this round yet."}
            </p>
          )}
        </main>
      ) : (
        <>
          <main className="flex-1 overflow-y-auto bg-background">
            <ApplicantDetails user={selected} />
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
