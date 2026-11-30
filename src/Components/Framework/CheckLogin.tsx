import { FirebaseContext } from "@framework/FirebaseContext";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { useContext, useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";

export default function CheckLogin(props: { setUser: any; delibs: boolean }) {
  const { auth } = useContext(FirebaseContext);
  const navigate = useNavigate();
  const { setUser, delibs } = props;
  const [loading, setLoading] = useState(true);
  const hasRedirected = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user: any) => {
      if (user) {
        try {
          await user.getIdToken(true);
          setLoading(false);
          setUser(user);
          hasRedirected.current = false;
        } catch {
          await signOut(auth);
        }
      } else {
        setLoading(false);
        if (!hasRedirected.current) {
          hasRedirected.current = true;
          if (delibs) {
            navigate("/login#delibs", { replace: true });
          } else {
            navigate("/login", { replace: true });
          }
        }
      }
    });

    return () => unsubscribe();
  }, [auth, delibs, navigate, setUser]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Loading...</p>
      </div>
    );
  }

  return null;
}