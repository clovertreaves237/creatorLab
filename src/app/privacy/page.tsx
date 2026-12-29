import type { Metadata } from "next";
import Link from "next/link";
import { ContactLink, LegalPage, type LegalSection } from "@/components/legal/LegalPage";
import { paymentsEnabled } from "@/lib/payments/flag";

// Payments paused (PAYMENTS_README.md): payment wording is hidden and comes back with PAYMENTS_ENABLED=true.
const PAY_ON = paymentsEnabled();

export const metadata: Metadata = {
  title: "Privacy Policy — CreatorLab",
  description: "What CreatorLab collects, why, who processes it, and how to delete your data.",
};

const sections: LegalSection[] = [
  {
    id: "collect",
    title: "What we collect",
    body: (
      <>
        <p>We keep this list short on purpose. We collect:</p>
        <ul>
          <li>
            <strong>Account details:</strong> your email address and name. If you sign in with Google, Google shares your
            name, email address and profile picture with us. If you sign up with email, you give us these yourself, plus a
            password, which is handled by our sign-in provider (Supabase). We never see or store your password text.
          </li>
          <li>
            <strong>Profile and preferences:</strong> the niches you choose, your answers to the setup questions, your site
            theme, and optional profile picture, cover picture and short bio.
          </li>
          <li>
            <strong>What you create:</strong> the scripts you generate (so you can find them in your history), the creators you
            save as favourites, and a record of each script request: your account, the niche, the topic and the time.
          </li>
          <li>
            <strong>Your Creator Engine chats:</strong> the messages you write there, the notes and sources you attach, and
            CreatorLab&apos;s replies and scripts. They are saved so each chat remembers what you said and you can come back
            to it. Only you can see them, and you can rename or delete any chat at any time.
          </li>
          <li>
            <strong>Your comments on videos:</strong> the comments you post under a curated video, with their tag and time.
            Unlike chats, comments are <strong>visible to everyone signed in to CreatorLab</strong>, with your display name and
            profile photo. If you report a comment, we keep the report and its reason so the team can check it.
          </li>
          <li>
            <strong>Usage data:</strong> simple activity events such as pages you open, scripts written or the
            &ldquo;Why this worked&rdquo; analysis you open, with the time. We use them to show your activity and to understand how
            CreatorLab is used.
          </li>
          {PAY_ON && (
            <li>
              <strong>Payment references:</strong> when you buy CreatorLab Pro, we keep the amount, the currency, the status,
              the payment method type (MTN Mobile Money or Orange Money) and the transaction reference from our payment provider.
            </li>
          )}
        </ul>
        {PAY_ON && (
          <p>
            <strong>What we never collect:</strong> your mobile money PIN, card numbers or any payment password. You enter
            those only on our payment provider&apos;s pages or on your phone, never on CreatorLab.
          </p>
        )}
      </>
    ),
  },
  {
    id: "not-stored",
    title: "What we do not keep",
    body: (
      <ul>
        <li>
          <strong>Your chats for training.</strong> Your chats and scripts are only used to answer you. They are not used to
          train AI models. They are used to improve CreatorLab only if you turn that on (see &ldquo;Helping improve
          CreatorLab&rdquo; below).
        </li>
        <li>
          <strong>Your searches.</strong> Topic search queries and their results are not stored.
        </li>
        <li>
          <strong>Your social accounts.</strong> You never connect your TikTok or YouTube account. CreatorLab only uses public
          information about the creators our team curates.
        </li>
      </ul>
    ),
  },
  {
    id: "improvement",
    title: "Helping improve CreatorLab (optional)",
    body: (
      <>
        <p>
          This is <strong>off unless you turn it on</strong> in your profile settings (&ldquo;Help improve CreatorLab&rdquo;). When it is on:
        </p>
        <ul>
          <li>Only scripts you mark with a thumbs up, or copy, can be picked. Scripts you mark with a thumbs down never are.</li>
          <li>
            Before anything is picked, your first name, last name, display name and username, and any email addresses and phone
            numbers in the script and your request, are replaced (for example with [NAME]). Your account is not attached.
          </li>
          <li>A CreatorLab admin reads each picked script and approves or rejects it. Only approved ones are used.</li>
          <li>
            Approved scripts are shown to the AI as style examples when it writes scripts for other people in the same niche. They
            are never used to train an AI model.
          </li>
          <li>
            Turning the setting off, deleting the script, or asking to delete your account removes your scripts from the example
            library straight away, including approved ones.
          </li>
        </ul>
        <p>Thumbs up, thumbs down and &ldquo;copied&rdquo; signals are stored with your script so you and we can see which scripts work.</p>
      </>
    ),
  },
  {
    id: "use",
    title: "How we use your data",
    body: (
      <>
        <ul>
          <li>To create and secure your account and keep you signed in.</li>
          <li>To show you creators and topics for your niches and to generate scripts you ask for.</li>
          <li>To keep your script history, favourites and activity so you can come back to them.</li>
          <li>
            {PAY_ON
              ? "To apply plan limits (free daily script, CreatorLab Pro) and to confirm your payments."
              : "To apply the daily script limit that keeps the service running for everyone."}
          </li>
          <li>To send emails you need, such as account confirmation or a role invitation.</li>
          <li>To keep the service safe, fix problems and understand which features are used.</li>
        </ul>
        <p>We do not sell your personal data and we do not use it for advertising.</p>
      </>
    ),
  },
  {
    id: "third-parties",
    title: "Services that process data for us",
    body: (
      <>
        <p>CreatorLab runs on a few trusted services. Each one only receives what it needs to do its job:</p>
        <ul>
          <li>
            <strong>Supabase:</strong> our database and sign-in provider. Stores your account, profile, scripts and activity
            {PAY_ON ? ", and payment records." : " (and payment records, if you paid for a plan in the past)."}
          </li>
          <li>
            <strong>Google:</strong> &ldquo;Sign in with Google&rdquo; (if you use it); the Gemini AI model, which receives your
            messages, attached notes, the earlier messages in that chat and your profile answers to write replies and scripts; and the YouTube Data API, used for public video details and topic search.
          </li>
          <li>
            <strong>Vercel:</strong> hosts the website and keeps short technical logs (for example, request times and errors).
          </li>
          {PAY_ON && (
            <li>
              <strong>Fapshi:</strong> processes CreatorLab Pro payments with MTN Mobile Money and Orange Money. Fapshi and your
              mobile operator handle the payment itself; we receive the result and a transaction reference. Your email address
              is shared with Fapshi for the payment receipt.
            </li>
          )}
          <li>
            <strong>Email delivery:</strong> invitation emails are sent through Google&apos;s Gmail service.
          </li>
          <li>
            <strong>YouTube and TikTok players:</strong> when you play a video on CreatorLab, it plays in the platform&apos;s
            official embedded player, which is provided by YouTube or TikTok under their own privacy policies.
          </li>
        </ul>
        <p>These services may process data outside Cameroon. We choose providers that protect data with industry-standard security.</p>
      </>
    ),
  },
  {
    id: "storage",
    title: "Cookies and local storage",
    body: (
      <p>
        We use the cookies needed to keep you signed in, and your browser&apos;s local storage to remember your site theme. We do
        not use advertising or tracking cookies.
      </p>
    ),
  },
  {
    id: "retention",
    title: "How long we keep data",
    body: (
      <ul>
        <li>Your account data, chats, scripts, favourites and activity: while your account is open, or until you delete them.</li>
        <li>
          After you ask to delete your account: removed within <strong>90 days</strong>, including your script request records.
        </li>
        <li>
          The log of changes made by curators and admins: kept for <strong>one year</strong>.
        </li>
        <li>
          {PAY_ON ? "Payment records" : "Payment records from past purchases"}: kept as long as needed for accounting and to
          resolve payment questions, and as required by law.
        </li>
      </ul>
    ),
  },
  {
    id: "rights",
    title: "Your choices and data deletion",
    body: (
      <>
        <ul>
          <li>
            <strong>See and update</strong> your details on your <Link href="/profile">profile</Link> and{" "}
            <Link href="/account">account</Link> pages.
          </li>
          <li>
            <strong>Delete your scripts</strong> from your script history at any time.
          </li>
          <li>
            <strong>Delete your chats</strong> in the Creator Engine at any time (open a chat&apos;s menu, then Delete). Its
            messages are removed for good.
          </li>
          <li>
            <strong>Delete your comments</strong> under any video at any time (Delete under your comment).
          </li>
          <li>
            <strong>Delete your account</strong> from the <Link href="/account">account page</Link>. Your data is then removed
            within 90 days.
          </li>
          <li>
            <strong>Ask us</strong> for a copy of your data, a correction, or deletion by writing to <ContactLink />. We may ask
            you to confirm the request from the email linked to your account.
          </li>
        </ul>
        <p>We aim to follow Cameroon&apos;s Law No. 2024/017 on the protection of personal data.</p>
      </>
    ),
  },
  {
    id: "security",
    title: "Security",
    body: (
      <p>
        Data is sent over encrypted connections. Each person can only read their own account data and scripts, and
        staff roles are checked on the server for every admin action. Secret keys are kept on the server and never sent to your
        browser. No system is perfectly secure, so please use a strong password and keep your email account safe.
      </p>
    ),
  },
  {
    id: "children",
    title: "Children",
    body: (
      <p>
        CreatorLab is made for creators who can agree to these terms where they live. If you are under 18, please use CreatorLab
        with a parent or guardian&apos;s permission. If you think a child has given us data without permission, contact us and we
        will delete it.
      </p>
    ),
  },
  {
    id: "changes",
    title: "Changes and contact",
    body: (
      <p>
        If we change this policy, we will update the date at the top and, for important changes, tell you in the app or by email.
        For any privacy question or request, write to <ContactLink />.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy"
      highlight="Policy"
      intro={
        <p>
          CreatorLab helps short-form creators in Cameroon and across Africa learn what works and write their own scripts. This
          page explains, in plain words, what personal data we collect, why, who helps us process it, and how you can delete it.
        </p>
      }
      sections={sections}
      otherPage={{ href: "/terms", label: "Read the Terms of Service" }}
    />
  );
}
