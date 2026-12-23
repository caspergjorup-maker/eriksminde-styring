// Client-safe sign-in and access rules shared by the sign-in page, the route guard and the server.

/** The role for people who may only use the phone page. */
export const MOBILE_ROLE = "mobil";
/** The one phone account for now; its sign-in name is typed instead of an e-mail. */
export const MOBILE_USERNAME = "kristian";
/** Short PINs are allowed for the phone-only account. */
export const MOBILE_CODE_MIN = 4;
export const MOBILE_CODE_MAX = 50;
/** Phone accounts have no real mailbox, so the address only has to be unique and stable. */
const USERNAME_DOMAIN = "mobil.eriksminde.local";
const USERNAME = /^[a-z0-9][a-z0-9._-]{1,29}$/;

/** "Kristian " and "kristian" are the same person; anything that is not a plain name gives null. */
export function normalizeUsername(input: string): string | null {
  const name = input.trim().toLowerCase();
  return USERNAME.test(name) ? name : null;
}

/** The internal address a username signs in with, or null when the name is not valid. */
export function usernameToEmail(input: string): string | null {
  const name = normalizeUsername(input);
  return name ? `${name}@${USERNAME_DOMAIN}` : null;
}

/** Wraps a short mobile PIN so the auth backend accepts 4-character codes. */
export function mobileAuthPassword(code: string): string {
  return `eriksminde-mobil:${code}`;
}

/** Shown as "who uploaded this": kristian becomes Kristian. */
export function usernameDisplayName(username: string): string {
  return username.charAt(0).toUpperCase() + username.slice(1);
}

/** True for someone who has the phone role and no role that opens the full app. */
export function isMobileOnly(roles: readonly string[]): boolean {
  return roles.includes(MOBILE_ROLE) && !roles.includes("admin") && !roles.includes("member");
}

/** A phone-only person may open the phone page and nothing else. */
export function mobileOnlyMayOpen(pathname: string): boolean {
  return pathname === "/mobil" || pathname.startsWith("/mobil/");
}
