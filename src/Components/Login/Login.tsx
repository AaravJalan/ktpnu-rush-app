import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import { useContext, useEffect, useRef } from "react";
import GroupPic from "@images/groupPC-min.jpg";
import Logo from "@images/Logo.png";
import { FirebaseContext } from "@framework/FirebaseContext";
import Swal from "sweetalert2";

export default function Login() {
  const { auth, provider } = useContext(FirebaseContext);
  const hasRedirected = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user: any) => {
      if (user) {
        // Only redirect once and if we haven't already redirected
        if (!hasRedirected.current) {
          hasRedirected.current = true;
          // Small delay to ensure auth state is stable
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
        hasRedirected.current = false; // Reset if user logs out
      }
    });

    return () => unsubscribe();
  }, [auth]);

  return (
    <div className="flex min-h-full">
      <div className="flex flex-1 flex-col justify-center py-12 px-4 sm:px-6 lg:flex-none lg:px-20 xl:px-24">
        <div className="mx-auto w-full max-w-sm lg:w-96">
          <div>
            <img className="h-12 w-auto" src={Logo} alt="Kappa Theta Pi" />
            <h2 className="mt-6 text-3xl font-bold tracking-tight text-gray-900">
              Welcome to Kappa Theta Pi!
            </h2>
            <p className="mt-2 text-sm text-gray-600 font-medium">
              Northwestern's premiere co-ed technological fraternity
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
                  <span className="bg-white px-2 text-gray-500">
                    If you're ready to apply
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6">
              <div>
                <button
                  onClick={() => {
                    signInWithPopup(auth, provider)
                      .then(() => {
                        if(window.location.href.includes("delibs")) {
                          window.location.href = "/delibs";
                        } else {
                          window.location.href = "/";
                        }
                      })
                      .catch(() => {
                        signOut(auth)
                          .then(() => {
                            Swal.fire({
                              title:
                                "Use a Northwestern gmail account to sign up",
                            }).then(() => {
                              window.location.reload();
                            });
                          });
                      });
                  }}
                  className="flex w-full justify-center rounded-md border border-transparent bg-indigo-600 py-2 px-4 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                >
                  Sign up
                </button>
              </div>
            </div>
          </div>
        </div>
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