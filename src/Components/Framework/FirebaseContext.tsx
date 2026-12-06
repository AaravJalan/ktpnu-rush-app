import { createContext } from "react";
import type { Auth, GoogleAuthProvider } from "firebase/auth";
import type { Database } from "firebase/database";
import type { Functions } from "firebase/functions";
import type { FirebaseStorage } from "firebase/storage";

export interface FirebaseContextValue {
  auth: Auth;
  database: Database;
  storage: FirebaseStorage;
  functions: Functions;
  provider: GoogleAuthProvider;
}

export const FirebaseContext = createContext<FirebaseContextValue>(
  {} as FirebaseContextValue
);
