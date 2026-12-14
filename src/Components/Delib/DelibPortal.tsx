import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { update, child, ref, onValue, set, get } from "firebase/database";
import { httpsCallable } from "firebase/functions";
import Swal from "sweetalert2";
import ApplicantDetails from "@delib/ApplicantDetails";
import {
  BanIcon,
  CheckCircle2Icon,
  QrCodeIcon,
  SendIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import { ButtonGroup } from "@/Components/ui/button-group";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/Components/ui/card";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/Components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/Components/ui/toggle-group";
import { ApplicantRow, RoundSelect, SearchInput } from "@delib/Sidebar";
import PortalNav from "@framework/PortalNav";
import { ROLE_TABS } from "@framework/roles";
import { FirebaseContext } from "@framework/FirebaseContext";
import { useRushConfig } from "@framework/RushConfigContext";
import {
  DELIB_ROUNDS,
  StarScore,
  getDelibRound,
  isInDelibRound,
  isRoundUnlocked,
  scoresFromRoundVotes,
} from "@delib/delibRounds";
import {
  emailKey,
  isNorthwesternEmail,
  isGoogleSignedIn,
} from "@delib/voterAccess";

export default function DelibPortal(props: { user: any }) {
  const { auth, database, functions } = useContext(FirebaseContext);
  const { vpTechContact } = useRushConfig();
  const navigate = useNavigate();
  //@ts-ignore
  const [userGroups, setUserGroups]: [any, any] = useState([{}, {}, {}]); //Under Consideration, flagged for review, dropped
  const [currNav, setCurrNav] = useState("All Applicants");
  const [currSearch, setCurrSearch] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [sortMode, setSortMode] = useState<"alpha" | "round">("alpha");
  const [activeRoundId, setActiveRoundId] = useState<string>(DELIB_ROUNDS[0].id);
  const [publishedRounds, setPublishedRounds] = useState<Record<string, boolean>>(
    {}
  );
  const [allVotes, setAllVotes] = useState<Record<string, any>>({});
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [scoresByRound, setScoresByRound] = useState<
    Record<string, Record<string, StarScore>>
  >({});
  const DEFAULT_PFP =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#d3c6e4"><circle cx="12" cy="12" r="12" fill="#4e2a84"/><circle cx="12" cy="9" r="3.5" fill="#d3c6e4"/><path d="M5.5 19.5c1.5-3 4-4.5 6.5-4.5s5 1.5 6.5 4.5" fill="#d3c6e4"/></svg>'
    );
  const [profPicImg, setProfPicImg] = useState(DEFAULT_PFP);
  const [adminChecked, setAdminChecked] = useState(false);
  const [hasPortalAccess, setHasPortalAccess] = useState(false);

  useEffect(() => {
    if (props.user == null) return undefined;
    let cancelled = false;
    setAdminChecked(false);

    const validLogin =
      isNorthwesternEmail(props.user.email) &&
      (window.location.hostname === "localhost" || isGoogleSignedIn(props.user));

    if (!validLogin) {
      setIsAdmin(false);
      setHasPortalAccess(false);
      setAdminChecked(true);
      return undefined;
    }

    get(child(ref(database), `rush_users/${props.user.uid}`))
      .then(async (snap) => {
        if (cancelled) return;
        const currUser: ProfileType | null = snap.val();
        const allowed = !!currUser?.admin;
        if (!allowed) {
          const member = await get(
            child(ref(database), `ktp_member_emails/${emailKey(props.user.email)}`)
          );
          if (member.val() === true) {
            if (!cancelled) navigate("/vote", { replace: true });
            return;
          }
        }
        setIsAdmin(allowed);
        setHasPortalAccess(allowed);
        if (currUser?.PfpURL) {
          setProfPicImg(currUser.PfpURL);
        }
        setAdminChecked(true);
      })
      .catch(() => {
        if (cancelled) return;
        setIsAdmin(false);
        setHasPortalAccess(false);
        setAdminChecked(true);
      });

    return () => {
      cancelled = true;
    };
  }, [database, props.user]);

  useEffect(() => {
    if (props.user == null || !hasPortalAccess) return undefined;

    const usersUnsub = onValue(
      child(ref(database), "rush_users"),
      (snapshot) => {
        const users = snapshot.val() || {};
        setUsers(users);
        if (props.user.uid && props.user.uid in users) {
          const currUser: ProfileType = users[props.user.uid];
          if (currUser.admin) {
            setIsAdmin(true);
          }
          if (currUser.PfpURL) {
            setProfPicImg(currUser.PfpURL);
          }
        }
      },
      (err) => {
        if (err.toString().includes("ermission")) {
          Swal.fire({
            icon: "error",
            title: "You do not have permission to view this page",
            text: `Contact ${vpTechContact} if you believe this is in error`,
          });
        }
      }
    );

    const metaUnsub = onValue(child(ref(database), "delib_rounds"), (snap) => {
      const data = snap.val() || {};
      const published: Record<string, boolean> = {};
      DELIB_ROUNDS.forEach((r) => {
        published[r.id] = !!data[r.id]?.published;
      });
      setPublishedRounds(published);
    });

    const votesUnsub = onValue(child(ref(database), "delib_votes"), (snap) => {
      const all = snap.val() || {};
      setAllVotes(all);
      const next: Record<string, Record<string, StarScore>> = {};
      DELIB_ROUNDS.forEach((r) => {
        next[r.id] = scoresFromRoundVotes(all[r.id] || {});
      });
      setScoresByRound(next);
    });

    return () => {
      usersUnsub();
      metaUnsub();
      votesUnsub();
    };
  }, [database, props.user, hasPortalAccess]);

  const roundScores = scoresByRound[activeRoundId] || {};
  function setUsers(users: any) {
    var dropped: any = {};
    var flagged: any = {};
    var notDropped: any = {};
    for (const uid in users) {
      const user = users[uid];
      // Members / exec are not rushees.
      if (user.admin || user.readonly) {
        continue;
      }
      // Only submitted applications should appear in deliberations.
      if (!user.completed_application) {
        continue;
      }
      if (!user.fullName) {
        console.log("Skipping submitted user with no name\n");
        continue;
      }
      // pending_drop = marked cut in delibs; rushee only sees Dropped after Publish.
      if (user.dropped || user.pending_drop) {
        dropped[uid] = user;
      } else if (user.flagged) {
        flagged[uid] = user;
      } else {
        notDropped[uid] = user;
      }
    }
    setUserGroups([notDropped, flagged, dropped]);
  }

  async function publishResults(roundId: string, skipEmails = true) {
    const round = getDelibRound(roundId);
    if (!round) return;
    if (!isRoundUnlocked(roundId, publishedRounds)) {
      Swal.fire({
        icon: "error",
        title: "Round locked",
        text: "Publish the previous round first.",
      });
      return;
    }
    if (publishedRounds[roundId]) {
      Swal.fire({
        icon: "info",
        title: "Already published",
        text: `${round.name} results were already published.`,
      });
      return;
    }

    // Finalize pending drops for this round — only now does the rushee see Dropped.
    for (const uid in userGroups[2]) {
      const user = userGroups[2][uid];
      if (!isInDelibRound(user, roundId, { includeDropped: true })) continue;
      if (!user.pending_drop && user.dropped) continue; // already published drop
      await update(child(ref(database), `rush_users/${uid}`), {
        dropped: true,
        pending_drop: false,
        flagged: false,
      });
      user.dropped = true;
      user.pending_drop = false;
      user.flagged = false;
    }

    // Advance under-consideration survivors to the next stage.
    for (const uid in userGroups[0]) {
      const user = userGroups[0][uid];
      if (!isInDelibRound(user, roundId)) continue;
      user.stage = round.nextStage;
      user.dropped = false;
      user.pending_drop = false;
      user.flagged = false;
      await update(child(ref(database), `rush_users/${uid}`), user);
    }
    await set(child(ref(database), `delib_rounds/${roundId}`), {
      name: round.name,
      published: true,
      publishedAt: Date.now(),
    });

    const next = DELIB_ROUNDS[DELIB_ROUNDS.findIndex((r) => r.id === roundId) + 1];
    if (next) setActiveRoundId(next.id);

    const isLocal =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1");

    // Never email from localhost, and never email seeded mock applicants.
    const shouldEmail = !isLocal && !skipEmails;

    if (!shouldEmail) {
      Swal.fire({
        icon: "success",
        title: "Published (no emails)",
        text: next
          ? `${round.name} advanced — no emails sent. ${next.name} is unlocked.`
          : `${round.name} advanced — no emails sent.`,
      });
      return;
    }

    console.log("Sending email\n");
    await httpsCallable(functions, "publishResults")({})
      .then(() => {
        Swal.fire({
          icon: "success",
          title: "Done!",
          text: next
            ? `${round.name} published. ${next.name} is now unlocked.`
            : "Results have been published",
        });
      });
  }

  //removes a given user from the list it's currently in,
  //moves it to the correct list
  function moveGroups(uid: string, user: any, to: string) {
    var notDropped: any = userGroups[0];
    var flagged: any = userGroups[1];
    var dropped: any = userGroups[2];
    if (uid in notDropped) {
      delete notDropped[uid];
    } else if (uid in flagged) {
      delete flagged[uid];
    } else if (uid in dropped) {
      delete dropped[uid];
    }
    if (to === "notDropped") {
      user.dropped = false;
      user.pending_drop = false;
      user.flagged = false;
      notDropped[uid] = user;
    } else if (to === "flagged") {
      user.dropped = false;
      user.pending_drop = false;
      user.flagged = true;
      flagged[uid] = user;
    } else {
      // Delibs-only cut until Publish Results.
      user.pending_drop = true;
      user.flagged = false;
      dropped[uid] = user;
    }
    setUserGroups([notDropped, flagged, dropped]);
  }

  function filterBySearch(users: { [key: string]: ProfileType }) {
    if (currSearch === "") {
      return users;
    } else {
      var filteredUsers: any = {};
      const searchTerm = currSearch.toLowerCase();
      for (const uid in users) {
        const user = users[uid];
        if (
          user.fullName.toLowerCase().includes(searchTerm) ||
          user.major.toLowerCase().includes(searchTerm) ||
          (user.minor || "").toLowerCase().includes(searchTerm) ||
          (user.major.toLowerCase().includes("computer science") &&
            searchTerm === "cs") ||
          (user.major.toLowerCase().includes("cs") &&
            searchTerm === "computer science") ||
          (searchTerm === "male" &&
            !user.gender.toLowerCase().includes("female")) ||
          (searchTerm === "female" &&
            user.gender.toLowerCase().includes("female")) ||
          user.grade.toLowerCase().includes(searchTerm)
        ) {
          filteredUsers[uid] = user;
        }
      }
      return filteredUsers;
    }
  }

  function sortUIDsAlphabetically(user_dict: { [key: string]: ProfileType }) {
    return Object.keys(user_dict).sort((a, b) => {
      const userA: ProfileType = user_dict[a];
      const userB: ProfileType = user_dict[b];
      if (userB.dropped && !userA.dropped) {
        return -1;
      }
      if (userA.dropped && !userB.dropped) {
        return 1;
      }
      if (userA.flagged && !userB.flagged && !userB.dropped) {
        return 1;
      }
      if (userB.flagged && !userA.flagged && !userA.dropped) {
        return -1;
      }
      if (userA.fullName < userB.fullName) {
        return -1;
      }
      if (userA.fullName > userB.fullName) {
        return 1;
      }
      return 0;
    });
  }

  function sortUIDsByScore(
    user_dict: { [key: string]: ProfileType },
    scores: Record<string, StarScore>
  ) {
    return Object.keys(user_dict).sort((a, b) => {
      const scoreA = scores[a]?.avg ?? -1;
      const scoreB = scores[b]?.avg ?? -1;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return (user_dict[a].fullName || "").localeCompare(
        user_dict[b].fullName || ""
      );
    });
  }

  function showRoundQr() {
    const round = getDelibRound(activeRoundId);
    if (!round) return;
    if (!isRoundUnlocked(round.id, publishedRounds)) {
      Swal.fire({
        icon: "info",
        title: "Round locked",
        text: "Publish the previous round before opening this vote QR.",
      });
      return;
    }
    const voteUrl = `${window.location.origin}/vote/${round.id}`;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
      voteUrl
    )}`;
    Swal.fire({
      title: `Share ${round.name} voting`,
      html: `<p style="margin-bottom:8px;font-size:13px;color:#5c4a72;">Share this link or QR with members so they can rate rushees.</p>
        <p style="margin-bottom:12px;word-break:break-all;font-weight:600;">${voteUrl}</p>
        <img alt="QR code" src="${qrUrl}" width="220" height="220" style="margin:0 auto;display:block;" />
        <p style="margin-top:12px;font-size:13px;color:#5c4a72;">Northwestern emails only. Only rushees in this round appear on the vote page.</p>`,
      confirmButtonText: "Copy share link",
      showDenyButton: true,
      denyButtonText: "Share…",
      showCancelButton: true,
      cancelButtonText: "Close",
    }).then(async (res) => {
      if (res.isConfirmed) {
        await navigator.clipboard?.writeText(voteUrl);
        Swal.fire({ icon: "success", title: "Link copied", timer: 1400, showConfirmButton: false });
        return;
      }
      if (res.isDenied && typeof navigator.share === "function") {
        try {
          await navigator.share({
            title: `KTP ${round.name} voting`,
            text: `Rate rush applicants for ${round.name}`,
            url: voteUrl,
          });
        } catch {
          /* cancelled */
        }
        return;
      }
      if (res.isDenied) {
        await navigator.clipboard?.writeText(voteUrl);
        Swal.fire({
          icon: "info",
          title: "Link copied",
          text: "This browser has no Share sheet — paste the link instead.",
        });
      }
    });
  }

  const roundGroups = useMemo(() => {
    const filterGroup = (group: { [key: string]: ProfileType }) => {
      const filtered: { [key: string]: ProfileType } = {};
      for (const uid in group) {
        if (isInDelibRound(group[uid], activeRoundId, { includeDropped: true })) {
          filtered[uid] = group[uid];
        }
      }
      return filtered;
    };
    return [
      filterGroup(userGroups[0]),
      filterGroup(userGroups[1]),
      filterGroup(userGroups[2]),
    ];
  }, [userGroups, activeRoundId]);

  const currGroup = (() => {
    if (currNav === "All Applicants") {
      return filterBySearch(
        Object.assign({}, roundGroups[0], roundGroups[1], roundGroups[2])
      );
    }
    if (currNav === "Under Consideration") return filterBySearch(roundGroups[0]);
    if (currNav === "Flagged for Review") return filterBySearch(roundGroups[1]);
    return filterBySearch(roundGroups[2]);
  })();

  function sortedUids() {
    if (sortMode === "round") return sortUIDsByScore(currGroup, roundScores);
    return sortUIDsAlphabetically(currGroup);
  }

  function confirmPublish() {
    // Only block on flagged people in the *current* voting round.
    if (Object.keys(roundGroups[1]).length !== 0) {
      const names = Object.values(roundGroups[1])
        .map((u: any) => u.fullName)
        .filter(Boolean)
        .join(", ");
      Swal.fire({
        icon: "error",
        title: "Not all applicants have been reviewed",
        text: names
          ? `Still flagged: ${names}`
          : "Cannot publish results with applicants flagged for review",
      });
      return;
    }
    const isLocal =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    const activeRound = getDelibRound(activeRoundId);
    const confirmLabel =
      activeRound?.publishLabel || "Coffee Chats";
    Swal.fire({
      icon: "warning",
      title: `Publish ${activeRound?.name || "round"}`,
      showCancelButton: true,
      confirmButtonText: isLocal
        ? "Publish (no emails)"
        : "Publish without emails",
      showDenyButton: !isLocal,
      denyButtonText: "Publish + email rushees",
      html:
        `<p style="margin-bottom:10px;">Advances under-consideration applicants in <strong>${activeRound?.name || "this round"}</strong> and finalizes pending drops. Type <strong>${confirmLabel}</strong> to confirm:</p>` +
        (isLocal
          ? '<p style="color:#5c4a72;font-size:13px;">Localhost dry run — emails are never sent.</p>'
          : '<p style="color:#5c4a72;font-size:13px;">Mock / fake_* applicants are never emailed.</p>'),
      input: "text",
      inputPlaceholder: confirmLabel,
      inputValue: "",
    }).then((res) => {
      if (!res.isConfirmed && !res.isDenied) return;
      if (res.value !== confirmLabel) {
        Swal.fire({
          icon: "error",
          title: "Confirmation did not match",
          text: `Type exactly: ${confirmLabel}`,
        });
        return;
      }
      // Default / Confirm = no emails. Deny (prod only) = send emails.
      publishResults(activeRoundId, !res.isDenied);
    });
  }

  if (props.user && !adminChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted">
        <p className="text-sm font-medium text-muted-foreground">Checking access...</p>
      </div>
    );
  }

  if (props.user && !hasPortalAccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted px-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle>Delibs Access Restricted</CardTitle>
            <CardDescription>
              Only authorized exec/tech members signed in with their Northwestern Google account can access the Delibs portal.
            </CardDescription>
          </CardHeader>
          <CardFooter className="justify-center">
            <Button
              onClick={() =>
                signOut(auth).then(() => navigate("/login#delibs", { replace: true }))
              }
            >
              Sign out
            </Button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  const allUsers = { ...userGroups[0], ...userGroups[1], ...userGroups[2] };
  const selected: ProfileType | undefined = selectedUid
    ? allUsers[selectedUid]
    : undefined;
  const evaluations = selectedUid
    ? Object.entries(allVotes[activeRoundId] || {})
        .filter(([, votes]: any) => votes?.[selectedUid]?.stars)
        .map(([voterKey, votes]: any) => ({
          ...votes[selectedUid],
          key: voterKey,
          email: votes[selectedUid].anonymous
            ? "Anonymous"
            : voterKey.replace(/,/g, "."),
        }))
    : [];
  const statusIcon = (uid: string) =>
    uid in userGroups[0] ? (
      <CheckCircle2Icon className="size-4 shrink-0 text-green-600" />
    ) : uid in userGroups[1] ? (
      <TriangleAlertIcon className="size-4 shrink-0 text-yellow-600" />
    ) : (
      <BanIcon className="size-4 shrink-0 text-destructive" />
    );
  const setStatus = (
    uid: string,
    to: "notDropped" | "flagged" | "dropped"
  ) => {
    update(
      child(ref(database), "rush_users/" + uid),
      to === "dropped"
        ? { flagged: false, pending_drop: true }
        : { flagged: to === "flagged", dropped: false, pending_drop: false }
    );
    moveGroups(uid, allUsers[uid], to);
  };
  const filters = [
    ["All Applicants", Object.keys(roundGroups[0]).length + Object.keys(roundGroups[1]).length + Object.keys(roundGroups[2]).length],
    ["Under Consideration", Object.keys(roundGroups[0]).length],
    ["Flagged for Review", Object.keys(roundGroups[1]).length],
    ["Dropped", Object.keys(roundGroups[2]).length],
  ];

  return (
    <div className="flex h-screen flex-col bg-muted">
      <PortalNav
        tabs={ROLE_TABS.admin}
        active="delibs"
        onSelect={(key) => key === "vote" && navigate("/vote")}
        pfp={profPicImg}
        email={props.user?.email}
      />
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-80 shrink-0 flex-col border-r bg-background">
          <div className="flex flex-col gap-2 border-b p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              Deliberations
            </p>
            <RoundSelect
              value={activeRoundId}
              published={publishedRounds}
              onChange={setActiveRoundId}
            />
            <Select value={currNav} onValueChange={setCurrNav}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  {filters.map(([name, count]) => (
                    <SelectItem key={name} value={String(name)}>
                      {name} ({count})
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            <ToggleGroup
              type="single"
              variant="outline"
              spacing={0}
              className="w-full"
              value={sortMode}
              onValueChange={(v) => v && setSortMode(v as "alpha" | "round")}
            >
              <ToggleGroupItem value="alpha" className="flex-1">
                A–Z
              </ToggleGroupItem>
              <ToggleGroupItem value="round" className="flex-1">
                Avg rating
              </ToggleGroupItem>
            </ToggleGroup>
            <SearchInput value={currSearch} onChange={setCurrSearch} />
            {isAdmin && (
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={showRoundQr}>
                  <QrCodeIcon data-icon="inline-start" />
                  Share
                </Button>
                <Button className="flex-1" onClick={confirmPublish}>
                  <SendIcon data-icon="inline-start" />
                  Publish
                </Button>
              </div>
            )}
          </div>
          <ul className="flex-1 overflow-y-auto">
            {sortedUids().map((uid) => {
              const score = roundScores[uid];
              return (
                <ApplicantRow
                  key={uid}
                  applicant={currGroup[uid]}
                  selected={uid === selectedUid}
                  onClick={() => setSelectedUid(uid)}
                >
                  {score && (
                    <Badge variant="secondary" className="tabular-nums">
                      {score.avg.toFixed(1)}
                    </Badge>
                  )}
                  {statusIcon(uid)}
                </ApplicantRow>
              );
            })}
          </ul>
        </aside>

        {selected && selectedUid ? (
          <>
            <main className="flex-1 overflow-y-auto bg-background">
              {isAdmin && (
                <div className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background px-6">
                  <span className="flex flex-1 items-center gap-1 text-sm font-medium">
                    {statusIcon(selectedUid)}
                    {selectedUid in userGroups[0]
                      ? "Under consideration"
                      : selectedUid in userGroups[1]
                      ? "Flagged for review"
                      : selected.dropped
                      ? "Dropped"
                      : "Pending drop"}
                  </span>
                  <ButtonGroup>
                    <Button
                      variant="outline"
                      onClick={() => setStatus(selectedUid, "notDropped")}
                    >
                      Keep
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setStatus(selectedUid, "flagged")}
                    >
                      Flag
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setStatus(selectedUid, "dropped")}
                    >
                      Drop
                    </Button>
                  </ButtonGroup>
                </div>
              )}
              <ApplicantDetails user={selected} />
            </main>
            <aside className="flex w-96 shrink-0 flex-col border-l bg-background">
              <div className="flex h-14 shrink-0 items-center border-b px-4">
                <h2 className="text-lg font-bold">Evaluations</h2>
              </div>
              <div className="flex-1 overflow-y-auto">
                <ul>
                  {evaluations.map((e) => (
                    <li
                      key={e.key}
                      className="border-b p-4 text-sm"
                    >
                      <div className="flex justify-between gap-2 font-semibold">
                        <span className="break-all">{e.email}</span>
                        <span className="shrink-0 tabular-nums">
                          {e.stars}/5
                        </span>
                      </div>
                      {e.note && (
                        <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                          {e.note}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
                {evaluations.length === 0 && (
                  <p className="p-4 text-sm text-muted-foreground">No votes yet.</p>
                )}
              </div>
            </aside>
          </>
        ) : (
          <main className="flex-1 p-6">
            <p className="mt-8 text-center text-sm text-muted-foreground">
              Select an applicant.
            </p>
          </main>
        )}
      </div>
    </div>
  );
}
