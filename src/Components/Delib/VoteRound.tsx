import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { child, get, onValue, ref, serverTimestamp, set, update } from "firebase/database";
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
import { Avatar, AvatarFallback, AvatarImage } from "@/Components/ui/avatar";
import { Textarea } from "@/Components/ui/textarea";
import { Toggle } from "@/Components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/Components/ui/toggle-group";
import { Alert, AlertDescription } from "@/Components/ui/alert";
import { ApplicantRow, RATING_ACTIVE_COLORS, RoundSelect, SearchInput } from "@delib/Sidebar";

type Applicant = ProfileType & { uid: string };
type Vote = { stars: number; note?: string; anonymous?: boolean; updatedAt?: number };

function VoteHeader(props: {
  applicant: Applicant;
  vote?: Vote;
  readOnly?: boolean;
  onSubmit: (vote: Vote) => Promise<boolean>;
  onClear: () => Promise<boolean>;
}) {
  const [stars, setStars] = useState(props.vote?.stars || 0);
  const [note, setNote] = useState(props.vote?.note || "");
  const [anonymous, setAnonymous] = useState(!!props.vote?.anonymous);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const pendingNote = useRef<number | undefined>(undefined);

  useEffect(() => {
    setStars(props.vote?.stars || 0);
    setAnonymous(!!props.vote?.anonymous);
  }, [props.vote?.stars, props.vote?.anonymous]);

  useEffect(() => {
    if (pendingNote.current === undefined) setNote(props.vote?.note ?? "");
  }, [props.vote?.note]);

  function cancelAutosave() {
    window.clearTimeout(pendingNote.current);
    pendingNote.current = undefined;
  }

  useEffect(() => cancelAutosave, [props.readOnly]);

  async function persist(next: { stars: number; note: string; anonymous: boolean }) {
    // An immediate save includes the current draft. Don't replay it in the previous mode.
    cancelAutosave();
    if (props.readOnly) return;
    if (!next.stars && !next.note.trim()) {
      setStatus("saving");
      await props.onClear();
      setStatus("idle");
      return;
    }
    setStatus("saving");
    const ok = await props.onSubmit(next);
    setStatus(ok ? "saved" : "idle");
  }

  return (
    <div className="sticky top-0 z-10 grid grid-cols-[auto_1fr] items-start gap-x-4 gap-y-2 border-b bg-background px-4 py-3 md:gap-x-6 md:gap-y-3 md:p-5">
      <div className="self-center md:row-span-2">
        <Avatar className="size-16 shrink-0 shadow-sm md:size-28 lg:size-32">
          <AvatarImage
            src={props.applicant.PfpURL}
            alt={props.applicant.fullName ? `${props.applicant.fullName} profile` : "Applicant profile"}
            className="object-cover"
          />
          <AvatarFallback className="text-xl font-semibold md:text-2xl">
            {props.applicant.fullName
              ?.split(" ")
              .map((w) => w[0])
              .join("")
              .slice(0, 2) || "?"}
          </AvatarFallback>
        </Avatar>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="min-w-0 text-lg font-bold wrap-anywhere md:truncate md:text-xl">{props.applicant.fullName}</h2>
          <span className="shrink-0 text-xs text-muted-foreground md:hidden">
            {props.readOnly
              ? "Read-only"
              : status === "saving"
                ? "Saving..."
                : status === "saved" || stars || note.trim()
                  ? "Saved"
                  : ""}
          </span>
        </div>
        <div className="flex items-center gap-2 md:flex-wrap md:gap-3">
          <ToggleGroup
            type="single"
            variant="outline"
            spacing={0}
            className={cn("min-w-0 flex-1 md:w-64 md:flex-none", props.readOnly && "pointer-events-none")}
            value={stars ? String(stars) : ""}
            onValueChange={(v) => {
              if (props.readOnly) return;
              if (!v) {
                setStars(0);
                if (!note.trim()) setAnonymous(false);
                void persist({ stars: 0, note, anonymous });
                return;
              }
              const nextStars = Number(v);
              setStars(nextStars);
              void persist({ stars: nextStars, note, anonymous });
            }}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <ToggleGroupItem
                key={n}
                value={String(n)}
                className={cn("h-8 flex-1 text-sm", RATING_ACTIVE_COLORS[n])}
              >
                {n}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <Toggle
            variant="outline"
            aria-label="Anonymous"
            title="Anonymous"
            className={cn("shrink-0 px-2 md:px-2.5", props.readOnly && "pointer-events-none")}
            pressed={anonymous}
            onPressedChange={(nextAnon) => {
              if (props.readOnly) return;
              setAnonymous(nextAnon);
              if (stars || note.trim() || props.vote) {
                void persist({ stars, note, anonymous: nextAnon });
              }
            }}
          >
            <EyeOffIcon className="size-4" />
            <span className="hidden md:inline">Anonymous</span>
          </Toggle>
          <span className="hidden text-xs text-muted-foreground md:inline">
            {props.readOnly
              ? "Round published (read-only)"
              : status === "saving"
                ? "Saving..."
                : status === "saved" || stars || note.trim()
                  ? "Saved"
                  : ""}
          </span>
        </div>
      </div>
      <div className="col-span-2 md:col-span-1 md:col-start-2">
        <Textarea
          value={note}
          readOnly={props.readOnly}
          onChange={(e) => {
            const draft = e.target.value;
            setNote(draft);
            cancelAutosave();
            pendingNote.current = window.setTimeout(() => {
              void persist({ stars, note: draft, anonymous });
            }, 450);
          }}
          onBlur={(e) => {
            if (e.relatedTarget?.matches('[aria-label="Anonymous"]')) return;
            if (pendingNote.current !== undefined) {
              void persist({ stars, note, anonymous });
            }
          }}
          rows={3}
          maxLength={500}
          placeholder="Brief justification (auto-saves)"
        />
      </div>
    </div>
  );
}

export default function VoteRound(props: { user: any }) {
  const { roundId } = useParams();
  // A previous round or account must never supply the alias or votes for this one.
  return <RoundBallot key={JSON.stringify([props.user?.uid, roundId])} user={props.user} roundId={roundId} />;
}

function RoundBallot(props: { user: any; roundId?: string }) {
  const { roundId } = props;
  const navigate = useNavigate();
  const { database } = useContext(FirebaseContext);
  const role = useRole(props.user);
  const round = getDelibRound(roundId);
  const voterKey = emailKey((props.user?.email || "").trim().toLowerCase());
  const [allUsers, setAllUsers] = useState<Record<string, any>>({});
  const [namedVotes, setNamedVotes] = useState<Record<string, Vote> | null>(null);
  const [anonVotes, setAnonVotes] = useState<Record<string, Vote> | null>(null);
  const [anonAlias, setAnonAlias] = useState<string | null>(null);
  const canVote = !!anonAlias && namedVotes !== null && anonVotes !== null;
  const [denyReason, setDenyReason] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [published, setPublished] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [recentUids, setRecentUids] = useState<string[]>([]);

  const myVotes = useMemo(() => {
    const merged: Record<string, Vote> = { ...namedVotes };
    Object.entries(anonVotes ?? {}).forEach(([uid, v]) => {
      // Prefer the latest entry in older data, keeping ties anonymous.
      if ((v.updatedAt ?? 0) >= (merged[uid]?.updatedAt ?? 0)) {
        merged[uid] = { ...v, anonymous: true };
      }
    });
    return merged;
  }, [namedVotes, anonVotes]);

  function generateUuid(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID().toLowerCase();
    }
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  useEffect(() => {
    if (!props.user || !roundId || !round || !voterKey) return undefined;

    let cancelled = false;
    let unsubscribeNamed: (() => void) | undefined;
    let unsubscribeAnon: (() => void) | undefined;

    function accessError() {
      if (cancelled) return;
      setAnonAlias(null);
      setDenyReason("Could not load your votes. Please refresh and try again.");
    }

    async function loadBallot() {
      if (!isNorthwesternEmail(props.user.email)) {
        setDenyReason("Sign in with your Northwestern email to vote.");
        return;
      }
      const member = await get(ref(database, `ktp_member_emails/${voterKey}`));
      if (cancelled) return;
      if (member.val() !== true) {
        setDenyReason("Only KTP members with a nuKTPsite account can vote. Ask an admin if you should be on the member list.");
        return;
      }

      // Both paths must be known before any save, including named votes and clears.
      const authName = (props.user?.displayName || "").trim().slice(0, 120);
      const nameRef = ref(database, `ktp_member_names/${voterKey}`);
      const aliasRef = ref(database, `voter_aliases/${props.user.uid}`);
      const [aliasSnap, nameSnap] = await Promise.all([
        get(aliasRef),
        authName ? get(nameRef).catch((): null => null) : Promise.resolve(null),
      ]);
      if (cancelled) return;
      if (authName && nameSnap && !nameSnap.exists()) {
        set(nameRef, authName).catch(() => {});
      }
      let alias = aliasSnap.val();
      if (cancelled) return;
      if (alias === null) {
        alias = generateUuid();
        try {
          await set(aliasRef, alias);
        } catch {
          // Another tab may have created the immutable alias first.
          alias = (await get(aliasRef)).val();
        }
      }
      if (cancelled) return;
      if (typeof alias !== "string" || !alias) throw new Error("Missing voting alias");
      setAnonAlias(alias);
      setDenyReason(null);
      unsubscribeNamed = onValue(ref(database, `delib_votes/${roundId}/${voterKey}`),
        (snapshot) => setNamedVotes(snapshot.val() ?? {}), accessError);
      unsubscribeAnon = onValue(ref(database, `delib_votes_anon/${roundId}/${alias}`),
        (snapshot) => setAnonVotes(snapshot.val() ?? {}), accessError);
    }

    loadBallot().catch(accessError);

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
      setAllUsers(snap.val() || {});
    });

    return () => {
      cancelled = true;
      metaUnsub();
      usersUnsub();
      unsubscribeNamed?.();
      unsubscribeAnon?.();
    };
  }, [database, props.user, round, roundId, voterKey]);

  const isPublished = roundId ? !!published[roundId] : false;
  const applicants = useMemo(() => {
    if (!roundId) return [];
    const list: Applicant[] = Object.keys(allUsers)
      .filter((uid) =>
        isInDelibRound(allUsers[uid], roundId, { includeDropped: isPublished })
      )
      .map((uid) => ({ ...allUsers[uid], uid }));
    list.sort((a, b) => a.fullName.localeCompare(b.fullName));
    return list;
  }, [allUsers, roundId, isPublished]);
  const selected = applicants.find((a) => a.uid === selectedUid);
  const visible = applicants.filter((a) =>
    a.fullName.toLowerCase().includes(search.trim().toLowerCase())
  );

  const recentApplicants = useMemo(() => {
    const byUid = new Map(applicants.map((a) => [a.uid, a]));
    const ordered: Applicant[] = [];
    const seen = new Set<string>();
    const push = (uid: string) => {
      const app = byUid.get(uid);
      if (app && !seen.has(uid)) {
        seen.add(uid);
        ordered.push(app);
      }
    };
    recentUids.forEach(push);
    Object.entries(myVotes)
      .sort(([, a], [, b]) => (b?.updatedAt || 0) - (a?.updatedAt || 0))
      .forEach(([uid]) => push(uid));
    applicants.forEach((a) => push(a.uid));
    return ordered.slice(0, 8);
  }, [applicants, recentUids, myVotes]);

  const mobileActive = selected || recentApplicants[0] || null;

  function openMobileApplicant(uid: string) {
    setSelectedUid(uid);
    setRecentUids((prev) => [uid, ...prev.filter((id) => id !== uid)].slice(0, 8));
    setSearch("");
  }

  const votedCount = applicants.filter((a) => !!myVotes[a.uid]?.stars).length;

  function keepRecent(uid: string) {
    setRecentUids((prev) => (prev.includes(uid) ? prev : [uid, ...prev]).slice(0, 8));
  }

  async function saveVote(applicantUid: string, vote: Vote | null) {
    if (!canVote || !unlocked || isPublished) return false;
    keepRecent(applicantUid);
    const payload = vote && { stars: vote.stars, note: vote.note ?? "", updatedAt: serverTimestamp() };
    try {
      // Replace both paths atomically so switching modes cannot leave an old score.
      await update(ref(database), {
        [`delib_votes/${roundId}/${voterKey}/${applicantUid}`]:
          vote && !vote.anonymous ? { ...payload, anonymous: false } : null,
        [`delib_votes_anon/${roundId}/${anonAlias}/${applicantUid}`]:
          vote?.anonymous ? payload : null,
      });
      return true;
    } catch (e: any) {
      Swal.fire({
        icon: "error",
        title: vote ? "Could not save vote" : "Could not remove vote",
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

  const notice = denyReason ?? (!canVote
    ? "Loading your votes..."
    : !unlocked ? "This round unlocks after the previous round’s results are published." : null);

  return (
    <div className="flex h-screen flex-col bg-muted">
      <div className="hidden shrink-0 md:block">
        <PortalNav
          tabs={ROLE_TABS[role === "admin" ? "admin" : "voter"]}
          active="vote"
          onSelect={(key) => key === "delibs" && navigate("/delibs")}
          pfp={allUsers[props.user?.uid]?.PfpURL}
          email={props.user?.email}
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col md:hidden">
        <div className="flex flex-col gap-2 border-b bg-background px-3 py-1.5">
          <div className="grid grid-cols-[3fr_5fr] items-center gap-2">
            <div className="min-w-0 [&_button]:!h-10 [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate">
              <RoundSelect
                value={roundId}
                published={published}
                onChange={(id) => {
                  setSelectedUid(null);
                  navigate(`/vote/${id}`);
                }}
              />
            </div>
            <div className="min-w-0 [&_[data-slot=input-group]]:h-10">
              <SearchInput value={search} onChange={setSearch} />
            </div>
          </div>
          {isPublished && unlocked && canVote && (
            <p className="text-xs text-muted-foreground">
              Read-only Votes (Round Published)
            </p>
          )}
          {unlocked && canVote && search.trim() && (
            <ul className="max-h-48 overflow-y-auto rounded-md border bg-background">
              {visible.length ? (
                visible.map((a) => (
                  <li key={a.uid} className="border-b last:border-b-0">
                    <button
                      type="button"
                      onClick={() => openMobileApplicant(a.uid)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted"
                    >
                      <span className="truncate font-medium">{a.fullName}</span>
                      {myVotes[a.uid] && (
                        <span className="ml-2 text-xs font-semibold text-green-600">
                          {myVotes[a.uid].stars}★
                        </span>
                      )}
                    </button>
                  </li>
                ))
              ) : (
                <li className="px-3 py-2 text-xs text-muted-foreground">
                  No matching applicants.
                </li>
              )}
            </ul>
          )}
        </div>

        {!notice && unlocked && canVote && recentApplicants.length > 0 && (
          <div className="flex shrink-0 overflow-x-auto border-b bg-muted/60 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {recentApplicants.map((a) => {
              const active = a.uid === mobileActive?.uid;
              return (
                <button
                  key={a.uid}
                  type="button"
                  onClick={() => setSelectedUid(a.uid)}
                  className={cn(
                    "flex h-17 w-[19%] min-w-0 shrink-0 flex-col items-center justify-center gap-1 border-r border-border/60 px-1 transition-colors last:border-r-0",
                    active
                      ? "bg-background text-foreground shadow-[inset_0_-2px_0_0_var(--color-primary)]"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Avatar className="size-11 shrink-0">
                    <AvatarImage src={a.PfpURL} className="object-cover" />
                    <AvatarFallback className="text-xs font-semibold">
                      {a.fullName
                        .split(" ")
                        .map((w) => w[0])
                        .join("")
                        .slice(0, 2)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="w-full truncate text-center text-[11px] leading-none font-medium">
                    {a.fullName.split(" ")[0]}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <main className="min-h-0 flex-1 overflow-y-auto bg-background">
          {notice ? (
            <div className="p-4">
              <Alert>
                <AlertDescription>{notice}</AlertDescription>
              </Alert>
            </div>
          ) : !mobileActive ? (
            <p className="mt-8 px-4 text-center text-sm text-muted-foreground">
              {applicants.length
                ? "Select an applicant."
                : "No applicants in this round yet."}
            </p>
          ) : (
            <>
              <VoteHeader
                key={`mobile-${mobileActive.uid}`}
                applicant={mobileActive}
                vote={myVotes[mobileActive.uid]}
                readOnly={isPublished}
                onSubmit={(vote) => saveVote(mobileActive.uid, vote)}
                onClear={() => saveVote(mobileActive.uid, null)}
              />
              <ApplicantDetails user={mobileActive} hideAvatar />
            </>
          )}
        </main>
      </div>

      <div className="hidden min-h-0 flex-1 md:flex">
      <aside className="flex w-[29rem] shrink-0 flex-col border-r bg-background lg:w-[33rem]">
        <div className="flex flex-col gap-2 border-b p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Voting
          </p>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <RoundSelect
                value={roundId}
                published={published}
                onChange={(id) => {
                  setSelectedUid(null);
                  navigate(`/vote/${id}`);
                }}
              />
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium">
              <span className="flex items-center gap-2 rounded-md border border-purple-300 bg-purple-100 px-2.5 py-1.5 text-purple-950 tabular-nums">
                <span>Voted</span>
                <strong className="text-sm font-bold leading-none">{votedCount}</strong>
              </span>
              <span className="flex items-center gap-2 rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1.5 text-slate-800 tabular-nums">
                <span>Total</span>
                <strong className="text-sm font-bold leading-none">{applicants.length}</strong>
              </span>
            </div>
          </div>
          <SearchInput value={search} onChange={setSearch} />
          {isPublished && unlocked && canVote && (
            <p className="text-xs text-muted-foreground">
              Read-only Votes (Round Published)
            </p>
          )}
        </div>
        {notice && (
          <div className="p-4 md:hidden">
            <Alert>
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          </div>
        )}
        <ul className="flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {unlocked &&
            canVote &&
            visible.map((a) => {
              const vote = myVotes[a.uid];
              return (
                <ApplicantRow
                  key={a.uid}
                  applicant={a}
                  selected={a.uid === selectedUid}
                  onClick={() => setSelectedUid(a.uid)}
                >
                  <div className="hidden shrink-0 items-center gap-1.5 md:flex">
                    <ToggleGroup
                      type="single"
                      variant="outline"
                      size="sm"
                      spacing={0}
                      className={cn(isPublished && "pointer-events-none")}
                      value={vote?.stars ? String(vote.stars) : ""}
                      onValueChange={(v) => {
                        if (isPublished) return;
                        if (!v) {
                          if (vote?.note?.trim()) {
                            void saveVote(a.uid, {
                              stars: 0,
                              note: vote.note,
                              anonymous: !!vote.anonymous,
                            });
                          } else {
                            void saveVote(a.uid, null);
                          }
                          return;
                        }
                        void saveVote(a.uid, {
                          stars: Number(v),
                          note: vote?.note ?? "",
                          anonymous: !!vote?.anonymous,
                        });
                      }}
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <ToggleGroupItem
                          key={n}
                          value={String(n)}
                          className={cn("h-9 w-9 px-0 text-sm", RATING_ACTIVE_COLORS[n])}
                        >
                          {n}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </div>
                  {vote?.stars ? (
                    <div className="flex shrink-0 items-center gap-1 md:hidden">
                      <span className="text-xs font-semibold tabular-nums text-green-600">
                        {vote.stars}★
                      </span>
                      <CheckCircle2Icon className="size-4 text-green-600" />
                    </div>
                  ) : null}
                </ApplicantRow>
              );
            })}
        </ul>
      </aside>

      {notice || !selected ? (
        <main className="hidden flex-1 p-6 md:block">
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
        <main className="min-h-0 flex-1 overflow-y-auto bg-background">
          <VoteHeader
            key={selected.uid}
            applicant={selected}
            vote={myVotes[selected.uid]}
            readOnly={isPublished}
            onSubmit={(vote) => saveVote(selected.uid, vote)}
            onClear={() => saveVote(selected.uid, null)}
          />
          <ApplicantDetails user={selected} hideAvatar />
        </main>
      )}
      </div>
    </div>
  );
}
