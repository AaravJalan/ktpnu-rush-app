/** Firebase RTDB keys cannot contain `.` — encode emails the same way rules do. */
export function emailKey(email: string) {
  return (email || "").trim().toLowerCase().replace(/\./g, ",");
}

export function isNorthwesternEmail(email: string | null | undefined) {
  if (!email) return false;
  return /^[a-z0-9._%+-]+@(u\.)?northwestern\.edu$/i.test(email);
}

export function isGoogleSignedIn(user: any) {
  if (!user) return false;
  return (
    Array.isArray(user.providerData) &&
    user.providerData.some((p: any) => p?.providerId === "google.com")
  );
}
