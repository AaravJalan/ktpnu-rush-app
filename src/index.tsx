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
  type User,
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

import { useEffect, useState, type ReactNode } from "react";
import { FirebaseContext } from "@framework/FirebaseContext";
import { RushConfigContext } from "@framework/RushConfigContext";
import CheckLogin from "@framework/CheckLogin";
import Footer from "@framework/Footer";
import PortalContainer from "@portal/PortalContainer";
import Login from "@login/Login";
import DelibPortal from "@delib/DelibPortal";
import VoteRound from "@delib/VoteRound";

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
// Firebase sign-out leaves the browser's Google session active.
provider.setCustomParameters({ hd: "u.northwestern.edu", prompt: "select_account" });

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
  const [rushConfig, setRushConfig] = useState<RushConfig | null>();
  useEffect(
    () => onValue(ref(database, "rush_config"), (s) => setRushConfig(s.val()), () => setRushConfig(null)),
    []
  );
  if (rushConfig === undefined) return <RouteFallback />;
  if (rushConfig?.applicationsOpen !== true) {
    return (
      <main className="ktp-rush rush-login">
        <div className="rush-login-panel flex items-center justify-center px-4 text-center">
          <h1 className="text-2xl font-semibold text-inherit! sm:text-3xl">Applications not open yet</h1>
        </div>
      </main>
    );
  }
  return (
    <RushConfigContext.Provider value={rushConfig}>
      <PortalRoutes />
    </RushConfigContext.Provider>
  );
}

function PortalRoutes() {
  const [user, setUser] = useState<User | null>(null);
  const protectedPage = (content: ReactNode, delibs = false) => (
    <>
      <CheckLogin setUser={setUser} delibs={delibs} />
      {content}
    </>
  );

  return (
    <FirebaseContext.Provider value={{ auth, database, storage, functions, provider }}>
      <Router>
        <Routes>
          <Route path="/" element={protectedPage(
            <>
              <PortalContainer key={user?.uid} user={user} />
              <Footer />
            </>
          )} />
          <Route path="/login" element={<Login />} />
          <Route path="/delibs" element={protectedPage(<DelibPortal user={user} />, true)} />
          <Route path="/vote/:roundId?" element={protectedPage(<VoteRound user={user} />, true)} />
          <Route path="/*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </FirebaseContext.Provider>
  );
}

const root = ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement
);
root.render(<Full />);
