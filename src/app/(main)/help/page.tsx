import type { Metadata } from "next";
import { HelpCenter } from "@/components/help/HelpCenter";

export const metadata: Metadata = {
  title: "Help Center — CreatorLab",
  description: "How to use CreatorLab: niches, outlier videos, Why this worked, the Creator Engine, chats, limits and privacy.",
};

/** Help Center (Phase 5). Open to everyone; personalized when signed in. */
export default function HelpPage() {
  return <HelpCenter />;
}
