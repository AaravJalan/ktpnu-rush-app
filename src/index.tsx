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
import { getDatabase, connectDatabaseEmulator } from "firebase/database";
import { getStorage, connectStorageEmulator } from "firebase/storage";
import { getFunctions, connectFunctionsEmulator } from "firebase/functions";

import { lazy, Suspense, useState } from "react";
import { FirebaseContext } from "@framework/FirebaseContext";
import CheckLogin from "@framework/CheckLogin";
import Footer from "@framework/Footer";

const PortalContainer = lazy(() => import("@portal/PortalContainer"));
const Login = lazy(() => import("@login/Login"));
const DelibPortal = lazy(() => import("@delib/DelibPortal"));
const VoteRound = lazy(() => import("@delib/VoteRound"));

const firebaseConfig = {
  apiKey: "AIzaSyBQDOEtzaF6scLyRpJN9doutxYNaZyuHNc",
  authDomain: "rush.ktpnu.com",
  databaseURL: "https://rush-ktp-default-rtdb.firebaseio.com",
  projectId: "rush-ktp",
  storageBucket: "rush-ktp.appspot.com",
  messagingSenderId: "801440217518",
  appId: "1:801440217518:web:e38305fb52e27b7b66f03f",
  measurementId: "G-YK29FJ5ZLY",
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

if (window.location.hostname === "localhost") {
  connectDatabaseEmulator(database, "localhost", 9000);
  connectStorageEmulator(storage, "localhost", 9199);
  connectFunctionsEmulator(functions, "localhost", 5001);
  connectAuthEmulator(auth, "http://localhost:9099");
  if (!sessionStorage.getItem("givenWarning")) {
    alert(
      "Initializing in emulator mode. If you aren't a developer, contact support@ktpnu.com immediately."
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
  return (
    <FirebaseContext.Provider
      value={{ auth, database, storage, functions, provider }}
    >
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
              path="/vote/:roundId"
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
    </FirebaseContext.Provider>
  );
}

const root = ReactDOM.createRoot(
  document.getElementById("root") as HTMLElement
);
root.render(<Full />);
