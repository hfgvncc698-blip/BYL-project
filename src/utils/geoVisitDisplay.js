export function getVisitLocationDisplay(visit = {}) {
  const city = String(visit.city || "").trim();
  const country = String(visit.country || "").trim().toUpperCase();
  const hasCity = Boolean(city) && city.toLowerCase() !== "unknown";
  const hasCountry = Boolean(country) && country !== "UN";
  const hasCoordinates = Number.isFinite(visit.lat) && Number.isFinite(visit.lng)
    && Math.abs(visit.lat) <= 90 && Math.abs(visit.lng) <= 180
    && !(visit.lat === 0 && visit.lng === 0);
  const coordinates = hasCoordinates ? `${visit.lat.toFixed(4)}, ${visit.lng.toFixed(4)}` : "";
  const accuracy = hasCoordinates && Number.isFinite(visit.accuracy) && visit.accuracy >= 0
    ? `Précision ≈ ${Math.round(visit.accuracy)} m` : "";
  const known = visit.knownLocation;
  const knownLabel = known ? [known.city, known.country].filter(value => value && !['unknown', 'UN'].includes(value)).join(', ') : '';
  const knownDate = known?.capturedAt ? new Date(known.capturedAt) : null;
  const knownDateLabel = knownDate && Number.isFinite(knownDate.getTime()) ? knownDate.toLocaleString('fr-FR') : 'date non enregistrée';

  const missingReason = {
    permission_error: "accès non autorisé",
    browser_denied: "permission bloquée",
    remembered_denied: "refus mémorisé",
    timeout: "délai dépassé",
    unavailable: "position introuvable",
    disabled: "localisation désactivée",
    location_consent_missing: "accord de localisation non donné",
    measurement_unusable: "mesure trop ancienne ou inexploitable",
    analytics_disabled: "statistiques désactivées",
    unsupported: "navigateur non compatible",
  }[visit.geoStatus];
  return {
    label: hasCity ? [city, hasCountry ? country : ""].filter(Boolean).join(", ")
      : coordinates || (hasCountry ? country : `Position non disponible${missingReason ? ` — ${missingReason}` : ""}`),
    detail: [
      !hasCity && hasCoordinates ? "Coordonnées reçues, ville non déterminée." : "",
      hasCity && !hasCoordinates ? "Ville connue, mais aucune coordonnée enregistrée : impossible de placer un point précis pour cette visite." : "",
      !hasCity && !hasCoordinates && hasCountry ? "Localisation approximative : pays uniquement." : "",
      hasCoordinates && hasCity ? `Coordonnées : ${coordinates}.` : "",
      !hasCoordinates ? ({
        analytics_disabled: 'Collecte désactivée : le consentement aux statistiques n’est pas activé. Aucune demande de position n’a été lancée.',
        disabled: 'Localisation désactivée dans les préférences du site.',
        legacy_consent_unverified: 'Ancien enregistrement : aucun point affiché sans accord de localisation vérifiable.',
        measurement_unusable: 'La mesure ne permet pas de situer cette ouverture. Aucun ancien point n’a été repris.',
        location_consent_missing: 'Aucun accord de localisation enregistré pour cette visite. Aucun refus dans le navigateur ne peut en être déduit.',
        denied: 'Ancien diagnostic : accès à la localisation non autorisé. Le motif précis n’a pas été enregistré ; impossible de savoir si la personne a cliqué sur « Refuser ».',
        browser_denied: 'Permission du navigateur : bloquée. Le navigateur ne précise pas si cela vient d’un ancien refus, de ses réglages ou du système ; aucun clic sur « Refuser » n’est confirmé pour cette visite.',
        remembered_denied: 'Un précédent accès refusé est mémorisé par le site. Aucune nouvelle demande de localisation n’a été lancée lors de cette ouverture.',
        permission_error: 'Une demande a été lancée ; le navigateur a répondu « accès non autorisé ». Cette réponse ne permet pas de confirmer un clic sur « Refuser ».',
        checking: 'Vérification de la permission du navigateur en cours ; aucun résultat reçu.',
        renewal_required: 'Ancien diagnostic : une acceptation était mémorisée, mais le site a suspendu la demande car l’autorisation actuelle n’était pas confirmée. Cela ne prouve ni une expiration ni un refus.',
        granted: 'Autorisation accordée, mais aucune coordonnée exploitable n’a été enregistrée pour cette visite.',
        prompt: 'Autorisation pas encore accordée. Aucun refus confirmé pour cette visite.',
        pending: 'Position pas encore reçue au moment de la visite.',
        'consent-off': 'Statistiques désactivées pour cette visite.',
        error: 'Erreur de géolocalisation non précisée par le navigateur.',
        requesting: 'Position pas encore reçue au moment de la visite.',
        timeout: 'Délai dépassé lors de la recherche de position.',
        unavailable: 'Le navigateur n’a pas pu déterminer la position.',
        unsupported: 'Géolocalisation non prise en charge par ce navigateur.',
      }[visit.geoStatus] || 'Motif non enregistré pour cette visite ; un refus ne peut pas être déduit.') : "",
      !hasCoordinates && !hasCity && knownLabel ? `Dernière localisation connue du profil : ${knownLabel} (${knownDateLabel}). Elle ne confirme pas le lieu de cette visite.` : '',
      accuracy,
    ].filter(Boolean).join(" "),
  };
}
