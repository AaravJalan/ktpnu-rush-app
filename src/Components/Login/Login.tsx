import { useContext, useEffect, useRef } from "react";
import GroupPic from "@images/groupPC-min.jpg";
import Logo from "@images/Logo.png";
import { FirebaseContext } from "@framework/FirebaseContext";
import SpaceshipBackground from "@framework/SpaceshipBackground";
import Swal from "sweetalert2";

export default function Login() {
  const firebase = useContext(FirebaseContext).firebase;
  const provider = useContext(FirebaseContext).provider;
  const hasRedirected = useRef(false);
  const isDelibs =
    typeof window !== "undefined" &&
    (window.location.hash.includes("delibs") ||
      window.location.href.includes("delibs"));

  useEffect(() => {
    const unsubscribe = firebase.auth().onAuthStateChanged((user: any) => {
      if (user) {
        if (!hasRedirected.current) {
          hasRedirected.current = true;
          setTimeout(() => {
            if (window.location.hash.includes("delibs")) {
              window.location.href = "/delibs";
            } else {
              window.location.href = "/";
            }
          }, 100);
        }
      } else {
        console.log("DEBUG: signed out");
        hasRedirected.current = false;
      }
    });

    return () => unsubscribe();
  }, [firebase]);

  return (
    <div className="ktp-rush rush-login flex min-h-full">
      <div className="rush-login-panel flex flex-1 flex-col py-12 px-4 sm:px-6 lg:flex-none lg:px-20 xl:px-24">
        <div className="mx-auto w-full max-w-md pt-4 lg:w-[28rem] lg:pt-10">
          <div>
            <img className="h-12 w-auto brightness-0 invert" src={Logo} alt="Kappa Theta Pi" />
            <h2 className="mt-6 text-3xl font-bold tracking-tight text-gray-900 whitespace-nowrap">
              Welcome to Kappa Theta Pi!
            </h2>
            <p className="mt-2 text-sm text-gray-600 font-medium">
              Northwestern&apos;s premiere co-ed technological fraternity
            </p>
          </div>

          <div className="mt-8">
            <div>
              <div className="relative mt-6">
                <div
                  className="absolute inset-0 flex items-center"
                  aria-hidden="true"
                >
                  <div className="w-full border-t border-gray-300" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="rush-login-chip px-2 text-gray-500">
                    {isDelibs
                      ? "Members: sign in to vote"
                      : "If you're ready to apply"}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <div>
                <button
                  onClick={() => {
                    const goHome = () => {
                      if (window.location.href.includes("delibs")) {
                        window.location.href = "/delibs";
                      } else {
                        window.location.href = "/";
                      }
                    };
                    const onAuthError = () => {
                      firebase
                        .auth()
                        .signOut()
                        .then(() => {
                          Swal.fire({
                            title: isDelibs
                              ? "Use a Northwestern gmail account to sign in"
                              : "Use a Northwestern gmail account to sign up",
                          }).then(() => {
                            window.location.reload();
                          });
                        });
                    };

                    // Auth emulator: Google popup often fails once accounts are cleared.
                    // Use a fake Google credential so localhost sign-in stays reliable.
                    if (window.location.hostname === "localhost") {
                      const cred = firebase.auth.GoogleAuthProvider.credential(
                        JSON.stringify({
                          sub: "oPhZQw3y32loJTqUP4iLyxIlISvT",
                          email: "aarav@u.northwestern.edu",
                          email_verified: true,
                        })
                      );
                      firebase
                        .auth()
                        .signInWithCredential(cred)
                        .then(goHome)
                        .catch(onAuthError);
                      return;
                    }

                    firebase
                      .auth()
                      .signInWithPopup(provider)
                      .then(goHome)
                      .catch(onAuthError);
                  }}
                  className="rush-login-cta flex w-full justify-center rounded-md py-2 px-4 text-sm font-medium shadow-sm focus:outline-none focus:ring-2 focus:ring-[#b695e3] focus:ring-offset-2"
                >
                  {isDelibs ? "Sign in" : "Sign up"}
                </button>
              </div>
            </div>
          </div>
        </div>

        <SpaceshipBackground variant="panel" />
      </div>
      <div className="relative hidden w-0 flex-1 lg:block">
        <img
          className="absolute inset-0 h-screen w-full object-cover"
          src={GroupPic}
          alt=""
        />
      </div>
    </div>
  );
}
