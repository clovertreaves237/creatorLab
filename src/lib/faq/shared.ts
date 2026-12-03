/**
 * Managed FAQ (migration 16, `faqs` table). Admins edit answers in the admin portal (FAQ tab); the landing page and
 * the Help Center read the published ones. The list below is the built-in copy of the starting answers: it is shown
 * only when the table cannot be read (not set up yet, or the database is unreachable), so the pages never go blank.
 * Keep it identical to the seed in supabase/migrations/20261209000001_faqs.sql (a test checks the slugs match).
 */
export type FaqPlacement = "landing" | "help" | "both";

export interface Faq {
  id: string;
  slug: string;
  question: string;
  answer: string;
  question_fr: string | null;
  answer_fr: string | null;
  placement: FaqPlacement;
  position: number;
  published: boolean;
  reviewed_at: string;
  updated_at?: string;
}

export const FAQ_LIMITS = { question: 200, answer: 1200 };
/** An answer not checked for this many days is flagged in the admin tab. */
export const FAQ_REVIEW_DAYS = 90;

export const isPlacement = (v: unknown): v is FaqPlacement => v === "landing" || v === "help" || v === "both";

/** Shown on a page: "landing" shows landing + both; "help" shows help + both. */
export const showsOn = (faq: Pick<Faq, "placement">, page: "landing" | "help") => faq.placement === "both" || faq.placement === page;

/** The question and answer in the visitor's language (French when written, otherwise English). */
export function localize(faq: Pick<Faq, "question" | "answer" | "question_fr" | "answer_fr">, lang: "en" | "fr") {
  if (lang === "fr" && faq.question_fr && faq.answer_fr) return { question: faq.question_fr, answer: faq.answer_fr };
  return { question: faq.question, answer: faq.answer };
}

export function needsReview(faq: Pick<Faq, "reviewed_at">, now = Date.now()): boolean {
  return now - new Date(faq.reviewed_at).getTime() > FAQ_REVIEW_DAYS * 86_400_000;
}

/** Normalizes a slug from a question: "Is CreatorLab free?" -> "is-creatorlab-free". */
export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "faq"
  );
}

const D = "2026-12-03T00:00:00.000Z";
const f = (slug: string, placement: FaqPlacement, position: number, question: string, answer: string, question_fr: string, answer_fr: string): Faq => ({
  id: `builtin-${slug}`,
  slug,
  question,
  answer,
  question_fr,
  answer_fr,
  placement,
  position,
  published: true,
  reviewed_at: D,
});

export const DEFAULT_FAQS: Faq[] = [
  f("who-is-it-for", "landing", 10, "Who is CreatorLab for?",
    "Beginner and intermediate short-form creators in Cameroon and across Africa who want to learn what works on TikTok and YouTube, then write their own scripts with that knowledge.",
    "À qui s'adresse CreatorLab ?",
    "Aux créateurs de vidéos courtes débutants et intermédiaires au Cameroun et partout en Afrique qui veulent comprendre ce qui marche sur TikTok et YouTube, puis écrire leurs propres scripts avec ces connaissances."),
  f("is-it-free", "both", 20, "Is CreatorLab free?",
    "Yes. Every account can use every feature and see every video in every niche. To keep the service fast for everyone, each account can write up to 20 scripts a day.",
    "CreatorLab est-il gratuit ?",
    "Oui. Chaque compte peut utiliser toutes les fonctionnalités et voir toutes les vidéos de toutes les niches. Pour que le service reste rapide pour tous, chaque compte peut écrire jusqu'à 20 scripts par jour."),
  f("connect-accounts", "landing", 30, "Do I have to connect my social media accounts?",
    "No. CreatorLab only uses public performance numbers for the curated creators. You never link your own TikTok or YouTube account.",
    "Dois-je connecter mes réseaux sociaux ?",
    "Non. CreatorLab utilise uniquement les chiffres publics des créateurs sélectionnés. Vous ne reliez jamais votre propre compte TikTok ou YouTube."),
  f("script-length", "both", 40, "How long can my scripts be?",
    "Any length from 15 seconds to 30 minutes. Ask in the Creator Engine, pick a preset or type your own length. Long scripts are written section by section.",
    "Quelle durée peuvent avoir mes scripts ?",
    "De 15 secondes à 30 minutes. Demandez dans le Moteur Créateur, choisissez une durée prédéfinie ou tapez la vôtre. Les longs scripts sont écrits partie par partie."),
  f("why-this-worked", "landing", 50, "Where does the “Why this worked” analysis come from?",
    "For YouTube videos, Gemini studies the video itself (what is said and shown) together with its public numbers. For TikTok videos it uses the caption, thumbnail and public numbers, and the breakdown says clearly that it is a limited analysis. Every reason shows the evidence it rests on.",
    "D'où vient l'analyse « Pourquoi ça a marché » ?",
    "Pour les vidéos YouTube, Gemini étudie la vidéo elle-même (ce qui est dit et montré) avec ses chiffres publics. Pour les vidéos TikTok, il utilise la légende, la miniature et les chiffres publics, et l'analyse indique clairement qu'elle est limitée. Chaque raison montre la preuve sur laquelle elle s'appuie."),
  f("privacy", "landing", 60, "How is my personal data protected?",
    "In line with Cameroon Law No. 2024/017 on personal data protection, your Creator Engine chats are private to you: only you can see them, you can delete any chat at any time, and they are never used to train AI or improve CreatorLab without your permission.",
    "Comment mes données personnelles sont-elles protégées ?",
    "Conformément à la loi camerounaise n° 2024/017 sur la protection des données personnelles, vos discussions avec le Moteur Créateur sont privées : vous seul pouvez les voir, vous pouvez les supprimer à tout moment, et elles ne servent jamais à entraîner une IA ou à améliorer CreatorLab sans votre accord."),
  f("language", "both", 70, "Can I use CreatorLab and write scripts in French?",
    "Yes. Tap EN / FR at the top to use the whole site in French; the Creator Engine then replies and writes scripts in French. You can also ask for another language in the chat, for example Pidgin.",
    "Puis-je utiliser CreatorLab et écrire des scripts en français ?",
    "Oui. Touchez EN / FR en haut pour utiliser tout le site en français ; le Moteur Créateur répond et écrit alors les scripts en français. Vous pouvez aussi demander une autre langue dans la discussion, par exemple le pidgin."),
  f("why-register", "landing", 80, "Why must visitors register to view creator lists?",
    "Visitor access is limited to the landing page and sign-up. Creators, topic search and script writing need a free account, which keeps the service stable for registered creators.",
    "Pourquoi faut-il s'inscrire pour voir les créateurs ?",
    "Les visiteurs n'ont accès qu'à la page d'accueil et à l'inscription. Les créateurs, la recherche de sujets et la rédaction de scripts demandent un compte gratuit, ce qui garde le service stable pour les créateurs inscrits."),
  f("edit-copy", "landing", 90, "Can I edit and copy my scripts?",
    "Yes. Every script opens in an editor inside the app; you can copy it with one click, download it as a text file, and find it again in Profile > Script History.",
    "Puis-je modifier et copier mes scripts ?",
    "Oui. Chaque script s'ouvre dans un éditeur intégré à l'appli ; vous pouvez le copier en un clic, le télécharger en fichier texte et le retrouver dans Profil > Historique des scripts."),
  f("niche-missing", "help", 110, "Why can't I pick some niches?",
    "Only live niches can be picked: Branding & Marketing, Content Creation and Tech News. Faceless Content and Startups & Founders are coming soon.",
    "Pourquoi ne puis-je pas choisir certaines niches ?",
    "Seules les niches disponibles peuvent être choisies : branding et marketing, création de contenu et actu tech. Contenu sans visage et Startups et fondateurs arrivent bientôt."),
  f("no-creators", "help", 120, "The creators did not load.",
    "Check your connection and reload the page. Your niches, chats and scripts are safe.",
    "Les créateurs ne se sont pas chargés.",
    "Vérifiez votre connexion et rechargez la page. Vos niches, discussions et scripts sont en sécurité."),
  f("confirmation-email", "help", 130, "I did not get the confirmation email.",
    "Check your spam folder, then sign in again to resend it.",
    "Je n'ai pas reçu l'e-mail de confirmation.",
    "Regardez dans vos spams, puis reconnectez-vous pour le renvoyer."),
  f("script-use", "help", 140, "Can I use the scripts I write?",
    "Yes, for your own content. You are responsible for what you publish. See the Terms of Service.",
    "Puis-je utiliser les scripts que j'écris ?",
    "Oui, pour votre propre contenu. Vous êtes responsable de ce que vous publiez. Voir les conditions d'utilisation."),
  f("wrong-reply", "help", 150, "I asked a question and got a script (or the other way round).",
    "Tell it directly: \"no script, just ideas\" or \"write the script now\". It follows the latest message.",
    "J'ai posé une question et reçu un script (ou l'inverse).",
    "Dites-le directement : « pas de script, juste des idées » ou « écris le script maintenant ». Il suit le dernier message."),
  f("delete-data", "help", 160, "How do I delete my data?",
    "Delete chats in the Creator Engine, scripts in Profile > Script History, and your account in Account Settings (removed within 90 days).",
    "Comment supprimer mes données ?",
    "Supprimez les discussions dans le Moteur Créateur, les scripts dans Profil > Historique des scripts, et votre compte dans Paramètres du compte (supprimé sous 90 jours)."),
];
