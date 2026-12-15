import ReactDOM from "react-dom/client";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import "./index.css";
import "./rush-theme.css";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  connectAuthEmulator,
} from "firebase/auth";
import {
  getDatabase,
  connectDatabaseEmulator,
  onValue,
  ref,
} from "firebase/database";
import { getStorage, connectStorageEmulator } from "firebase/storage";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";

import { lazy, Suspense, useEffect, useState } from "react";
import { FirebaseContext } from "@framework/FirebaseContext";
import { RushConfigContext } from "@framework/RushConfigContext";
import CheckLogin from "@framework/CheckLogin";
import Footer from "@framework/Footer";

const PortalContainer = lazy(() => import("@portal/PortalContainer"));
const Login = lazy(() => import("@login/Login"));
const DelibPortal = lazy(() => import("@delib/DelibPortal"));
const VoteRound = lazy(() => import("@delib/VoteRound"));

const firebaseConfig = {
  apiKey: "AIzaSyDbjH0UAEJRoOzFKhj9mcuTEeAFtPfilnw",
  authDomain: "rush-ktp-903f6.firebaseapp.com",
  databaseURL: "https://rush-ktp-903f6-default-rtdb.firebaseio.com",
  projectId: "rush-ktp-903f6",
  storageBucket: "rush-ktp-903f6.firebasestorage.app",
  messagingSenderId: "1089236314127",
  appId: "1:1089236314127:web:7db4ff08e64c1034565b7a",
  measurementId: "G-55LKJL5MY3",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const database = getDatabase(app);
const storage = getStorage(app);
const functions = getFunctions(app);

const provider = new GoogleAuthProvider();
provider.addScope("https://www.googleapis.com/auth/userinfo.profile");
// Prefer Northwestern Google accounts for rush + delibs voting.
provider.setCustomParameters({ hd: "u.northwestern.edu" });

if (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") {
  connectDatabaseEmulator(database, "127.0.0.1", 9000);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
  connectAuthEmulator(auth, "http://127.0.0.1:9099");
  if (!sessionStorage.getItem("givenWarning")) {
    alert(
      "Initializing in emulator mode. If you aren't a developer, contact ktpnorthwesterntech@gmail.com immediately."
    );
    sessionStorage.setItem("givenWarning", "true");
  }
}

function RouteFallback() {
  return (
    <div className="flex items-center justify-center min-h-screen">
      <p>Loading...</p>
    </div>
  );
}

function Full() {
  const [user, setUser] = useState(null);
  const [rushConfig, setRushConfig] = useState<RushConfig | null>(null);
  useEffect(
    () => onValue(ref(database, "rush_config"), (s) => setRushConfig(s.val())),
    []
  );
  if (!rushConfig) return <RouteFallback />;
  return (
    <FirebaseContext.Provider
      value={{ auth, database, storage, functions, provider }}
    >
      <RushConfigContext.Provider value={rushConfig}>
        <Router>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route
                path="/"
                element={
                  <>
                    <CheckLogin setUser={setUser} delibs={false} />
                    <PortalContainer user={user} />
                    <Footer />
                  </>
                }
              />
              <Route path="/login" element={<Login />} />
              <Route
                path="/delibs"
                element={
                  <>
                    <CheckLogin setUser={setUser} delibs={true} />
                    <DelibPortal user={user} />
                  </>
                }
              />
              <Route
                path="/vote/:roundId?"
                element={
                  <>
                    <CheckLogin setUser={setUser} delibs={true} />
                    <VoteRound user={user} />
                  </>
                }
              />
              <Route path="/*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </Router>
      </RushConfigContext.Provider>
    </FirebaseContext.Provider>
  );
}

const root = ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement
);
root.render(<Full />);
