import { useContext, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { get, ref } from "firebase/database";
import { FirebaseContext } from "@framework/FirebaseContext";
import { emailKey } from "@delib/voterAccess";

export type Role = "rushee" | "voter" | "admin";

export const ROLE_TABS: Record<Role, { key: string; name: string }[]> = {
  rushee: [
    { key: "rush", name: "Rush Process" },
    { key: "application", name: "View Application" },
  ],
  voter: [{ key: "vote", name: "Voting" }],
  admin: [
    { key: "vote", name: "Voting" },
    { key: "delibs", name: "Deliberations" },
  ],
};

type Access = { role: Role; profile?: ProfileType };

export function useAccess(user: User | null, includeProfile = false) {
  const { database } = useContext(FirebaseContext);
  const [access, setAccess] = useState<Access | null>(null);
  useEffect(() => {
    setAccess(null);
    if (!user) return undefined;
    let cancelled = false;
    const path = `rush_users/${user.uid}`;
    const read = (key: string) => get(ref(database, key))
      .then((snapshot) => snapshot.val())
      .catch((error): null => {
        console.error("Could not load portal data", error);
        return null;
      });
    // The rush portal already needs the full profile, including its admin flag.
    const key = emailKey(user.email);
    Promise.all([
      read(includeProfile ? path : `${path}/admin`),
      read(`admin_emails/${key}`),
      read(`ktp_member_emails/${key}`),
    ]).then(([entry, adminEmail, member]) => {
      if (cancelled) return;
      const profile = includeProfile ? entry ?? {} : undefined;
      const admin = includeProfile ? profile.admin : entry;
      const role = admin === true || adminEmail === true ? "admin" : member === true ? "voter" : "rushee";
      setAccess({ role, profile });
    });
    return () => { cancelled = true; };
  }, [database, user, includeProfile]);
  return access;
}

export function useRole(user: User | null) {
  return useAccess(user)?.role ?? null;
}
