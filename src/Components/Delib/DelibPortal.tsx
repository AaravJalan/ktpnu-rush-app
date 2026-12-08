import { Fragment, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Disclosure, Menu, Transition } from "@headlessui/react";
import { signOut } from "firebase/auth";
import { update, child, ref, onValue, set, get } from "firebase/database";
import { httpsCallable } from "firebase/functions";
import withReactContent from "sweetalert2-react-content";
import Swal from "sweetalert2";
import ApplicantDetails from "@delib/ApplicantDetails";
import {
  CheckCircleIcon,
  NoSymbolIcon,
  MagnifyingGlassIcon,
  PaperAirplaneIcon,
  ExclamationTriangleIcon,
  QrCodeIcon,
} from "@heroicons/react/20/solid";
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline";
import Logo from "@images/Logo.png";
import { FirebaseContext } from "@framework/FirebaseContext";
import { useRushConfig } from "@framework/RushConfigContext";
import {
  DELIB_ROUNDS,
  StarScore,
  aggregateScoresThrough,
  emptyStarScore,
  getDelibRound,
  isInDelibRound,
  isRoundUnlocked,
  scoresFromRoundVotes,
} from "@delib/delibRounds";
import StarIcon from "@delib/StarIcon";
import {
  isNorthwesternEmail,
  isGoogleSignedIn,
} from "@delib/voterAccess";

const navigation = [
  { name: "Deliberations", href: "#", current: true },
];
const userNavigation = [{ name: "Sign out", href: "#" }];
const tabs = [
  { name: "All Applicants", href: "#", count: "84", current: true },
  { name: "Under Consideration", href: "#", count: "84", current: false },
  { name: "Flagged for Review", href: "#", count: "62", current: false },
  { name: "Dropped", href: "#", count: "62", current: false },
];

function classNames(...classes: string[]) {
  return classes.filter(Boolean).join(" ");
}

export default function DelibPortal(props: { user: any }) {
  const { auth, database, functions } = useContext(FirebaseContext);
  const { vpTechContact } = useRushConfig();
  const navigate = useNavigate();
  const swalReact = withReactContent(Swal);
  //@ts-ignore
  const [userGroups, setUserGroups]: [any, any] = useState([{}, {}, {}]); //Under Consideration, flagged for review, dropped
  const [currNav, setCurrNav] = useState("All Applicants");
  const [currSearch, setCurrSearch] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [sortMode, setSortMode] = useState<"alpha" | "round" | "aggregate">(
    "alpha"
  );
  const [activeRoundId, setActiveRoundId] = useState<string>(DELIB_ROUNDS[0].id);
  const [publishedRounds, setPublishedRounds] = useState<Record<string, boolean>>(
    {}
  );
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
      .then((snap) => {
        if (cancelled) return;
        const currUser: ProfileType | null = snap.val();
        const allowed = !!currUser?.admin;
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
  }, [database, props.user]);

  const roundScores = scoresByRound[activeRoundId] || {};
  const aggregateScores = useMemo(
    () => aggregateScoresThrough(scoresByRound, activeRoundId),
    [scoresByRound, activeRoundId]
  );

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

  function handleGroupChange(e: any) {
    setCurrNav(e.target.value);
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
      const scoreA = scores[a]?.sum ?? -1;
      const scoreB = scores[b]?.sum ?? -1;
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
    if (sortMode === "aggregate")
      return sortUIDsByScore(currGroup, aggregateScores);
    return sortUIDsAlphabetically(currGroup);
  }

  function ScoreBubble(props: {
    label: string;
    score?: StarScore;
    tone: "round" | "overall";
  }) {
    const sum = props.score?.sum ?? 0;
    const count = props.score?.count ?? 0;
    const filled = count > 0;
    const isRound = props.tone === "round";
    return (
      <div
        className={classNames(
          "flex min-w-[6.75rem] flex-col items-center justify-center rounded-xl px-3 py-2.5 ring-1",
          isRound
            ? "bg-[#efe8f6] ring-[#c4b4d8]"
            : "bg-white ring-[#d8cce6]"
        )}
      >
        <span
          className={classNames(
            "text-[10px] font-semibold uppercase tracking-wide",
            isRound ? "text-[#4e2a84]" : "text-[#7c6b94]"
          )}
        >
          {props.label}
        </span>
        <span
          className={classNames(
            "mt-1 flex items-baseline gap-1.5 tabular-nums",
            isRound ? "text-[#4e2a84]" : "text-[#5c4a72]"
          )}
        >
          <span className="inline-flex items-center gap-1 text-lg font-bold leading-none">
            <StarIcon
              className="h-5 w-5"
              style={{
                color: filled ? (isRound ? "#4e2a84" : "#7c6b94") : "#c4b4d8",
              }}
            />
            {filled ? sum : "—"}
          </span>
          {filled ? (
            <span className="text-xs font-medium opacity-60">×{count}</span>
          ) : null}
        </span>
      </div>
    );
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

  return (
    <>
      <div className="min-h-screen flex flex-col bg-[#f7f3fb] text-[#211235]">
        {/* Navbar */}
        <Disclosure as="nav" className="bg-[#30194d]">
          {({ open }) => (
            <>
              <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="relative flex h-16 items-center justify-between border-b border-[#a18aba66]">
                  <div className="flex items-center relative">
                    <div className="flex relative top-1">
                      <img className="h-8 w-auto brightness-0 invert" src={Logo} alt="KTP NU" />
                    </div>

                    {/* Links section */}
                    <div className="hidden lg:ml-10 lg:block">
                      <div className="flex space-x-4">
                        {navigation.map((item) => (
                          <a
                            key={item.name}
                            href={item.href}
                            className={classNames(
                              item.current
                                ? "bg-[#4e2a84] text-white"
                                : "text-[#d3c6e4] hover:text-white",
                              "rounded-md px-3 py-2 text-sm font-medium"
                            )}
                            aria-current={item.current ? "page" : undefined}
                          >
                            {item.name}
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-1 justify-center px-2 lg:ml-6 lg:justify-end">
                    {/* Search section */}
                    <div className="w-full max-w-lg lg:max-w-xs">
                      <label htmlFor="search" className="sr-only">
                        Search
                      </label>
                      <div className="relative text-blue-300 focus-within:text-blue-500">
                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                          <MagnifyingGlassIcon
                            className="h-5 w-5"
                            aria-hidden="true"
                          />
                        </div>
                        <input
                          id="search"
                          className="block w-full rounded-md border-0 bg-white py-1.5 pl-10 pr-3 text-gray-900 ring-1 ring-inset ring-blue-200 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-600 sm:text-sm sm:leading-6"
                          placeholder="Search Rushees"
                          type="search"
                          name="search"
                          autoCorrect="off"
                          onChange={(e) => {
                            setCurrSearch(e.target.value);
                          }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex lg:hidden">
                    {/* Mobile menu button */}
                    <Disclosure.Button className="inline-flex items-center justify-center rounded-md bg-blue-50 p-2 text-blue-400 hover:bg-blue-100 hover:text-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-blue-50">
                      <span className="sr-only">Open main menu</span>
                      {open ? (
                        <XMarkIcon
                          className="block h-6 w-6"
                          aria-hidden="true"
                        />
                      ) : (
                        <Bars3Icon
                          className="block h-6 w-6"
                          aria-hidden="true"
                        />
                      )}
                    </Disclosure.Button>
                  </div>

                  {/* Actions section */}
                  <div className="hidden lg:ml-4 lg:block">
                    <div className="flex items-center">
                      {/* Profile dropdown */}
                      <Menu as="div" className="relative ml-3 flex-shrink-0">
                        <div>
                          <Menu.Button className="flex rounded-full bg-blue-50 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 focus:ring-offset-blue-50">
                            <span className="sr-only">Open user menu</span>
                            <img
                              className="h-8 w-8 rounded-full object-cover"
                              src={profPicImg || DEFAULT_PFP}
                              onError={(e) => {
                                e.currentTarget.src = DEFAULT_PFP;
                              }}
                              alt=""
                            />
                          </Menu.Button>
                        </div>
                        <Transition
                          as={Fragment}
                          enter="transition ease-out duration-100"
                          enterFrom="transform opacity-0 scale-95"
                          enterTo="transform opacity-100 scale-100"
                          leave="transition ease-in duration-75"
                          leaveFrom="transform opacity-100 scale-100"
                          leaveTo="transform opacity-0 scale-95"
                        >
                          <Menu.Items className="absolute right-0 z-10 mt-2 w-48 origin-top-right rounded-md bg-white py-1 shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
                            {userNavigation.map((item) => (
                              <Menu.Item key={item.name}>
                                {({ active }) => (
                                  <a
                                    onClick={() =>
                                      signOut(auth).then(
                                        () => navigate("/login#delibs", { replace: true })
                                      )
                                    }
                                    href={item.href}
                                    className={classNames(
                                      active ? "bg-blue-100" : "",
                                      "block py-2 px-4 text-sm text-slate-700"
                                    )}
                                  >
                                    {item.name}
                                  </a>
                                )}
                              </Menu.Item>
                            ))}
                          </Menu.Items>
                        </Transition>
                      </Menu>
                    </div>
                  </div>
                </div>
              </div>

              <Disclosure.Panel className="border-b border-blue-100 bg-blue-50 lg:hidden">
                <div className="space-y-1 px-2 pt-2 pb-3">
                  {navigation.map((item) => (
                    <Disclosure.Button
                      key={item.name}
                      as="a"
                      href={item.href}
                      className={classNames(
                        item.current
                          ? "bg-blue-100"
                          : "hover:bg-blue-100",
                        "block rounded-md px-3 py-2 font-medium text-slate-900"
                      )}
                      aria-current={item.current ? "page" : undefined}
                    >
                      {item.name}
                    </Disclosure.Button>
                  ))}
                </div>
                <div className="border-t border-blue-100 pt-4 pb-3">
                  <div className="mt-3 space-y-1 px-2">
                    {userNavigation.map((item) => (
                      <Disclosure.Button
                        key={item.name}
                        as="a"
                        href={item.href}
                        onClick={() =>
                          signOut(auth).then(() => navigate("/login#delibs", { replace: true }))
                        }
                        className="block rounded-md py-2 px-3 text-base font-medium text-slate-900 hover:bg-blue-100"
                      >
                        {item.name}
                      </Disclosure.Button>
                    ))}
                  </div>
                </div>
              </Disclosure.Panel>
            </>
          )}
        </Disclosure>

        {/* Page heading */}
        <header className="bg-white border-b border-[#c4b4d8] py-8">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex items-center justify-between">
            <div className="min-w-0 flex-1">
              <h1 className="mt-2 text-2xl font-bold leading-7 text-[#211235] sm:truncate sm:text-3xl sm:tracking-tight">
                Deliberations
              </h1>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 xl:mt-0 xl:ml-4">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={showRoundQr}
                    className="inline-flex items-center gap-x-2 rounded-md bg-white py-2.5 px-3.5 text-sm font-semibold text-[#4e2a84] shadow-sm ring-1 ring-inset ring-[#c4b4d8] hover:bg-[#f3edf8]"
                  >
                    <QrCodeIcon className="-ml-0.5 h-5 w-5" aria-hidden="true" />
                    Share / QR
                  </button>
                  <button
                    type="button"
                    onClick={() => {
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
                    }}
                    className="inline-flex items-center gap-x-2 rounded-md bg-[#4e2a84] py-2.5 px-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#654095] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4e2a84]"
                  >
                    <PaperAirplaneIcon
                      className="-ml-0.5 h-5 w-5"
                      aria-hidden="true"
                    />
                    Publish Results to Rushees
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 bg-[#f7f3fb] pt-8 pb-16">
          <div className="mx-auto max-w-7xl sm:px-6 lg:px-8">
            <div className="px-4 sm:px-0">
              {currSearch === "" && (
                <h2 className="text-lg font-medium text-[#211235]">
                  Rush Applicants
                </h2>
              )}
              {currSearch !== "" && (
                <h2 className="text-lg font-medium text-[#211235]">
                  Showing {Object.keys(currGroup).length} results for "
                  {currSearch}"
                </h2>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#c4b4d8] bg-white px-4 py-3">
                <label className="text-sm font-medium text-[#5c4a72]" htmlFor="round-select">
                  Voting round
                </label>
                <select
                  id="round-select"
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
                  className="rounded-md border-0 py-1.5 pl-3 pr-8 text-sm text-[#211235] ring-1 ring-inset ring-[#c4b4d8] focus:ring-2 focus:ring-[#4e2a84]"
                >
                  {DELIB_ROUNDS.map((r) => {
                    const unlocked = isRoundUnlocked(r.id, publishedRounds);
                    const published = !!publishedRounds[r.id];
                    return (
                      <option key={r.id} value={r.id} disabled={!unlocked}>
                        {r.name}
                        {!unlocked ? " (locked)" : published ? " (published)" : ""}
                      </option>
                    );
                  })}
                </select>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <button
                    type="button"
                    onClick={() => setSortMode("alpha")}
                    className={classNames(
                      sortMode === "alpha"
                        ? "bg-[#4e2a84] text-white"
                        : "bg-[#efe8f6] text-[#4e2a84]",
                      "rounded-md px-3 py-1.5 font-medium"
                    )}
                  >
                    A–Z
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortMode("round")}
                    className={classNames(
                      sortMode === "round"
                        ? "bg-[#4e2a84] text-white"
                        : "bg-[#efe8f6] text-[#4e2a84]",
                      "rounded-md px-3 py-1.5 font-medium"
                    )}
                  >
                    <span className="inline-flex items-center gap-1">
                      Round
                      <StarIcon className="h-3.5 w-3.5" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSortMode("aggregate")}
                    className={classNames(
                      sortMode === "aggregate"
                        ? "bg-[#4e2a84] text-white"
                        : "bg-[#efe8f6] text-[#4e2a84]",
                      "rounded-md px-3 py-1.5 font-medium"
                    )}
                  >
                    <span className="inline-flex items-center gap-1">
                      Overall
                      <StarIcon className="h-3.5 w-3.5" />
                    </span>
                  </button>
                </div>
              </div>

              {/* Tabs */}
              <div className="sm:hidden">
                <label htmlFor="tabs" className="sr-only">
                  Select a tab
                </label>
                {/* Use an "onChange" listener to redirect the user to the selected tab URL. */}
                <select
                  id="tabs"
                  name="tabs"
                  className="mt-4 block w-full rounded-md border-0 py-1.5 pl-3 pr-10 ring-1 ring-inset ring-gray-300 focus:ring-2 focus:ring-inset focus:ring-blue-500"
                  defaultValue={tabs.find((tab) => tab.current).name}
                  onChange={handleGroupChange}
                >
                  <option key={"All Applicants"}>All Applicants</option>
                  <option key={"Under Consideration"}>
                    Under Consideration
                  </option>
                  <option key={"Flagged for Review"}>Flagged for Review</option>
                  <option key={"Dropped"}>Dropped</option>
                </select>
              </div>
              <div className="hidden sm:block">
                <div className="border-b border-gray-200">
                  <nav className="mt-2 -mb-px flex space-x-8" aria-label="Tabs">
                    <button
                      key="All Applicants"
                      onClick={() => {
                        setCurrNav("All Applicants");
                      }}
                      className={classNames(
                        currNav === "All Applicants"
                          ? "border-blue-500 text-blue-700"
                          : "border-transparent text-gray-500 hover:border-gray-200 hover:text-gray-700",
                        "whitespace-nowrap border-b-2 py-4 px-1 text-sm font-medium"
                      )}
                    >
                      All Applicants
                      {Object.keys(roundGroups[0]).length +
                      Object.keys(roundGroups[1]).length +
                      Object.keys(roundGroups[2]).length ? (
                        <span
                          className={classNames(
                            currNav === "All Applicants"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-gray-100 text-gray-900",
                            "ml-2 hidden rounded-full py-0.5 px-2.5 text-xs font-medium md:inline-block"
                          )}
                        >
                          {Object.keys(roundGroups[0]).length +
                            Object.keys(roundGroups[1]).length +
                            Object.keys(roundGroups[2]).length}
                        </span>
                      ) : null}
                    </button>
                    <button
                      key="Under Consideration"
                      onClick={() => {
                        setCurrNav("Under Consideration");
                      }}
                      className={classNames(
                        currNav === "Under Consideration"
                          ? "border-blue-500 text-blue-700"
                          : "border-transparent text-green-500 hover:border-gray-200 hover:text-green-700",
                        "whitespace-nowrap border-b-2 py-4 px-1 text-sm font-medium"
                      )}
                    >
                      Under Consideration
                      {Object.keys(roundGroups[0]).length ? (
                        <span
                          className={classNames(
                            currNav === "Under Consideration"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-gray-100 text-gray-900",
                            "ml-2 hidden rounded-full py-0.5 px-2.5 text-xs font-medium md:inline-block"
                          )}
                        >
                          {Object.keys(roundGroups[0]).length}
                        </span>
                      ) : null}
                    </button>
                    <button
                      key="Flagged for Review"
                      onClick={() => {
                        setCurrNav("Flagged for Review");
                      }}
                      className={classNames(
                        currNav === "Flagged for Review"
                          ? "border-blue-500 text-blue-700"
                          : "border-transparent text-yellow-500 hover:border-gray-200 hover:text-yellow-700",
                        "whitespace-nowrap border-b-2 py-4 px-1 text-sm font-medium"
                      )}
                    >
                      Flagged for Review
                      {Object.keys(roundGroups[1]).length ? (
                        <span
                          className={classNames(
                            currNav === "Flagged for Review"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-gray-100 text-gray-900",
                            "ml-2 hidden rounded-full py-0.5 px-2.5 text-xs font-medium md:inline-block"
                          )}
                        >
                          {Object.keys(roundGroups[1]).length}
                        </span>
                      ) : null}
                    </button>
                    <button
                      key="Dropped"
                      onClick={() => {
                        setCurrNav("Dropped");
                      }}
                      className={classNames(
                        currNav === "Dropped"
                          ? "border-blue-500 text-blue-700"
                          : "border-transparent text-red-500 hover:border-gray-200 hover:text-red-700",
                        "whitespace-nowrap border-b-2 py-4 px-1 text-sm font-medium"
                      )}
                    >
                      Dropped
                      {Object.keys(roundGroups[2]).length ? (
                        <span
                          className={classNames(
                            currNav === "Dropped"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-gray-100 text-gray-900",
                            "ml-2 hidden rounded-full py-0.5 px-2.5 text-xs font-medium md:inline-block"
                          )}
                        >
                          {Object.keys(roundGroups[2]).length}
                        </span>
                      ) : null}
                    </button>
                  </nav>
                </div>
              </div>
            </div>

            {/* Stacked list */}
            <ul
              className="mt-5 divide-y divide-gray-200 border-t border-gray-200 sm:mt-0 sm:border-t-0"
            >
              {sortedUids().map((uid) => {
                const candidate = currGroup[uid];
                const roundScore = roundScores[uid] || emptyStarScore();
                const overallScore = aggregateScores[uid] || emptyStarScore();
                return (
                  <li key={uid}>
                    <div className="group block">
                      <div className="flex items-center gap-3 py-4 px-4 sm:px-0">
                        <div
                          onClick={() => {
                            const popupWidth =
                              window.screen.width > 640 ? "750px" : "90vw";
                            swalReact.fire({
                              html: <ApplicantDetails isAdmin={isAdmin} user={candidate} uid={uid} database={database} swapTech={() => {currGroup[uid].cs=!currGroup[uid].cs;setUserGroups(userGroups);}} />,
                              width: popupWidth,
                              showConfirmButton: false,
                              showCloseButton: true,
                            });
                          }}
                          className="flex min-w-0 flex-1 cursor-pointer items-center gap-3"
                        >
                          <img
                            className="h-11 w-11 shrink-0 rounded-full object-cover group-hover:opacity-75"
                            src={candidate.PfpURL}
                            alt=""
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-[#4e2a84]">
                              {candidate.fullName}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-gray-500">
                              {[candidate.major, candidate.grade]
                                .filter(Boolean)
                                .join(" · ") || "—"}
                              {candidate.email ? ` · ${candidate.email}` : ""}
                            </p>
                            <p className="mt-1 flex items-center text-xs text-gray-500">
                              {uid in userGroups[0] && (
                                <>
                                  <CheckCircleIcon
                                    className="mr-1 h-4 w-4 flex-shrink-0 text-green-400"
                                    aria-hidden="true"
                                  />
                                  Under consideration
                                </>
                              )}
                              {uid in userGroups[1] && (
                                <>
                                  <ExclamationTriangleIcon
                                    className="mr-1 h-4 w-4 flex-shrink-0 text-yellow-400"
                                    aria-hidden="true"
                                  />
                                  Flagged for Review
                                </>
                              )}
                              {uid in userGroups[2] && (
                                <>
                                  <NoSymbolIcon
                                    className="mr-1 h-4 w-4 flex-shrink-0 text-red-400"
                                    aria-hidden="true"
                                  />
                                  {candidate.pending_drop
                                    ? "Pending drop"
                                    : "Dropped"}
                                </>
                              )}
                            </p>
                          </div>
                          <div className="mr-8 hidden shrink-0 items-center gap-2 sm:flex lg:mr-12">
                            <ScoreBubble
                              label="Round"
                              score={roundScore}
                              tone="round"
                            />
                            <ScoreBubble
                              label="Overall"
                              score={overallScore}
                              tone="overall"
                            />
                          </div>
                        </div>
                        {isAdmin && (
                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                update(
                                  child(ref(database), "rush_users/" + uid),
                                  {
                                    flagged: false,
                                    dropped: false,
                                    pending_drop: false,
                                  }
                                );
                                moveGroups(uid, candidate, "notDropped");
                              }}
                              className="inline-flex items-center rounded-md bg-green-600 py-2 px-3 text-sm font-semibold text-white shadow-sm hover:bg-green-500"
                            >
                              <CheckCircleIcon
                                className="h-5 w-5"
                                aria-hidden="true"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                update(
                                  child(ref(database), "rush_users/" + uid),
                                  {
                                    flagged: true,
                                    dropped: false,
                                    pending_drop: false,
                                  }
                                );
                                moveGroups(uid, candidate, "flagged");
                              }}
                              className="inline-flex items-center rounded-md bg-yellow-600 py-2 px-3 text-sm font-semibold text-white shadow-sm hover:bg-yellow-500"
                            >
                              <ExclamationTriangleIcon
                                className="h-5 w-5"
                                aria-hidden="true"
                              />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                update(
                                  child(ref(database), "rush_users/" + uid),
                                  {
                                    flagged: false,
                                    pending_drop: true,
                                  }
                                );
                                moveGroups(uid, candidate, "dropped");
                              }}
                              className="inline-flex items-center rounded-md bg-red-600 py-2 px-3 text-sm font-semibold text-white shadow-sm hover:bg-red-500"
                            >
                              <NoSymbolIcon
                                className="h-5 w-5"
                                aria-hidden="true"
                              />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </main>
      </div>
    </>
  );
}
