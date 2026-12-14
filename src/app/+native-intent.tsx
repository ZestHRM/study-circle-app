// Pilot invitation URLs carry only an identifier, never a bearer credential.
export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}) {
  try {
    const url = new URL(path, "studycircleai://app");
    if (
      (url.pathname === "/study-circles/join/pilot" ||
        url.pathname === "/circles/join" ||
        (url.hostname === "circles" && url.pathname === "/join")) &&
      /^[1-9]\d*$/.test(url.searchParams.get("circle") || "")
    )
      return `/circles/join?circle=${url.searchParams.get("circle")}`;
  } catch {
    return "/";
  }
  return path;
}
