import { useContext, useEffect, useState } from "react";
import { child, get, ref } from "firebase/database";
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

export function useRole(user: any) {
  const { database } = useContext(FirebaseContext);
  const [role, setRole] = useState<Role | null>(null);
  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    const val = (path: string) =>
      get(child(ref(database), path))
        .then((s) => s.val())
        .catch((): any => null);
    Promise.all([
      val(`rush_users/${user.uid}/admin`),
      val(`ktp_member_emails/${emailKey(user.email)}`),
    ]).then(([admin, member]) => {
      if (!cancelled)
        setRole(admin === true ? "admin" : member === true ? "voter" : "rushee");
    });
    return () => {
      cancelled = true;
    };
  }, [database, user]);
  return role;
}
