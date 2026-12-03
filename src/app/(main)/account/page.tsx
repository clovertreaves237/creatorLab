import { redirect } from "next/navigation";

/**
 * Account settings live on Profile > Settings (password, privacy, scheduled deletion, notifications).
 * Kept as an address because the menu, privacy policy and terms link here. Signed-out visitors are sent to
 * sign in by the middleware first.
 * FR-4 (sign out) and FR-5 (delete the account, data removed within 90 days) are on that Settings tab.
 */
export default function AccountPage() {
  redirect("/profile?tab=settings");
}
