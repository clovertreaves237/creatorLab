import type { Metadata } from "next";
import { WhatsNew } from "@/components/notifications/WhatsNew";

export const metadata: Metadata = {
  title: "What's new — CreatorLab",
  description: "New features and improvements in CreatorLab.",
};

/** What's new (Phase 6): the team's announcements, read/unread per user, optional phone notifications. */
export default function WhatsNewPage() {
  return <WhatsNew />;
}
