export const SITE_URL = "https://boostyourlife.coach";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/logo-byl.png?v=mono-20261202`;
export const SEO_LASTMOD = "2026-05-30";

export function normalizeSeoPath(pathname = "/") {
  const path = String(pathname || "/").split("?")[0].split("#")[0] || "/";
  if (path.length > 1 && path.endsWith("/")) return path.slice(0, -1);
  return path;
}

export function seoUrlForPath(pathname = "/") {
  const path = normalizeSeoPath(pathname);
  return `${SITE_URL}${path === "/" ? "/" : `${path}/`}`;
}

export function seoHrefForPath(pathname = "/") {
  const path = normalizeSeoPath(pathname);
  return path === "/" ? "/" : `${path}/`;
}

export const SEO_ROUTES = {
  "/": {
    title: "Logiciel de coaching sportif et nutritionnel | BoostYourLife",
    description:
      "Créez vos programmes sportifs, préparez vos menus et suivez vos clients avec BoostYourLife.coach, le logiciel des coachs, diététiciens et clubs.",
    lastmod: "2026-12-29",
    priority: "1.0",
    changefreq: "weekly",
    keywords: "logiciel coach sportif, logiciel nutrition, application coaching sportif, suivi client coach, programme entraînement",
    faqs: [
      {
        question: "À qui s'adresse BoostYourLife.coach ?",
        answer:
          "BoostYourLife.coach s'adresse aux coachs sportifs, professionnels de la nutrition, profils hybrides sport-nutrition et clubs qui veulent centraliser leur suivi client.",
      },
      {
        question: "La plateforme convient-elle au coaching en ligne et en présentiel ?",
        answer:
          "Oui. Les programmes, bilans, documents et espaces clients peuvent être utilisés pour un accompagnement à distance, en salle, à domicile ou en cabinet.",
      },
    ],
  },
  "/plans/professionnel": {
    title: "Tarifs logiciel coach sportif, nutrition et club | BoostYourLife",
    description:
      "Comparez les offres Pro Sport, Pro Nutrition, Pro Complet et Licence Club pour gérer clients, programmes, nutrition, équipes et documents.",
    priority: "0.9",
    changefreq: "monthly",
    keywords: "tarif logiciel coach sportif, abonnement logiciel nutrition, logiciel club sport prix",
    faqs: [
      {
        question: "Quelle formule choisir pour un coach sportif indépendant ?",
        answer:
          "La formule Pro Sport est pensée pour créer des programmes, suivre les séances, gérer les clients et exporter des documents professionnels.",
      },
      {
        question: "Les packs Club sont-ils adaptés aux salles et studios ?",
        answer:
          "Oui. Les licences Club ajoutent une vue responsable, plusieurs comptes professionnels, des capacités plus larges et une identité club sur les documents.",
      },
    ],
  },
  "/logiciel-coach-sportif": {
    preview: {
      title: "Un logiciel pour préparer vos séances et suivre vos clients",
      intro: "Créez un programme de coaching sportif, réglez les séries et les temps de repos, puis planifiez les séances. Vos clients retrouvent leur programme dans leur espace ou sur un PDF.",
    },
    related: ["/application-coach-sportif", "/logiciel-suivi-client-coach", "/logiciel-coach-sportif-nutrition"],
    title: "Logiciel pour coach sportif | Programmes et suivi client",
    description:
      "Créez un programme personnalisé à partir de la banque d’exercices, planifiez les séances et partagez le programme avec votre client en ligne ou en PDF.",
    lastmod: "2026-12-29",
    priority: "0.88",
    changefreq: "monthly",
    keywords: "logiciel coach sportif, outil coach sportif, suivi client coach sportif, programme musculation client",
    faqs: [
      {
        question: "Comment créer un programme de musculation pour un client ?",
        answer:
          "Choisissez les exercices dans la banque, puis indiquez les séries, les répétitions, les charges et les temps de repos. Organisez les séances de la semaine et partagez le programme dans l’espace client ou en PDF.",
      },
      {
        question: "Que permet le logiciel pour un coach sportif ?",
        answer:
          "Il permet de créer des programmes, structurer les séances, suivre la progression, centraliser les retours client et générer des exports PDF.",
      },
      {
        question: "Puis-je gérer plusieurs clients depuis le même espace ?",
        answer:
          "Oui. Le tableau de bord regroupe vos clients, leurs programmes, leurs statistiques et leurs documents.",
      },
    ],
  },
  "/application-coach-sportif": {
    preview: {
      title: "Une application de coaching sportif pour guider chaque séance",
      intro: "Depuis votre mobile, ouvrez la séance de votre client, consultez la démonstration et adaptez la charge ou le temps de repos entre deux séries.",
    },
    related: ["/logiciel-coach-sportif", "/logiciel-suivi-client-coach", "/logiciel-salle-de-sport"],
    title: "Application de coaching sportif | Séances sur mobile",
    description:
      "Guidez vos clients pendant leurs séances sur mobile avec les démonstrations vidéo, les consignes de chaque série et le chronomètre de repos.",
    lastmod: "2026-12-29",
    priority: "0.86",
    changefreq: "monthly",
    keywords: "application coach sportif, app coaching sportif, application suivi entraînement client",
    faqs: [
      {
        question: "L'application est-elle accessible depuis mobile ?",
        answer:
          "Oui. BoostYourLife.coach est une application web accessible depuis ordinateur, tablette et mobile, sans installation obligatoire.",
      },
      {
        question: "Le client peut-il voir son programme ?",
        answer:
          "Oui. Chaque client peut accéder à son espace pour consulter ses contenus, suivre ses séances et retrouver les informations partagées.",
      },
    ],
  },
  "/logiciel-suivi-client-coach": {
    preview: {
      title: "Suivi client pour coach sportif en salle et à distance",
      intro: "Après chaque séance, retrouvez les séries, les charges et les répétitions de votre client. Comparez deux séances et ajustez la suivante selon sa progression, en salle ou à distance.",
    },
    related: ["/logiciel-coach-sportif", "/application-coach-sportif", "/logiciel-coach-sportif-nutrition"],
    title: "Logiciel de suivi client pour coach sportif | Progression",
    description:
      "Retrouvez les séances réalisées, les charges et les retours de chaque client. Comparez ses progrès avant de préparer la prochaine séance.",
    lastmod: "2026-12-29",
    priority: "0.85",
    changefreq: "monthly",
    keywords: "logiciel suivi client coach, suivi client coaching, CRM coach sportif",
    faqs: [
      {
        question: "Comment comparer deux séances d’un même client ?",
        answer:
          "Dans sa fiche, reprenez le même exercice sur deux séances. Comparez les charges, les répétitions et la difficulté ressentie avant de préparer la séance suivante.",
      },
      {
        question: "Pourquoi centraliser le suivi client ?",
        answer:
          "Centraliser le suivi évite de disperser les programmes, notes, bilans et documents entre plusieurs outils, ce qui rend l'accompagnement plus lisible.",
      },
      {
        question: "Le suivi peut-il mélanger sport et nutrition ?",
        answer:
          "Oui. Selon la formule, le coach peut gérer le sport, la nutrition ou un suivi complet combinant les deux modules.",
      },
    ],
  },
  "/application-coaching-nutrition": {
    preview: {
      title: "Du bilan au journal alimentaire avec votre application de coaching nutritionnel",
      intro: "Préparez les menus à partir du bilan nutritionnel. Votre client renseigne ses repas et ses ressentis dans son journal alimentaire. Vous pouvez ensuite comparer les quantités prévues et consommées.",
    },
    related: ["/logiciel-nutritionniste", "/logiciel-coach-sportif-nutrition", "/logiciel-suivi-client-coach"],
    title: "Application de coaching nutritionnel | Menus et journal",
    description:
      "Passez du bilan nutritionnel aux menus de la semaine. Partagez les recettes et la liste de courses, puis consultez le journal alimentaire de votre client.",
    lastmod: "2026-12-29",
    priority: "0.86",
    changefreq: "monthly",
    keywords: "application coaching nutrition, logiciel nutrition, bilan nutrition, menu nutrition client",
    faqs: [
      {
        question: "Quels contenus nutrition peut-on préparer ?",
        answer:
          "La plateforme aide à structurer les bilans, rations, menus, recettes, listes de courses et supports partagés avec le client.",
      },
      {
        question: "Les clients peuvent-ils retrouver les documents nutrition ?",
        answer:
          "Oui. Les contenus validés peuvent être partagés dans l'espace client afin de faciliter le suivi entre deux rendez-vous.",
      },
    ],
  },
  "/logiciel-nutritionniste": {
    preview: {
      title: "Du bilan nutritionnel aux menus de vos clients",
      intro: "Rassemblez les habitudes alimentaires et les objectifs de votre client. Préparez sa ration, composez ses menus et partagez les recettes et la liste de courses depuis votre logiciel de nutrition.",
    },
    related: ["/application-coaching-nutrition", "/logiciel-coach-sportif-nutrition", "/logiciel-suivi-client-coach"],
    lastmod: "2026-12-29",
    title: "Logiciel pour diététiciens et nutritionnistes | Bilans et menus",
    description:
      "Préparez vos consultations de nutrition, du bilan alimentaire au calcul de la ration. Partagez les menus, les recettes et la liste de courses avec vos clients.",
    priority: "0.85",
    changefreq: "monthly",
    keywords: "logiciel nutritionniste, logiciel diététicien, bilan nutrition logiciel, ration alimentaire",
    faqs: [
      {
        question: "BoostYourLife.coach remplace-t-il les documents nutrition dispersés ?",
        answer:
          "Il permet de regrouper les bilans, objectifs, menus, recettes et listes de courses dans un espace plus clair et réutilisable.",
      },
      {
        question: "Le logiciel convient-il aux diététiciens et nutritionnistes ?",
        answer:
          "Oui. Les outils nutrition sont conçus pour structurer le suivi, préparer les supports et partager les informations utiles avec le patient.",
      },
    ],
  },
  "/logiciel-coach-sportif-nutrition": {
    preview: {
      title: "Un logiciel pour le coaching sportif et le suivi nutritionnel",
      intro: "Retrouvez le programme sportif et le journal alimentaire dans la fiche d’un même client. Pour préparer son prochain rendez-vous, consultez ses séances et les repas qu’il a renseignés.",
    },
    related: ["/logiciel-coach-sportif", "/application-coaching-nutrition", "/logiciel-nutritionniste"],
    lastmod: "2026-12-29",
    title: "Logiciel de coaching sport et nutrition | Suivi client",
    description:
      "Consultez les séances et le journal alimentaire de chaque client dans un même dossier. Préparez son prochain bilan avec ses résultats et ses ressentis.",
    priority: "0.87",
    changefreq: "monthly",
    keywords: "logiciel coach sportif nutrition, coaching sport nutrition, suivi sportif et nutrition",
    faqs: [
      {
        question: "Comment préparer un bilan sport et nutrition ?",
        answer:
          "Commencez par les séances réalisées et les retours du client. Consultez ensuite son journal alimentaire pour comparer les repas renseignés au menu prévu et préparer les points à discuter au rendez-vous.",
      },
      {
        question: "Peut-on suivre le sport et la nutrition dans le même dossier ?",
        answer:
          "Oui. Les profils hybrides peuvent regrouper programmes sportifs, bilans nutrition, menus, documents et historique client.",
      },
      {
        question: "À qui s'adresse la formule complète ?",
        answer:
          "Elle s'adresse aux coachs qui accompagnent leurs clients sur l'entraînement, l'alimentation et le suivi global de progression.",
      },
    ],
  },
  "/logiciel-club-sport": {
    preview: {
      title: "Un logiciel de gestion pour votre club de sport",
      intro: "Rattachez les coachs au club et suivez leur activité. Le responsable retrouve les professionnels, les clients et les programmes du club, tandis que chaque coach prépare ses séances.",
    },
    related: ["/logiciel-salle-de-sport", "/logiciel-suivi-client-coach", "/logiciel-coach-sportif"],
    lastmod: "2026-12-29",
    title: "Logiciel de gestion de club sportif | Équipe et programmes",
    description:
      "Rattachez vos coachs au club, retrouvez les programmes créés par votre équipe et suivez l’activité de vos professionnels depuis un espace commun.",
    priority: "0.84",
    changefreq: "monthly",
    keywords: "logiciel club sport, logiciel salle de sport, gestion coachs club, suivi clients salle sport",
    faqs: [
      {
        question: "Que permet la licence Club ?",
        answer:
          "Elle permet de rattacher plusieurs pros, suivre les clients, consolider l'activité et harmoniser les documents avec l'identité du club.",
      },
      {
        question: "Est-ce adapté à un studio ou une salle indépendante ?",
        answer:
          "Oui. Les packs Club conviennent aux studios, salles, structures sportives et réseaux qui veulent mieux organiser leur équipe.",
      },
    ],
  },
  "/logiciel-salle-de-sport": {
    preview: {
      title: "Organisez le suivi des adhérents de votre salle de sport",
      intro: "Réunissez vos coachs et leurs programmes dans un même espace. En salle, le coach retrouve la séance de son client et ajuste les exercices et les charges au fil de sa progression.",
    },
    related: ["/logiciel-club-sport", "/application-coach-sportif", "/logiciel-suivi-client-coach"],
    lastmod: "2026-12-29",
    title: "Logiciel pour salle de sport | Suivi des adhérents",
    description:
      "Organisez les séances de vos adhérents en salle de sport. Vos coachs retrouvent les programmes et ajustent les exercices, les séries et les charges.",
    priority: "0.83",
    changefreq: "monthly",
    keywords: "logiciel salle de sport, logiciel studio sport, gestion salle coaching",
    faqs: [
      {
        question: "Pourquoi utiliser un logiciel pour une salle de sport ?",
        answer:
          "Un logiciel permet de suivre les coachs, clients, programmes, documents et actions récentes dans une organisation plus lisible.",
      },
      {
        question: "Peut-on personnaliser les documents au nom de la salle ?",
        answer:
          "Selon le pack choisi, les documents peuvent intégrer l'identité du club ou de la salle pour renforcer la cohérence professionnelle.",
      },
    ],
  },
  "/about": {
    title: "À propos - BoostYourLife.coach",
    description:
      "Découvrez BoostYourLife.coach, la plateforme pensée pour rendre le coaching sportif et nutrition plus clair, suivi et personnalisé.",
    priority: "0.6",
    changefreq: "monthly",
  },
  "/contact": {
    title: "Contact - BoostYourLife.coach",
    description:
      "Contactez BoostYourLife.coach pour une question, une demande pro, un club ou un accompagnement autour de la plateforme.",
    priority: "0.6",
    changefreq: "monthly",
  },
  "/privacy": {
    title: "Politique de confidentialité - BoostYourLife.coach",
    description:
      "Consultez la politique de confidentialité de BoostYourLife.coach et les informations sur la gestion des données personnelles.",
    priority: "0.3",
    changefreq: "yearly",
  },
  "/terms": {
    title: "Conditions d'utilisation - BoostYourLife.coach",
    description:
      "Consultez les conditions d'utilisation de BoostYourLife.coach pour les particuliers, professionnels et clubs.",
    priority: "0.3",
    changefreq: "yearly",
  },
  "/sales-policy": {
    title: "Mentions légales et CGV - BoostYourLife.coach",
    description:
      "Consultez les conditions de vente, abonnements, paiements et facturation de BoostYourLife.coach.",
    priority: "0.3",
    changefreq: "yearly",
  },
};

export const NOINDEX_PREFIXES = [
  "/admin",
  "/account",
  "/activate-account",
  "/auto-program-preview",
  "/cancel",
  "/checkout",
  "/clients",
  "/club-dashboard",
  "/coach-dashboard",
  "/coach",
  "/exercise-bank",
  "/login",
  "/mes-programmes",
  "/nutrition",
  "/nutrition-coach",
  "/payment-cancel",
  "/payment-success",
  "/profile",
  "/programmes-premium",
  "/programmes/",
  "/questionnaire",
  "/register",
  "/reset-password",
  "/verify-email",
  "/settings",
  "/settings-coach",
  "/statistics-coach",
  "/statistiques",
  "/success",
  "/user-dashboard",
];

export const NOINDEX_STATIC_ROUTES = [
  "/activate-account",
  "/login",
  "/register",
  "/reset-password",
  "/verify-email",
  "/programmes-premium",
  "/coach-dashboard",
  "/user-dashboard",
  "/club-dashboard",
  "/settings",
  "/settings-coach",
  "/account/billing",
  "/checkout",
  "/success",
  "/cancel",
];

export const SEO_PUBLIC_LINKS = [
  { href: "/", label: "Accueil" },
  { href: "/plans/professionnel", label: "Tarifs professionnels" },
  { href: "/logiciel-coach-sportif", label: "Logiciel coach sportif" },
  { href: "/application-coach-sportif", label: "Application coach sportif" },
  { href: "/logiciel-suivi-client-coach", label: "Suivi client coach" },
  { href: "/application-coaching-nutrition", label: "Coaching nutrition" },
  { href: "/logiciel-nutritionniste", label: "Logiciel nutritionniste" },
  { href: "/logiciel-coach-sportif-nutrition", label: "Sport et nutrition" },
  { href: "/logiciel-club-sport", label: "Logiciel club de sport" },
  { href: "/logiciel-salle-de-sport", label: "Logiciel salle de sport" },
  { href: "/about", label: "À propos" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Confidentialité" },
  { href: "/terms", label: "Conditions" },
  { href: "/sales-policy", label: "Mentions légales et CGV" },
];

// Only static public documents have a matching directory in the sitemap.
export function publicIndexTarget({ pathname, search, hash }) {
  if (!pathname.endsWith("/index.html")) return null;
  const directory = pathname.slice(0, -"index.html".length);
  const route = directory.slice(0, -1) || "/";
  if (!Object.hasOwn(SEO_ROUTES, route) || directory !== seoHrefForPath(route)) return null;
  return directory + search + hash;
}

export function getSeoForPath(pathname = "/") {
  const path = normalizeSeoPath(pathname);
  const route = SEO_ROUTES[path];
  if (route) {
    return {
      ...route,
      path,
      canonicalPath: path,
      robots: "index,follow",
    };
  }

  const noindex = NOINDEX_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
  return {
    title: "BoostYourLife.coach",
    description:
      "Plateforme de coaching sportif et nutrition pour programmes, suivi client et progression.",
    path,
    canonicalPath: "/",
    robots: noindex ? "noindex,nofollow" : "noindex,follow",
  };
}

export function seoRelatedLinks(route) {
  const paths = SEO_ROUTES[route]?.related || [];
  return SEO_PUBLIC_LINKS.filter(({ href }) => paths.includes(href));
}
