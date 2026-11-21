/** Firebase RTDB keys cannot contain `.` — encode emails the same way rules do. */
export function emailKey(email: string) {
  return (email || "").trim().toLowerCase().replace(/\./g, ",");
}

export function isNorthwesternEmail(email: string | null | undefined) {
  if (!email) return false;
  return /@(u\.)?northwestern\.edu$/i.test(email.trim());
}
