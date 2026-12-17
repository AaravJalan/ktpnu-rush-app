import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { update, child, ref, onValue, get, serverTimestamp } from "firebase/database";
import { httpsCallable } from "firebase/functions";
import Swal from "sweetalert2";
import ApplicantDetails from "@delib/ApplicantDetails";
import {
  ArrowLeftIcon,
  BanIcon,
  CheckCircle2Icon,
  QrCodeIcon,
  SendIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/Components/ui/avatar";
import { Badge } from "@/Components/ui/badge";
import { Button } from "@/Components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/Components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/Components/ui/toggle-group";
import { ApplicantRow, RoundSelect, SearchInput, formatGrade, ratingBadgeClass } from "@delib/Sidebar";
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

function matchesGender(user: ProfileType, gender: "male" | "female") {
  return (user.gender || "").trim().toLowerCase() === gender;
}

function matchesGrade(user: ProfileType, grade: "sophomore" | "freshman") {
  return formatGrade(user.grade).trim().toLowerCase() === grade;
}

export default function DelibPortal(props: { user: any }) {
  const { auth, database, functions } = useContext(FirebaseContext);
  const { techEmail = "ktpnorthwesterntech@gmail.com" } = useRushConfig();
  const navigate = useNavigate();
  const [users, setUsers] = useState<Record<string, ProfileType> | null>(null);
  const [currNav, setCurrNav] = useState("All Applicants");
  const [genderFilter, setGenderFilter] = useState<"male" | "female" | null>(null);
  const [gradeFilter, setGradeFilter] = useState<"sophomore" | "freshman" | null>(null);
  const [currSearch, setCurrSearch] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [sortMode, setSortMode] = useState<"alpha" | "round">("alpha");
  const [activeRoundId, setActiveRoundId] = useState<string>(DELIB_ROUNDS[0].id);
  const [publishedRounds, setPublishedRounds] = useState<Record<string, boolean>>(
    {}
  );
  const [emailsCompleteRounds, setEmailsCompleteRounds] = useState<Record<string, boolean>>(
    {}
  );
  const [sendingRound, setSendingRound] = useState<string | null>(null);
  const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
  const [allVotes, setAllVotes] = useState<Record<string, any>>({});
  const [allAnonVotes, setAllAnonVotes] = useState<Record<string, any>>({});
  const [memberNames, setMemberNames] = useState<Record<string, string>>({});
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const scoresByRound = useMemo(() => {
    const next: Record<string, Record<string, StarScore>> = {};
    DELIB_ROUNDS.forEach((r) => {
      next[r.id] = scoresFromRoundVotes({
        ...(allVotes[r.id] || {}),
        ...(allAnonVotes[r.id] || {}),
      });
    });
    return next;
  }, [allVotes, allAnonVotes]);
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

    const key = emailKey(props.user.email);
    Promise.all([
      get(child(ref(database), `rush_users/${props.user.uid}`)),
      get(child(ref(database), `admin_emails/${key}`)),
    ])
      .then(async ([snap, adminSnap]) => {
        if (cancelled) return;
        const currUser: ProfileType | null = snap.val();
        const allowed = !!currUser?.admin || adminSnap.val() === true;
        if (!allowed) {
          const member = await get(
            child(ref(database), `ktp_member_emails/${key}`)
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
            text: `Contact ${techEmail} if you believe this is in error`,
          });
        }
      }
    );

    const metaUnsub = onValue(child(ref(database), "delib_rounds"), (snap) => {
      const data = snap.val() || {};
      const published: Record<string, boolean> = {};
      const emailsComplete: Record<string, boolean> = {};
      DELIB_ROUNDS.forEach((r) => {
        published[r.id] = !!data[r.id]?.published;
        emailsComplete[r.id] = !!data[r.id]?.emailsComplete;
      });
      setPublishedRounds(published);
      setEmailsCompleteRounds(emailsComplete);
    });

    const votesUnsub = onValue(child(ref(database), "delib_votes"), (snap) => {
      setAllVotes(snap.val() || {});
    });

    const anonVotesUnsub = onValue(child(ref(database), "delib_votes_anon"), (snap) => {
      setAllAnonVotes(snap.val() || {});
    });

    const memberNamesUnsub = onValue(
      child(ref(database), "ktp_member_names"),
      (snap) => {
        setMemberNames(snap.val() || {});
      },
      () => {}
    );

    return () => {
      usersUnsub();
      metaUnsub();
      votesUnsub();
      anonVotesUnsub();
      memberNamesUnsub();
    };
  }, [database, props.user, hasPortalAccess]);

  const roundScores = scoresByRound[activeRoundId] || {};
  const round = getDelibRound(activeRoundId);
  const published = publishedRounds[activeRoundId];
  const canEdit = isAdmin && users !== null && published === false
    && isRoundUnlocked(activeRoundId, publishedRounds);

  const roundGroups = useMemo(() => {
    const groups: Record<string, ProfileType>[] = [{}, {}, {}];
    if (!round) return groups;
    for (const [uid, user] of Object.entries(users ?? {})) {
      if (!isInDelibRound(user, round.id, { includeDropped: true })) continue;
      // Later flags and drops must not change the outcome shown for an earlier round.
      const advanced = Number(user.stage) >= round.nextStage;
      if (published) {
        if (advanced) groups[0][uid] = user;
        else if (user.dropped) groups[2][uid] = user;
      } else if (!advanced && !user.dropped) {
        groups[user.pending_drop ? 2 : user.flagged ? 1 : 0][uid] = user;
      }
    }
    return groups;
  }, [users, round, published]);

  const voterNamesByKey = useMemo(() => {
    const names: Record<string, string> = {};
    for (const profile of Object.values(users ?? {})) {
      const email = typeof profile?.email === "string" ? profile.email : "";
      const fullName =
        typeof profile?.fullName === "string" ? profile.fullName.trim() : "";
      if (email && fullName) {
        names[emailKey(email)] = fullName;
      }
    }
    for (const [key, name] of Object.entries(memberNames)) {
      if (typeof name === "string" && name.trim()) {
        names[key] = name.trim();
      }
    }
    if (props.user?.email && props.user?.displayName?.trim()) {
      const key = emailKey(props.user.email);
      if (!names[key]) names[key] = props.user.displayName.trim();
    }
    return names;
  }, [users, memberNames, props.user]);

  async function publishResults() {
    if (!round || !canEdit || Object.keys(roundGroups[1]).length) return;
    const roundId = round.id;
    const updates: Record<string, any> = {};
    const participants: Record<string, true> = {};

    // Finalize pending drops for this round — only now does the rushee see Dropped.
    for (const uid in roundGroups[2]) {
      participants[uid] = true;
      updates[`rush_users/${uid}/statusRound`] = roundId;
      updates[`rush_users/${uid}/dropped`] = true;
      updates[`rush_users/${uid}/pending_drop`] = false;
      updates[`rush_users/${uid}/flagged`] = false;
    }

    // Advance under-consideration survivors to the next stage.
    for (const uid in roundGroups[0]) {
      participants[uid] = true;
      updates[`rush_users/${uid}/statusRound`] = roundId;
      updates[`rush_users/${uid}/stage`] = round.nextStage;
      updates[`rush_users/${uid}/dropped`] = false;
      updates[`rush_users/${uid}/pending_drop`] = false;
      updates[`rush_users/${uid}/flagged`] = false;
    }

    updates[`delib_rounds/${roundId}`] = {
      name: round.name,
      published: true,
      publishedAt: serverTimestamp(),
      participants,
    };

    try {
      await update(ref(database), updates);
    } catch (error) {
      console.error("Failed to publish round atomically:", error);
      Swal.fire({
        icon: "error",
        title: "Could not publish results",
        text: "No applicants were updated. Please check your connection and try again.",
      });
      return;
    }

    const next = DELIB_ROUNDS[DELIB_ROUNDS.findIndex((r) => r.id === roundId) + 1];
    if (next) {
      setSelectedUid(null);
      setActiveRoundId(next.id);
    }

    if (isLocal || !Object.keys(participants).length) {
      Swal.fire({
        icon: "success",
        title: "Published (no emails)",
        text: next
          ? `${round.name} advanced — no emails sent. ${next.name} is unlocked.`
          : `${round.name} advanced — no emails sent.`,
      });
      return;
    }

    await sendRoundEmails(roundId);
  }

  async function sendRoundEmails(roundId: string) {
    const target = getDelibRound(roundId);
    if (isLocal || !isAdmin || !target || sendingRound) return;
    setSendingRound(roundId);
    try {
      const sendResults = httpsCallable<{ roundId: string }, {
        sent: number; failed: number; alreadySent: number; unconfirmed: number;
      }>(
        functions, "publishResults", { timeout: 540_000 }
      );
      const { data } = await sendResults({ roundId });
      Swal.fire({
        icon: data.failed || data.unconfirmed ? "warning" : "success",
        title: `${target.name} result emails`,
        text: `${data.sent} accepted, ${data.alreadySent} already sent, ${data.failed} failed.` +
          (data.failed ? " Use Resume emails in this round to retry failures." : "") +
          (data.unconfirmed ? ` ${data.unconfirmed} pending or unconfirmed. Check Brevo before resending manually.` : ""),
      });
    } catch {
      Swal.fire({
        icon: "warning",
        title: "Published, but email status is unknown",
        text: `Use Resume emails in ${target.name}. Accepted and unconfirmed messages will be skipped.`,
      });
    } finally {
      setSendingRound(null);
    }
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
    return Object.keys(user_dict).sort((a, b) =>
      (user_dict[a].fullName || "").localeCompare(user_dict[b].fullName || "")
    );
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

  const statusPool: Record<string, ProfileType> =
    currNav === "All Applicants"
      ? Object.assign({}, roundGroups[0], roundGroups[1], roundGroups[2])
      : currNav === "Consideration"
      ? roundGroups[0]
      : currNav === "Flagged for Review"
      ? roundGroups[1]
      : roundGroups[2];

  const currGroup = (() => {
    if (!genderFilter && !gradeFilter) return filterBySearch(statusPool);
    const filtered: Record<string, ProfileType> = {};
    for (const [uid, user] of Object.entries(statusPool)) {
      if (genderFilter && !matchesGender(user, genderFilter)) continue;
      if (gradeFilter && !matchesGrade(user, gradeFilter)) continue;
      filtered[uid] = user;
    }
    return filterBySearch(filtered);
  })();

  function sortedUids() {
    if (sortMode === "round") return sortUIDsByScore(currGroup, roundScores);
    return sortUIDsAlphabetically(currGroup);
  }

  function confirmPublish() {
    if (!canEdit || sendingRound) return;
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
    const activeRound = getDelibRound(activeRoundId);
    const confirmLabel =
      activeRound?.publishLabel || "Coffee Chats";
    Swal.fire({
      icon: "warning",
      title: `Publish ${activeRound?.name || "round"}`,
      showCancelButton: true,
      confirmButtonText: isLocal ? "Publish (no emails)" : "Publish + email rushees",
      html:
        `<p style="margin-bottom:10px;">Advances under-consideration applicants in <strong>${activeRound?.name || "this round"}</strong> and finalizes pending drops. Type <strong>${confirmLabel}</strong> to confirm:</p>` +
        (isLocal
          ? '<p style="color:#5c4a72;font-size:13px;">Localhost dry run — emails are never sent.</p>'
          : `<p>This emails both advanced and dropped applicants from this round only. ${considerationCount + droppedCount} decisions in total. Test accounts are skipped.</p>`),
      input: "text",
      inputPlaceholder: confirmLabel,
      inputValue: "",
    }).then((res) => {
      if (!res.isConfirmed) return;
      if (res.value !== confirmLabel) {
        Swal.fire({
          icon: "error",
          title: "Confirmation did not match",
          text: `Type exactly: ${confirmLabel}`,
        });
        return;
      }
      void publishResults();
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

  const allUsers = { ...roundGroups[0], ...roundGroups[1], ...roundGroups[2] };
  const selected: ProfileType | undefined = selectedUid
    ? allUsers[selectedUid]
    : undefined;

  const evaluations = selectedUid
    ? [
        ...Object.entries(allVotes[activeRoundId] || {})
          .filter(([, votes]: any) => votes?.[selectedUid]?.stars || votes?.[selectedUid]?.note)
          .map(([voterKey, votes]: any) => {
            const vote = votes[selectedUid];
            const email = voterKey.replace(/,/g, ".");
            const displayName = vote.anonymous
              ? "Anonymous"
              : voterNamesByKey[voterKey] || email;
            return {
              ...vote,
              key: voterKey,
              email: vote.anonymous ? "Anonymous" : email,
              displayName,
            };
          }),
        ...Object.entries(allAnonVotes[activeRoundId] || {})
          .filter(([, votes]: any) => votes?.[selectedUid]?.stars || votes?.[selectedUid]?.note)
          .map(([alias, votes]: any) => ({
            ...votes[selectedUid],
            key: `anon-${alias}`,
            anonymous: true,
            email: "Anonymous",
            displayName: "Anonymous",
          })),
      ]
    : [];
  const statusIcon = (uid: string) =>
    uid in roundGroups[0] ? (
      <CheckCircle2Icon className="size-4 shrink-0 text-green-600" />
    ) : uid in roundGroups[1] ? (
      <TriangleAlertIcon className="size-4 shrink-0 text-yellow-600" />
    ) : (
      <BanIcon className="size-4 shrink-0 text-destructive" />
    );
  async function setStatus(uid: string, to: "notDropped" | "flagged" | "dropped") {
    if (!canEdit || !allUsers[uid]) return;
    try {
      // The realtime listener reflects both optimistic changes and rejected writes.
      await update(child(ref(database), "rush_users/" + uid), {
        statusRound: activeRoundId,
        flagged: to === "flagged",
        pending_drop: to === "dropped",
      });
    } catch {
      Swal.fire({
        icon: "error",
        title: "Decision was not saved",
        text: "Check that this round is still open and you have permission to edit.",
      });
    }
  }
  const considerationCount = Object.keys(roundGroups[0]).length;
  const flaggedCount = Object.keys(roundGroups[1]).length;
  const droppedCount = Object.keys(roundGroups[2]).length;
  const totalCount = considerationCount + flaggedCount + droppedCount;
  const statusFilters = [
    {
      nav: "Consideration",
      label: published ? "Advanced" : "Consideration",
      count: considerationCount,
      activeClass: "border-green-600 bg-green-100 text-green-950 ring-2 ring-green-600/30",
      idleClass: "border-green-300 bg-green-100 text-green-950 hover:border-green-400",
    },
    {
      nav: "Flagged for Review",
      label: "Flagged",
      count: flaggedCount,
      activeClass: "border-amber-600 bg-amber-100 text-amber-950 ring-2 ring-amber-600/30",
      idleClass: "border-amber-300 bg-amber-100 text-amber-950 hover:border-amber-400",
    },
    {
      nav: "Dropped",
      label: "Dropped",
      count: droppedCount,
      activeClass: "border-rose-600 bg-rose-100 text-rose-950 ring-2 ring-rose-600/30",
      idleClass: "border-rose-300 bg-rose-100 text-rose-950 hover:border-rose-400",
    },
  ];
  const statusApplicants = Object.values(statusPool);
  const demographicFilters = [
    {
      key: "male",
      label: "Male",
      count: statusApplicants.filter((u) => matchesGender(u, "male")).length,
      active: genderFilter === "male",
      onClick: () => setGenderFilter((prev) => (prev === "male" ? null : "male")),
    },
    {
      key: "female",
      label: "Female",
      count: statusApplicants.filter((u) => matchesGender(u, "female")).length,
      active: genderFilter === "female",
      onClick: () => setGenderFilter((prev) => (prev === "female" ? null : "female")),
    },
    {
      key: "freshman",
      label: "Freshman",
      count: statusApplicants.filter((u) => matchesGrade(u, "freshman")).length,
      active: gradeFilter === "freshman",
      onClick: () => setGradeFilter((prev) => (prev === "freshman" ? null : "freshman")),
    },
    {
      key: "sophomore",
      label: "Sophomore",
      count: statusApplicants.filter((u) => matchesGrade(u, "sophomore")).length,
      active: gradeFilter === "sophomore",
      onClick: () => setGradeFilter((prev) => (prev === "sophomore" ? null : "sophomore")),
    },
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
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <aside
          className={cn(
            "w-full shrink-0 flex-col border-r bg-background md:flex md:w-[32rem] lg:w-[34rem]",
            selected && selectedUid ? "hidden" : "flex min-h-0 flex-1 md:flex-none"
          )}
        >
          <div className="flex flex-col gap-1.5 border-b p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-primary">
              Deliberations
            </p>
            <div className="grid grid-cols-2 gap-2">
              <RoundSelect
                size="sm"
                value={activeRoundId}
                published={publishedRounds}
                onChange={(id) => {
                  setSelectedUid(null);
                  setActiveRoundId(id);
                }}
              />
              <button
                type="button"
                onClick={() => setCurrNav("All Applicants")}
                className={cn(
                  "flex h-7 w-full items-center justify-between rounded-md border px-2.5 text-xs font-medium transition-colors sm:text-[13px]",
                  currNav === "All Applicants"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-background text-foreground hover:bg-muted"
                )}
              >
                <span className="truncate">All Applicants</span>
                <span className="ml-1 font-bold tabular-nums">{totalCount}</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs font-medium">
              {statusFilters.map((f) => (
                <button
                  key={f.nav}
                  type="button"
                  onClick={() => setCurrNav(f.nav)}
                  className={cn(
                    "flex h-7 items-center justify-between rounded-md border px-2.5 transition-all",
                    currNav === f.nav ? f.activeClass : f.idleClass
                  )}
                >
                  <span className="truncate">{f.label}</span>
                  <span className="ml-1 font-bold tabular-nums">{f.count}</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-1.5 text-[11px] font-medium sm:gap-2 sm:text-xs">
              {demographicFilters.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={f.active}
                  onClick={f.onClick}
                  className={cn(
                    "flex h-7 items-center justify-between rounded-md border px-2 transition-all sm:px-2.5",
                    f.active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-input bg-background text-foreground hover:bg-muted"
                  )}
                >
                  <span className="truncate">{f.label}</span>
                  <span className="ml-1 font-bold tabular-nums">{f.count}</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-[5fr_3fr] items-center gap-2">
              <div className="min-w-0">
                <SearchInput
                  value={currSearch}
                  onChange={setCurrSearch}
                  className="h-7 [&>input]:h-full [&>input]:py-0"
                />
              </div>
              <ToggleGroup
                type="single"
                variant="outline"
                size="sm"
                spacing={0}
                className="grid w-full grid-cols-2"
                value={sortMode}
                onValueChange={(v) => v && setSortMode(v as "alpha" | "round")}
              >
                <ToggleGroupItem value="alpha" className="w-full px-2">
                  A–Z
                </ToggleGroupItem>
                <ToggleGroupItem value="round" className="w-full px-2">
                  Rating
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
            {published && (
              <p className="text-sm text-muted-foreground">Published · Read-only</p>
            )}
            {sendingRound && (
              <p role="status" className="text-sm text-muted-foreground">
                Sending {getDelibRound(sendingRound)?.name} result emails…
              </p>
            )}
            {published && !emailsCompleteRounds[activeRoundId] && isAdmin && !isLocal && !sendingRound && (
              <Button variant="outline" size="sm" onClick={async () => {
                const res = await Swal.fire({
                  title: `Resume ${round?.name} emails?`,
                  text: "Only unsent messages and confirmed failures will be attempted. Decisions stay locked.",
                  showCancelButton: true,
                  confirmButtonText: "Resume emails",
                });
                if (res.isConfirmed) await sendRoundEmails(activeRoundId);
              }}>
                Resume emails
              </Button>
            )}
            {canEdit && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={showRoundQr}>
                  <QrCodeIcon data-icon="inline-start" />
                  Share
                </Button>
                <Button size="sm" className="flex-1" onClick={confirmPublish} disabled={!!sendingRound}>
                  <SendIcon data-icon="inline-start" />
                  Publish
                </Button>
              </div>
            )}
          </div>
          <ul className="flex-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {sortedUids().map((uid) => {
              const score = roundScores[uid];
              const currentStatus =
                uid in roundGroups[0]
                  ? "notDropped"
                  : uid in roundGroups[1]
                  ? "flagged"
                  : "dropped";
              return (
                <ApplicantRow
                  key={uid}
                  applicant={currGroup[uid]}
                  selected={uid === selectedUid}
                  onClick={() => setSelectedUid(uid)}
                >
                  {score && (
                    <Badge
                      variant="outline"
                      className={cn(
                        "mr-4 h-9 shrink-0 px-2.5 text-sm tabular-nums",
                        ratingBadgeClass(score.avg)
                      )}
                    >
                      {score.avg.toFixed(1)}
                    </Badge>
                  )}
                  {canEdit ? (
                    <>
                      <div className="hidden shrink-0 md:flex">
                        <ToggleGroup
                          type="single"
                          variant="outline"
                          spacing={0}
                          value={currentStatus}
                          onValueChange={(v) => {
                            if (v && v !== currentStatus) setStatus(uid, v as "dropped" | "flagged" | "notDropped");
                          }}
                        >
                          <ToggleGroupItem
                            value="notDropped"
                            aria-label="Keep"
                            title="Keep"
                            className="h-9 w-9 p-0 data-[state=on]:z-10 data-[state=on]:!border-l data-[state=on]:!border-green-400 data-[state=on]:!bg-green-200 data-[state=on]:!text-green-950"
                          >
                            <CheckCircle2Icon className="size-5" />
                          </ToggleGroupItem>
                          <ToggleGroupItem
                            value="flagged"
                            aria-label="Flag"
                            title="Flag"
                            className="h-9 w-9 p-0 data-[state=on]:z-10 data-[state=on]:not-first:-ml-px data-[state=on]:!border-l data-[state=on]:!border-amber-400 data-[state=on]:!bg-amber-200 data-[state=on]:!text-amber-950"
                          >
                            <TriangleAlertIcon className="size-5" />
                          </ToggleGroupItem>
                          <ToggleGroupItem
                            value="dropped"
                            aria-label="Drop"
                            title="Drop"
                            className="h-9 w-9 p-0 data-[state=on]:z-10 data-[state=on]:not-first:-ml-px data-[state=on]:!border-l data-[state=on]:!border-rose-400 data-[state=on]:!bg-rose-200 data-[state=on]:!text-rose-950"
                          >
                            <BanIcon className="size-5" />
                          </ToggleGroupItem>
                        </ToggleGroup>
                      </div>
                      <span className="md:hidden">{statusIcon(uid)}</span>
                    </>
                  ) : (
                    statusIcon(uid)
                  )}
                </ApplicantRow>
              );
            })}
          </ul>
        </aside>

        {selected && selectedUid ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
            <div className="flex items-center gap-2 border-b bg-background px-4 py-2.5 md:hidden">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedUid(null)}
              >
                <ArrowLeftIcon className="size-4" />
                Back
              </Button>
              <span className="truncate text-sm font-semibold">{selected.fullName}</span>
            </div>
            <main className="bg-background md:flex-1 md:overflow-y-auto">
              {isAdmin && (
                <div className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background px-4 sm:px-6">
                  <span className="flex flex-1 items-center gap-1 text-sm font-medium">
                    {statusIcon(selectedUid)}
                    {selectedUid in roundGroups[0]
                      ? (published ? "Advanced" : "Consideration")
                      : selectedUid in roundGroups[1]
                      ? "Flagged for review"
                      : selected.dropped
                      ? "Dropped"
                      : "Pending drop"}
                  </span>
                  {roundScores[selectedUid] && (
                    <Badge
                      variant="outline"
                      className={cn(
                        "h-8 shrink-0 px-2.5 text-sm tabular-nums",
                        ratingBadgeClass(roundScores[selectedUid].avg)
                      )}
                    >
                      {roundScores[selectedUid].avg.toFixed(1)}
                    </Badge>
                  )}
                  {canEdit && (
                    <ToggleGroup
                      type="single"
                      variant="outline"
                      spacing={0}
                      value={
                        selectedUid in roundGroups[0]
                          ? "notDropped"
                          : selectedUid in roundGroups[1]
                          ? "flagged"
                          : "dropped"
                      }
                      onValueChange={(v) => {
                        if (v) setStatus(selectedUid, v as "dropped" | "flagged" | "notDropped");
                      }}
                    >
                      <ToggleGroupItem value="notDropped" className="px-3">
                        Keep
                      </ToggleGroupItem>
                      <ToggleGroupItem value="flagged" className="px-3">
                        Flag
                      </ToggleGroupItem>
                      <ToggleGroupItem value="dropped" className="px-3">
                        Drop
                      </ToggleGroupItem>
                    </ToggleGroup>
                  )}
                  {published && <Badge variant="outline">Published · Read-only</Badge>}
                </div>
              )}
              <div className="flex items-center gap-4 border-b bg-background px-6 py-5">
                <Avatar className="h-20 w-20 shrink-0 shadow-sm sm:h-24 sm:w-24">
                  <AvatarImage
                    src={selected.PfpURL}
                    alt={selected.fullName ? `${selected.fullName} profile` : "Applicant profile"}
                    className="object-cover"
                  />
                  <AvatarFallback className="text-xl font-semibold">
                    {selected.fullName
                      ?.split(" ")
                      .map((w) => w[0])
                      .join("")
                      .slice(0, 2) || "?"}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-bold">{selected.fullName}</h2>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {[selected.major, formatGrade(selected.grade)].filter(Boolean).join(" · ") || "—"}
                  </p>
                </div>
              </div>
              <ApplicantDetails user={selected} hideAvatar />
            </main>
            <aside className="flex w-full shrink-0 flex-col border-t bg-background md:w-72 md:border-t-0 md:border-l">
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
                        <span
                          className={
                            e.displayName === e.email && !e.anonymous
                              ? "break-all"
                              : "min-w-0 truncate"
                          }
                          title={
                            !e.anonymous && e.displayName !== e.email
                              ? e.email
                              : undefined
                          }
                        >
                          {e.displayName}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {e.stars ? `${e.stars}/5` : "-"}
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
          </div>
        ) : (
          <main className="hidden flex-1 p-6 md:block">
            <p className="mt-8 text-center text-sm text-muted-foreground">
              Select an applicant.
            </p>
          </main>
        )}
      </div>
    </div>
  );
}
