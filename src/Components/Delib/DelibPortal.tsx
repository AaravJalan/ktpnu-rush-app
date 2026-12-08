import { useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { update, child, ref, onValue, set, get } from "firebase/database";
import { httpsCallable } from "firebase/functions";
import Swal from "sweetalert2";
import ApplicantDetails from "@delib/ApplicantDetails";
import {
  CheckCircleIcon,
  NoSymbolIcon,
  PaperAirplaneIcon,
  ExclamationTriangleIcon,
  QrCodeIcon,
} from "@heroicons/react/20/solid";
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

function classNames(...classes: string[]) {
  return classes.filter(Boolean).join(" ");
}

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
      <div className="min-h-screen flex items-center justify-center bg-[#f7f3fb] text-[#211235]">
        <p className="text-sm font-medium text-[#5c4a72]">Checking access...</p>
      </div>
    );
  }

  if (props.user && !hasPortalAccess) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f3fb] px-4 text-[#211235]">
        <div className="max-w-md w-full rounded-2xl border border-[#c4b4d8] bg-white p-8 text-center shadow-sm">
          <h1 className="text-xl font-bold">Delibs Access Restricted</h1>
          <p className="mt-2 text-sm text-[#5c4a72]">
            Only authorized exec/tech members signed in with their Northwestern Google account can access the Delibs portal.
          </p>
          <button
            type="button"
            onClick={() =>
              signOut(auth).then(() => navigate("/login#delibs", { replace: true }))
            }
            className="mt-6 inline-flex items-center rounded-md bg-[#4e2a84] px-4 py-2 text-sm font-semibold text-white hover:bg-[#654095]"
          >
            Sign out
          </button>
        </div>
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
          email: voterKey.replace(/,/g, "."),
          ...votes[selectedUid],
        }))
    : [];
  const statusIcon = (uid: string) =>
    uid in userGroups[0] ? (
      <CheckCircleIcon className="h-4 w-4 shrink-0 text-green-500" />
    ) : uid in userGroups[1] ? (
      <ExclamationTriangleIcon className="h-4 w-4 shrink-0 text-yellow-500" />
    ) : (
      <NoSymbolIcon className="h-4 w-4 shrink-0 text-red-500" />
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
  const field =
    "block w-full rounded-md border-[#c4b4d8] py-1.5 text-sm focus:border-[#4e2a84] focus:ring-[#4e2a84]";

  return (
    <div className="flex h-screen flex-col bg-[#f7f3fb] text-[#211235]">
      <PortalNav
        tabs={ROLE_TABS.admin}
        active="delibs"
        onSelect={(key) => key === "vote" && navigate("/vote")}
        pfp={profPicImg}
        email={props.user?.email}
      />
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-80 shrink-0 flex-col border-r border-[#c4b4d8] bg-white">
          <div className="space-y-2 border-b border-[#c4b4d8] p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#4e2a84]">
              Deliberations
            </p>
            <select
              value={activeRoundId}
              onChange={(e) => {
                const next = e.target.value;
                if (!isRoundUnlocked(next, publishedRounds)) {
                  Swal.fire({
                    icon: "info",
                    title: "Round locked",
                    text: "Publish the previous round’s results before moving on.",
                  });
                  return;
                }
                setActiveRoundId(next);
              }}
              className={field}
            >
              {DELIB_ROUNDS.map((r) => {
                const unlocked = isRoundUnlocked(r.id, publishedRounds);
                return (
                  <option key={r.id} value={r.id} disabled={!unlocked}>
                    {r.name}
                    {!unlocked
                      ? " (locked)"
                      : publishedRounds[r.id]
                      ? " (published)"
                      : ""}
                  </option>
                );
              })}
            </select>
            <select
              value={currNav}
              onChange={(e) => setCurrNav(e.target.value)}
              className={field}
            >
              {filters.map(([name, count]) => (
                <option key={name} value={name}>
                  {name} ({count})
                </option>
              ))}
            </select>
            <div className="flex gap-1 text-sm">
              {(
                [
                  ["alpha", "A–Z"],
                  ["round", "Avg ★"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortMode(mode)}
                  className={classNames(
                    sortMode === mode
                      ? "bg-[#4e2a84] text-white"
                      : "bg-[#efe8f6] text-[#4e2a84]",
                    "flex-1 rounded-md px-2 py-1.5 font-medium"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              type="search"
              placeholder="Search"
              autoCorrect="off"
              onChange={(e) => setCurrSearch(e.target.value)}
              className={field}
            />
            {isAdmin && (
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={showRoundQr}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-sm font-semibold text-[#4e2a84] ring-1 ring-inset ring-[#c4b4d8] hover:bg-[#f3edf8]"
                >
                  <QrCodeIcon className="h-4 w-4" />
                  Share
                </button>
                <button
                  type="button"
                  onClick={confirmPublish}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-[#4e2a84] px-2 py-1.5 text-sm font-semibold text-white hover:bg-[#654095]"
                >
                  <PaperAirplaneIcon className="h-4 w-4" />
                  Publish
                </button>
              </div>
            )}
          </div>
          <ul className="flex-1 overflow-y-auto">
            {sortedUids().map((uid) => {
              const candidate = currGroup[uid];
              const score = roundScores[uid];
              return (
                <li key={uid}>
                  <button
                    type="button"
                    onClick={() => setSelectedUid(uid)}
                    className={classNames(
                      uid === selectedUid ? "bg-[#ede5f7]" : "",
                      "flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-[#f7f3fb]"
                    )}
                  >
                    <img
                      src={candidate.PfpURL || DEFAULT_PFP}
                      alt=""
                      className="h-9 w-9 shrink-0 rounded-full object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {candidate.fullName}
                      </p>
                      <p className="truncate text-xs text-[#5c4a72]">
                        {[candidate.major, candidate.grade]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </p>
                    </div>
                    {score && (
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-[#4e2a84]">
                        {score.avg.toFixed(1)}★
                      </span>
                    )}
                    {statusIcon(uid)}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {selected && selectedUid ? (
          <>
            <main className="flex-1 overflow-y-auto bg-white">
              {isAdmin && (
                <div className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b border-[#c4b4d8] bg-white px-6">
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
                  <button
                    type="button"
                    onClick={() => setStatus(selectedUid, "notDropped")}
                    className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-500"
                  >
                    Keep
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus(selectedUid, "flagged")}
                    className="rounded-md bg-yellow-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-yellow-500"
                  >
                    Flag
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatus(selectedUid, "dropped")}
                    className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-red-500"
                  >
                    Drop
                  </button>
                </div>
              )}
              <ApplicantDetails
                isAdmin={isAdmin}
                user={selected}
                uid={selectedUid}
                database={database}
                swapTech={() => {
                  selected.cs = !selected.cs;
                  setUserGroups([...userGroups]);
                }}
              />
            </main>
            <aside className="flex w-96 shrink-0 flex-col border-l border-[#c4b4d8] bg-white">
              <div className="flex h-14 shrink-0 items-center border-b border-[#c4b4d8] px-4">
                <h2 className="text-lg font-bold">Evaluations</h2>
              </div>
              <div className="flex-1 overflow-y-auto">
                <ul>
                  {evaluations.map((e) => (
                    <li
                      key={e.email}
                      className="border-b border-[#c4b4d8] p-4 text-sm"
                    >
                      <div className="flex justify-between gap-2 font-semibold">
                        <span className="break-all">{e.email}</span>
                        <span className="shrink-0 tabular-nums">
                          {e.stars}/5
                        </span>
                      </div>
                      {e.note && (
                        <p className="mt-2 whitespace-pre-wrap text-[#5c4a72]">
                          {e.note}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
                {evaluations.length === 0 && (
                  <p className="p-4 text-sm text-[#5c4a72]">No votes yet.</p>
                )}
              </div>
            </aside>
          </>
        ) : (
          <main className="flex-1 p-6">
            <p className="mt-8 text-center text-sm text-[#5c4a72]">
              Select an applicant.
            </p>
          </main>
        )}
      </div>
    </div>
  );
}
