import { createContext, useContext } from "react";

export const RushConfigContext = createContext<RushConfig>({} as RushConfig);

export const useRushConfig = () => useContext(RushConfigContext);

export const formatDate = (iso: string, weekday = false) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    ...(weekday && { weekday: "long" }),
  });
