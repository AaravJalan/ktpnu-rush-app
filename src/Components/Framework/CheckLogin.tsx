import { FirebaseContext } from "@framework/FirebaseContext";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { useContext, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { isNorthwesternEmail } from "@delib/voterAccess";

export default function CheckLogin(props: { setUser: (user: User | null) => void; delibs: boolean }): null {
  const { auth } = useContext(FirebaseContext);
  const navigate = useNavigate();
  const { setUser, delibs } = props;

  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      if (!user) {
        setUser(null);
        navigate(delibs ? "/login#delibs" : "/login", { replace: true });
        return;
      }
      try {
        const token = await user.getIdTokenResult();
        if (!active || auth.currentUser !== user) return;
        if (token.signInProvider !== "google.com" || !user.emailVerified || !isNorthwesternEmail(user.email)) {
          setUser(null);
          await signOut(auth);
          return;
        }
        setUser(user);
      } catch {
        if (active && auth.currentUser === user) await signOut(auth);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth, delibs, navigate, setUser]);

  return null;
}
