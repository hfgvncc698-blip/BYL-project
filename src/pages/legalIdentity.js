// Identity confirmed by the owner and checked against the Pappers listing.
export const LEGAL_IDENTITY = Object.freeze({
  name: "Tom MARIE",
  status: "Entrepreneur individuel (EI) — régime micro-entreprise",
  tradeName: "BOOST YOUR LIFE",
  siren: "821 489 317",
  siret: "821 489 317 00031",
  rcs: "821 489 317 R.C.S. Cannes",
  vat: "FR21821489317",
  address: "18 place des Arcades, 06250 Mougins, France",
  email: "contact@boostyourlife.coach",
});

const labels = {
  fr: ["Mentions légales", "Identité de l’éditeur", "Nom commercial", "Adresse", "Contact", "Entrepreneur individuel (EI) — régime micro-entreprise"],
  en: ["Legal notice", "Publisher identity", "Trade name", "Address", "Contact", "Sole trader (EI) — French micro-enterprise regime"],
  es: ["Aviso legal", "Identidad del editor", "Nombre comercial", "Dirección", "Contacto", "Empresario individual (EI) — régimen francés de microempresa"],
  de: ["Impressum", "Identität des Herausgebers", "Handelsname", "Anschrift", "Kontakt", "Einzelunternehmer (EI) — französische Kleinstunternehmensregelung"],
  it: ["Note legali", "Identità dell’editore", "Nome commerciale", "Indirizzo", "Contatti", "Imprenditore individuale (EI) — regime francese della microimpresa"],
  ru: ["Юридическая информация", "Сведения об издателе", "Коммерческое наименование", "Адрес", "Контакты", "Индивидуальный предприниматель (EI) — французский режим микропредприятия"],
  ar: ["المعلومات القانونية", "هوية الناشر", "الاسم التجاري", "العنوان", "التواصل", "مقاول فردي (EI) — نظام المنشأة الصغيرة الفرنسي"],
};

export function legalIdentitySection(language = "fr") {
  const [, title, trade, address, contact, status] = labels[language] || labels.fr;
  const info = LEGAL_IDENTITY;
  return {
    title,
    items: [
      `${info.name} — ${status}`,
      `${trade} : ${info.tradeName}`,
      `SIREN : ${info.siren}`,
      `SIRET : ${info.siret}`,
      `RCS : ${info.rcs}`,
      `TVA / VAT : ${info.vat}`,
      `${address} : ${info.address}`,
      `${contact} : ${info.email}`,
    ],
  };
}

export function legalNoticeCopy(language = "fr") {
  const [title] = labels[language] || labels.fr;
  return { title, eyebrow: "BoostYourLife.coach", intro: "", sections: [legalIdentitySection(language)] };
}

export const LEGAL_SALES_TITLES = {
  "fr": "Mentions légales et CGV",
  "en": "Legal notice and terms of sale",
  "es": "Aviso legal y condiciones de venta",
  "de": "Impressum und Verkaufsbedingungen",
  "it": "Note legali e condizioni di vendita",
  "ru": "Юридическая информация и условия продажи",
  "ar": "المعلومات القانونية وشروط البيع"
};
