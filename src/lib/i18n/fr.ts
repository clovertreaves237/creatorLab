/**
 * French translations, keyed by the exact English text used in the code.
 * Keep {placeholders} unchanged. A missing entry shows the English text (never an error).
 * Tone: "vous", plain and friendly; product names (CreatorLab, Creator Engine buttons) as agreed below.
 */
/** Database texts with a variable part: [pattern on the English text, French with $1, $2...] */
export const FR_PATTERNS: Array<[RegExp, string]> = [
  [/^New: (.+)$/s, "Nouveau : $1"],
  [/^New creators in (.+)$/, "Nouveaux créateurs dans $1"],
  [/^You are now a (curator|admin)$/, "Vous êtes maintenant $1"],
  [/^Your (curator|admin) tools are in your dashboard\.$/, "Vos outils de $1 sont dans votre tableau de bord."],
  [/^Your (curator|admin) access was removed$/, "Votre accès $1 a été retiré"],
  [/^Accept to unlock the (curator|admin) tools in your dashboard\.$/, "Acceptez pour débloquer les outils de $1 dans votre tableau de bord."],
];

export const FR: Record<string, string> = {
  // ---- Header and menus
  Niches: "Niches",
  "Creator Engine": "Moteur Créateur",
  Help: "Aide",
  "CreatorLab home": "Accueil CreatorLab",
  "Switch language": "Changer de langue",
  Subscribe: "S'abonner",
  "Your plan": "Votre formule",
  "Verified account": "Compte vérifié",
  "Saved Niches": "Niches enregistrées",
  "Profile & Dashboard": "Profil et tableau de bord",
  "Plan & Billing": "Formule et facturation",
  "What's new": "Nouveautés",
  "Account Settings": "Paramètres du compte",
  "Curator Workspace": "Espace curateur",
  "Admin Portal": "Portail admin",
  "Send feedback": "Envoyer un avis",
  "Sign Out": "Se déconnecter",
  Login: "Connexion",
  "Get Started": "Commencer",
  "Your profile": "Votre profil",
  "Toggle menu": "Ouvrir ou fermer le menu",
  Language: "Langue",

  // ---- Footer
  "Short-form creator intelligence for Cameroon and Africa: curated creators, fresh topics and ready scripts.":
    "L'intelligence des vidéos courtes pour le Cameroun et l'Afrique : créateurs sélectionnés, sujets frais et scripts prêts à l'emploi.",
  "Gemini generates your scripts strictly from CreatorLab's versioned training rules.":
    "Gemini rédige vos scripts uniquement à partir des règles d'entraînement versionnées de CreatorLab.",
  "Your chats are private to you. Delete them any time.": "Vos discussions sont privées. Supprimez-les quand vous voulez.",
  Product: "Produit",
  Features: "Fonctionnalités",
  "How it works": "Comment ça marche",
  Pricing: "Tarifs",
  FAQ: "FAQ",
  Explore: "Explorer",
  "Help Center": "Centre d'aide",
  Account: "Compte",
  "Become a curator": "Devenir curateur",
  "All rights reserved.": "Tous droits réservés.",
  "Privacy Policy": "Politique de confidentialité",
  "Terms of Service": "Conditions d'utilisation",

  // ---- Theme and colour settings
  "Settings: site theme": "Réglages : thème du site",
  Settings: "Réglages",
  "Site theme and colours": "Thème et couleurs du site",
  "Site theme": "Thème du site",
  "Changes the look of the whole site. Everything else stays where it is.":
    "Change l'apparence de tout le site. Tout le reste reste à sa place.",
  "Choose a theme": "Choisir un thème",
  "Hand-drawn paper, ink and one blue. The original CreatorLab look.":
    "Papier dessiné à la main, encre et un seul bleu. Le style CreatorLab d'origine.",
  "Warm cream, terracotta and serif headings. Soft shapes that rise in gently.":
    "Crème chaud, terracotta et titres à empattements. Des formes douces qui apparaissent en douceur.",
  "Crisp white, deep ink and emerald on a fine grid. Sharp edges, quick wipes.":
    "Blanc net, encre profonde et émeraude sur une grille fine. Angles vifs, transitions rapides.",
  "Accent colour": "Couleur d'accent",
  "Pick the colour you like. Every choice stays easy to read.": "Choisissez la couleur qui vous plaît. Chaque choix reste facile à lire.",
  "Choose an accent colour": "Choisir une couleur d'accent",
  "The theme's own colour": "La couleur du thème",
  Theme: "Thème",
  "Choose any colour": "Choisir n'importe quelle couleur",
  "Made a little darker so text stays easy to read.": "Un peu assombrie pour que le texte reste facile à lire.",
  "Saved on this device and your account.": "Enregistré sur cet appareil et sur votre compte.",
  "Saved on this device.": "Enregistré sur cet appareil.",
  Blue: "Bleu",
  Ocean: "Océan",
  Teal: "Sarcelle",
  Emerald: "Émeraude",
  Olive: "Olive",
  Amber: "Ambre",
  Terracotta: "Terracotta",
  Crimson: "Cramoisi",
  Rose: "Rose",
  Graphite: "Graphite",

  // ---- Notifications
  Notifications: "Notifications",
  "Notifications, {count} unread": "Notifications, {count} non lue(s)",
  "Mark all read": "Tout marquer comme lu",
  "See all notifications": "Voir toutes les notifications",
  "No notifications yet.": "Aucune notification pour l'instant.",
  Unread: "Non lue",
  "just now": "à l'instant",
  "{n} min ago": "il y a {n} min",
  "{n} h ago": "il y a {n} h",
  "{n} d ago": "il y a {n} j",
  Accept: "Accepter",
  Decline: "Refuser",
  "You accepted this invitation.": "Vous avez accepté cette invitation.",
  "You declined this invitation.": "Vous avez refusé cette invitation.",
  "This invitation was withdrawn.": "Cette invitation a été retirée.",
  "Could not answer the invitation.": "Impossible de répondre à l'invitation.",
  "Welcome to CreatorLab": "Bienvenue sur CreatorLab",
  "Finish setting up your profile and pick your niches to see the creators chosen for you.":
    "Terminez la configuration de votre profil et choisissez vos niches pour voir les créateurs sélectionnés pour vous.",
  "Curators just added new creators to study.": "Les curateurs viennent d'ajouter de nouveaux créateurs à étudier.",
  "The CreatorLab team replied to your feedback": "L'équipe CreatorLab a répondu à votre avis",
  "Account deletion scheduled": "Suppression du compte programmée",
  "Your data will be removed within 90 days. Contact us if this was a mistake.":
    "Vos données seront supprimées sous 90 jours. Contactez-nous s'il s'agit d'une erreur.",
  "CreatorLab invites you to become a curator": "CreatorLab vous invite à devenir curateur",
  "CreatorLab invites you to become an admin": "CreatorLab vous invite à devenir admin",
  "Contact the CreatorLab team if you think this is a mistake.": "Contactez l'équipe CreatorLab si vous pensez qu'il s'agit d'une erreur.",
  curator: "curateur",
  admin: "admin",

  // ---- Common words
  Close: "Fermer",
  Done: "Terminé",
  "Sign in": "Se connecter",
  optional: "facultatif",
  Send: "Envoyer",
  Back: "Retour",
  Next: "Suivant",
  New: "Nouveau",
  Share: "Partager",

  // ---- Data notice (sign-up)
  "Transparency & Privacy Notice": "Avis de transparence et de confidentialité",
  "Cameroon Law No. 2024/017 on Personal Data Protection": "Loi camerounaise n° 2024/017 sur la protection des données personnelles",
  "1. Account Information": "1. Informations du compte",
  "We collect your name and email to identify your session and tailor your creator workspace. Passwords are salted and securely managed by Supabase Auth — plain passwords are never stored.":
    "Nous collectons votre nom et votre e-mail pour identifier votre session et adapter votre espace créateur. Les mots de passe sont salés et gérés de façon sécurisée par Supabase Auth ; aucun mot de passe n'est stocké en clair.",
  "2. Your Creator Engine chats": "2. Vos discussions avec le Moteur Créateur",
  "Your Creator Engine chats (your messages, notes and the replies) are saved so each chat remembers what you said. Only you can see them, you can delete any chat at any time, and they are sent to the Gemini AI only to write your replies. We never sell them, and they are never used to improve CreatorLab unless you turn that on in your settings.":
    "Vos discussions avec le Moteur Créateur (vos messages, notes et les réponses) sont enregistrées pour que chaque discussion se souvienne de ce que vous avez dit. Vous seul pouvez les voir, vous pouvez supprimer une discussion à tout moment, et elles ne sont envoyées à l'IA Gemini que pour rédiger vos réponses. Nous ne les vendons jamais, et elles ne servent jamais à améliorer CreatorLab sauf si vous l'activez dans vos réglages.",
  "3. Setup Answers & Saved Niches": "3. Réponses de configuration et niches enregistrées",
  "After sign-up we ask for a username, what describes you, your experience, the platforms you use, your goals, your country, city and language, and at least one niche. We use them only to show you the right creators and write scripts that fit you. You can change them at any time.":
    "Après l'inscription, nous vous demandons un nom d'utilisateur, ce qui vous décrit, votre expérience, les plateformes que vous utilisez, vos objectifs, votre pays, votre ville et votre langue, et au moins une niche. Nous les utilisons uniquement pour vous montrer les bons créateurs et rédiger des scripts qui vous correspondent. Vous pouvez les modifier à tout moment.",
  "4. Your Activity History": "4. Votre historique d'activité",
  "We record what you do in CreatorLab (pages you open, videos you watch, scripts you write, copy or download) and show it back to you under My Activity. Search words are never recorded. Our admins can see this activity to support you and improve the service.":
    "Nous enregistrons ce que vous faites dans CreatorLab (pages ouvertes, vidéos regardées, scripts rédigés, copiés ou téléchargés) et vous le montrons dans Mon activité. Les mots recherchés ne sont jamais enregistrés. Nos admins peuvent voir cette activité pour vous aider et améliorer le service.",
  "5. Right to Complete Deletion": "5. Droit à la suppression complète",
  "You maintain the absolute right to delete your account from your settings page. All associated profile and preference data is irrevocably expunged within 90 days.":
    "Vous gardez le droit absolu de supprimer votre compte depuis vos réglages. Toutes les données de profil et de préférences associées sont définitivement effacées sous 90 jours.",
  "I Acknowledge": "J'ai compris",

  // ---- Feedback window
  "Thank you!": "Merci !",
  "We read every message. If we reply, you will see it under the bell and on the Help page.":
    "Nous lisons chaque message. Si nous répondons, vous le verrez sous la cloche et sur la page Aide.",
  "Please sign in to send feedback, so we can reply to you.": "Connectez-vous pour envoyer un avis, afin que nous puissions vous répondre.",
  "What is it about?": "De quoi s'agit-il ?",
  "Something is broken": "Quelque chose ne marche pas",
  Idea: "Idée",
  Question: "Question",
  "Something I like": "Quelque chose que j'aime",
  "What happened, and what did you expect? Which page or button?": "Que s'est-il passé, et qu'attendiez-vous ? Quelle page ou quel bouton ?",
  "What would make CreatorLab more useful for you?": "Qu'est-ce qui rendrait CreatorLab plus utile pour vous ?",
  "Ask us anything about CreatorLab.": "Posez-nous toutes vos questions sur CreatorLab.",
  "What works well for you?": "Qu'est-ce qui fonctionne bien pour vous ?",
  "How is CreatorLab working for you?": "Comment CreatorLab fonctionne-t-il pour vous ?",
  "Rating from 1 (poor) to 5 (great)": "Note de 1 (mauvais) à 5 (excellent)",
  "1 poor": "1 mauvais",
  "5 great": "5 excellent",
  "Your message": "Votre message",
  "We attach this page ({page}) and whether you are on a phone, to help us fix things.":
    "Nous joignons cette page ({page}) et le type d'appareil (téléphone ou non) pour nous aider à corriger les problèmes.",
  "Could not send.": "Envoi impossible.",
  "Choose what kind of feedback this is.": "Choisissez le type d'avis.",
  "Could not send. Please try again.": "Envoi impossible. Veuillez réessayer.",
  "Feedback is being set up. Please try again later.": "Les avis sont en cours de mise en place. Veuillez réessayer plus tard.",
  "Thanks! You have sent a lot of feedback this hour; please try again later.": "Merci ! Vous avez envoyé beaucoup d'avis cette heure-ci ; réessayez un peu plus tard.",
  "Write a few words so we can help.": "Écrivez quelques mots pour que nous puissions vous aider.",

  // ---- First-time tour
  "Step {n} of {total}": "Étape {n} sur {total}",
  "Skip tour": "Passer la visite",
  "Start creating": "Commencer à créer",
  "Replay this tour any time from Help.": "Relancez cette visite à tout moment depuis l'Aide.",
  "CreatorLab shows you short videos that did far better than usual in your niche, explains why, and helps you write your own script. Everything is free to use.":
    "CreatorLab vous montre les vidéos courtes qui ont bien mieux marché que d'habitude dans votre niche, explique pourquoi, et vous aide à écrire votre propre script. Tout est gratuit.",
  "My niches": "Mes niches",
  "Study the outliers": "Étudiez les vidéos phénomènes",
  "Open a niche, then Creators. Switch between YouTube and TikTok, and tap a video to watch it right on the page.":
    "Ouvrez une niche, puis Créateurs. Passez de YouTube à TikTok, et touchez une vidéo pour la regarder directement sur la page.",
  "Open Creators": "Ouvrir Créateurs",
  "Learn why, then make your own": "Comprenez pourquoi, puis créez la vôtre",
  "\"Why this worked\" explains the likely reasons a video performed. The pen icon turns that video into an original idea for you in the Creator Engine.":
    "« Pourquoi ça a marché » explique les raisons probables du succès d'une vidéo. L'icône stylo transforme cette vidéo en idée originale pour vous dans le Moteur Créateur.",
  "Chat with the Creator Engine": "Discutez avec le Moteur Créateur",
  "Ask for a script of any length, ideas or advice. It remembers the whole chat, so you can say \"make it shorter\" or \"in French\". Each niche keeps its own chats.":
    "Demandez un script de n'importe quelle durée, des idées ou des conseils. Il se souvient de toute la discussion : vous pouvez dire « plus court » ou « en anglais ». Chaque niche garde ses propres discussions.",
  "Open Creator Engine": "Ouvrir le Moteur Créateur",
  "Make it yours": "Personnalisez-le",
  "Add your photo, goals, audience and style in your profile, so every reply fits you. Help and Send feedback are in the menu whenever you need them.":
    "Ajoutez votre photo, vos objectifs, votre public et votre style dans votre profil, pour que chaque réponse vous corresponde. Aide et Envoyer un avis sont dans le menu dès que vous en avez besoin.",
  "My profile": "Mon profil",

  // ---- Phone notifications and What's new
  "Phone notifications": "Notifications sur le téléphone",
  "Optional. Only when the team announces something new; never for anything else. Everything also appears under the bell.":
    "Facultatif. Uniquement quand l'équipe annonce une nouveauté, jamais pour autre chose. Tout apparaît aussi sous la cloche.",
  "On iPhone and iPad, add CreatorLab to your Home Screen first:": "Sur iPhone et iPad, ajoutez d'abord CreatorLab à votre écran d'accueil :",
  "In Safari, tap the Share button": "Dans Safari, touchez le bouton Partager",
  "in the bar at the bottom (on newer iPhones tap ⋯ first, then Share).": "dans la barre en bas (sur les iPhone récents, touchez d'abord ⋯, puis Partager).",
  "Scroll down the list and tap": "Faites défiler la liste et touchez",
  "Add to Home Screen": "Sur l'écran d'accueil",
  "then Add.": "puis Ajouter.",
  "Close Safari, open CreatorLab from its new icon, sign in, and come back here: the switch appears.":
    "Fermez Safari, ouvrez CreatorLab depuis sa nouvelle icône, connectez-vous et revenez ici : le bouton apparaît.",
  "Needs iOS 16.4 or newer (Settings, General, About).": "Nécessite iOS 16.4 ou plus récent (Réglages, Général, Informations).",
  "This browser does not support notifications. You will still see everything under the bell.":
    "Ce navigateur ne gère pas les notifications. Vous verrez quand même tout sous la cloche.",
  "Phone notifications are not switched on for CreatorLab yet.": "Les notifications sur téléphone ne sont pas encore activées pour CreatorLab.",
  "Notifications are blocked for CreatorLab in your browser settings. Allow them there, then come back.":
    "Les notifications de CreatorLab sont bloquées dans les réglages de votre navigateur. Autorisez-les, puis revenez.",
  "Turn off on this device": "Désactiver sur cet appareil",
  "Turn on for this device": "Activer sur cet appareil",
  "On. You will get a notification when the team announces something new.": "Activé. Vous recevrez une notification quand l'équipe annoncera une nouveauté.",
  "Could not switch on notifications.": "Impossible d'activer les notifications.",
  "Off on this device. New things still appear under the bell.": "Désactivé sur cet appareil. Les nouveautés apparaissent toujours sous la cloche.",
  "This device could not be registered.": "Cet appareil n'a pas pu être enregistré.",
  "Notifications are being set up. Please try again later.": "Les notifications sont en cours de mise en place. Veuillez réessayer plus tard.",
  "New in": "Nouveau sur",
  "Features and improvements from the CreatorLab team. Try them while they are fresh.":
    "Les nouvelles fonctionnalités et améliorations de l'équipe CreatorLab. Essayez-les tant qu'elles sont toutes fraîches.",
  "to see what's new.": "pour voir les nouveautés.",
  "Could not load the news. Please reload the page.": "Impossible de charger les nouveautés. Veuillez recharger la page.",
  "Nothing announced yet. New features will show up here and under the bell.":
    "Rien d'annoncé pour l'instant. Les nouveautés apparaîtront ici et sous la cloche.",
  "Try it": "Essayer",

  // ---- Sign in, sign up, verify email
  "{name} sign-in is not available right now. Please use your email and password.":
    "La connexion avec {name} n'est pas disponible pour le moment. Utilisez votre e-mail et votre mot de passe.",
  "Welcome back": "Bon retour",
  "Log in to access your curated creators and script studio": "Connectez-vous pour retrouver vos créateurs sélectionnés et votre studio de scripts",
  Email: "E-mail",
  "Your email address": "Votre adresse e-mail",
  Password: "Mot de passe",
  "Forgot?": "Oublié ?",
  "Your password": "Votre mot de passe",
  "Signing in...": "Connexion...",
  "Sign In": "Se connecter",
  OR: "OU",
  "Continue with Google": "Continuer avec Google",
  "Continue with GitHub": "Continuer avec GitHub",
  "Continue with Apple": "Continuer avec Apple",
  "Don't have an account?": "Pas encore de compte ?",
  "Sign up": "S'inscrire",
  "Loading...": "Chargement...",
  "{name} sign-up is not available right now. Please sign up with your email and password.":
    "L'inscription avec {name} n'est pas disponible pour le moment. Inscrivez-vous avec votre e-mail et un mot de passe.",
  "Create your account": "Créez votre compte",
  "Start discovering viral outliers and generating data-backed scripts": "Découvrez les vidéos qui cartonnent et rédigez des scripts appuyés sur les données",
  "First name": "Prénom",
  "Your first name": "Votre prénom",
  "Last name": "Nom",
  "Your last name": "Votre nom",
  "Min. 8 characters": "8 caractères minimum",
  "Create a secure password": "Créez un mot de passe sûr",
  "Hide password": "Masquer le mot de passe",
  "Show password": "Afficher le mot de passe",
  "What data is collected and why?": "Quelles données sont collectées et pourquoi ?",
  "Creating account...": "Création du compte...",
  Continue: "Continuer",
  "Already have an account?": "Vous avez déjà un compte ?",
  "your email address": "votre adresse e-mail",
  "Check your email": "Consultez vos e-mails",
  "We sent a verification link to:": "Nous avons envoyé un lien de vérification à :",
  "Email Verification Security Gate": "Vérification de l'e-mail",
  "To protect community data and prevent bot registrations, your account cannot access curated creators or scripts until this link is clicked.":
    "Pour protéger les données de la communauté et éviter les inscriptions de robots, votre compte n'a pas accès aux créateurs ni aux scripts tant que ce lien n'a pas été ouvert.",
  "Return to Sign In": "Retour à la connexion",
  "Sign-in did not complete. Please try again.": "La connexion n'a pas abouti. Veuillez réessayer.",
  "Failed to sign in.": "Échec de la connexion.",
  "Invalid login credentials": "E-mail ou mot de passe incorrect.",
  "Please enter both first and last name.": "Veuillez saisir votre prénom et votre nom.",
  "Please enter a valid email address.": "Veuillez saisir une adresse e-mail valide.",
  "Password must be at least 8 characters long.": "Le mot de passe doit contenir au moins 8 caractères.",
  "An unexpected error occurred.": "Une erreur inattendue s'est produite.",
  "Account created successfully! Redirecting to email verification...": "Compte créé ! Redirection vers la vérification de l'e-mail...",
  "User already registered": "Un compte existe déjà avec cet e-mail.",

  // ---- Niches (names and descriptions, also used for database text)
  "Branding & Marketing": "Branding et marketing",
  "Personal branding, corporate marketing, audience acquisition, and conversion strategies.":
    "Marque personnelle, marketing d'entreprise, acquisition d'audience et stratégies de conversion.",
  "Content Creation": "Création de contenu",
  "Video editing workflows, scripting frameworks, equipment tips, and creator monetization.":
    "Méthodes de montage vidéo, structures de script, conseils matériel et monétisation des créateurs.",
  "Tech News": "Actu tech",
  "Emerging tech, AI updates, developer tools, and consumer electronics breakdowns.":
    "Technologies émergentes, nouveautés de l'IA, outils pour développeurs et décryptages d'appareils électroniques.",
  "Faceless Content": "Contenu sans visage",
  "Automated channels, voiceover-driven narratives, and B-roll visual storytelling.":
    "Chaînes automatisées, récits portés par la voix off et narration visuelle en plans de coupe.",
  "Startups & Founders": "Startups et fondateurs",
  "Founder journeys, pitch breakdowns, product launches, and bootstrapping lessons.":
    "Parcours de fondateurs, analyses de pitchs, lancements de produits et leçons d'autofinancement.",
  Live: "Disponible",
  "Coming soon": "Bientôt",

  // ---- Landing page
  "Short-form creator intelligence": "L'intelligence des vidéos courtes",
  "Create viral": "Créez des vidéos",
  "short-form videos.": "courtes qui cartonnent.",
  "Start here!": "Commencez ici !",
  "Learn what works on TikTok and YouTube. Study the top creators in your niche, find this week's topics, and write your own scripts with the Creator Engine, from 15 seconds to 30 minutes.":
    "Découvrez ce qui marche sur TikTok et YouTube. Étudiez les meilleurs créateurs de votre niche, trouvez les sujets de la semaine et écrivez vos propres scripts avec le Moteur Créateur, de 15 secondes à 30 minutes.",
  "I already have an account": "J'ai déjà un compte",
  Toolkit: "Boîte à outils",
  "Curated Creators": "Créateurs sélectionnés",
  "9 TikTok and 9 YouTube creators in every niche, hand-picked by our curators against written criteria.":
    "9 créateurs TikTok et 9 créateurs YouTube dans chaque niche, choisis à la main par nos curateurs selon des critères écrits.",
  "Fresh Topics": "Sujets frais",
  "Search any topic and get up to 10 results from the last 7 days, most recent first.":
    "Cherchez n'importe quel sujet et obtenez jusqu'à 10 résultats des 7 derniers jours, les plus récents d'abord.",
  "Ready Scripts": "Scripts prêts",
  "Ask the Creator Engine for a script of any length, from 15 seconds to 30 minutes, built from our written training rules.":
    "Demandez au Moteur Créateur un script de la durée de votre choix, de 15 secondes à 30 minutes, construit à partir de nos règles d'entraînement écrites.",
  "Your Creator Engine chats are private to you. Delete any chat at any time; they are never used to improve CreatorLab without your permission.":
    "Vos discussions avec le Moteur Créateur sont privées. Supprimez-les quand vous voulez ; elles ne servent jamais à améliorer CreatorLab sans votre accord.",
  "Our privacy promise": "Notre promesse de confidentialité",
  "Cameroon Law No. 2024/017": "Loi camerounaise n° 2024/017",
  "Pick your niches: 3 live today, more coming soon": "Choisissez vos niches : 3 disponibles aujourd'hui, d'autres bientôt",
  "Study the top creators on TikTok and YouTube": "Étudiez les meilleurs créateurs sur TikTok et YouTube",
  "See why a video worked, with the evidence behind each reason": "Comprenez pourquoi une vidéo a marché, avec les preuves derrière chaque raison",
  "Write and edit your own scripts, from 15 seconds to 30 minutes": "Écrivez et modifiez vos propres scripts, de 15 secondes à 30 minutes",
  See: "Comprenez",
  "why it worked.": "pourquoi ça a marché.",
  "Why this worked": "Pourquoi ça a marché",
  "Open any curated video and get a short breakdown of its hook, pacing and audience trigger.":
    "Ouvrez une vidéo sélectionnée et obtenez une courte analyse de son accroche, de son rythme et de ce qui fait réagir le public.",
  "10.4x outlier": "phénomène x10,4",
  "A clear promise in the first 3 seconds, then one idea per cut.": "Une promesse claire dans les 3 premières secondes, puis une idée par plan.",
  "Your script": "Votre script",
  "Timed beats you can edit right in the app, then copy straight into your shoot notes.":
    "Des temps forts minutés à modifier dans l'appli, puis à copier directement dans vos notes de tournage.",
  "Most brands in Douala…": "La plupart des marques à Douala…",
  "Here's what changed…": "Voici ce qui a changé…",
  "Three steps…": "Trois étapes…",
  "Follow for part 2.": "Abonnez-vous pour la partie 2.",
  "Know short-form?": "Vous connaissez les vidéos courtes ?",
  "Curate with us.": "Devenez curateur avec nous.",
  "Curators pick the creators and videos our users learn from. See what we look for and how to apply.":
    "Les curateurs choisissent les créateurs et les vidéos dont nos utilisateurs s'inspirent. Voyez ce que nous recherchons et comment postuler.",
  "Curator criteria": "Critères des curateurs",
  Your: "Vos",
  "Niches.": "niches.",
  "Curated African creators and tailored training rules in each one.": "Des créateurs africains sélectionnés et des règles d'entraînement adaptées dans chacune.",
  "explore {niche}": "explorer {niche}",
  "access creator intelligence": "accéder aux analyses de créateurs",
  "access this feature": "accéder à cette fonctionnalité",
  "Who is CreatorLab for?": "À qui s'adresse CreatorLab ?",
  "Beginner and intermediate short-form creators in Cameroon and across Africa who want to learn what works on TikTok and YouTube, then write their own scripts with that knowledge.":
    "Aux créateurs de vidéos courtes débutants et intermédiaires au Cameroun et partout en Afrique qui veulent comprendre ce qui marche sur TikTok et YouTube, puis écrire leurs propres scripts avec ces connaissances.",
  "Do I have to connect my social media accounts?": "Dois-je connecter mes réseaux sociaux ?",
  "No. CreatorLab only uses public performance numbers for the curated creators. You never link your own TikTok or YouTube account.":
    "Non. CreatorLab utilise uniquement les chiffres publics des créateurs sélectionnés. Vous ne reliez jamais votre propre compte TikTok ou YouTube.",
  "Where does the “Why this worked” analysis come from?": "D'où vient l'analyse « Pourquoi ça a marché » ?",
  "For YouTube videos, Gemini studies the video itself (what is said and shown) together with its public numbers. For TikTok videos it uses the caption, thumbnail and public numbers, and the breakdown says clearly that it is a limited analysis. Every reason shows the evidence it rests on.":
    "Pour les vidéos YouTube, Gemini étudie la vidéo elle-même (ce qui est dit et montré) avec ses chiffres publics. Pour les vidéos TikTok, il utilise la légende, la miniature et les chiffres publics, et l'analyse indique clairement qu'elle est limitée. Chaque raison montre la preuve sur laquelle elle s'appuie.",
  "How is my personal research data protected?": "Comment mes données de recherche sont-elles protégées ?",
  "In line with Cameroon Law No. 2024/017 on personal data protection, your Creator Engine chats are private to you: only you can see them, you can delete any chat at any time, and they are never used to train AI or improve CreatorLab without your permission.":
    "Conformément à la loi camerounaise n° 2024/017 sur la protection des données personnelles, vos discussions avec le Moteur Créateur sont privées : vous seul pouvez les voir, vous pouvez les supprimer à tout moment, et elles ne servent jamais à entraîner une IA ou à améliorer CreatorLab sans votre accord.",
  "Why must visitors register to view creator lists?": "Pourquoi faut-il s'inscrire pour voir les créateurs ?",
  "Visitor access is limited to the landing page and sign-up. Creators, topic search and script generation need a free account, which keeps the service stable for registered creators.":
    "Les visiteurs n'ont accès qu'à la page d'accueil et à l'inscription. Les créateurs, la recherche de sujets et la rédaction de scripts demandent un compte gratuit, ce qui garde le service stable pour les créateurs inscrits.",
  "Can I edit and copy my generated scripts?": "Puis-je modifier et copier mes scripts ?",
  "Yes. Every script opens in an editor inside the app, and you can copy it with one click.":
    "Oui. Chaque script s'ouvre dans un éditeur intégré à l'appli, et vous pouvez le copier en un clic.",
  "Account Required": "Compte requis",
  "To {action}, please create a free account or sign in with your credentials.": "Pour {action}, créez un compte gratuit ou connectez-vous.",
  "Visitor Access Restriction": "Accès limité pour les visiteurs",
  "Unregistered visitors cannot browse curated video intelligence, inspect performance metrics, or write scripts.":
    "Les visiteurs non inscrits ne peuvent pas parcourir les analyses de vidéos, consulter les chiffres de performance ni écrire de scripts.",
  "Create Free Account": "Créer un compte gratuit",
};
