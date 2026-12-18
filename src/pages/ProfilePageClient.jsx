import ClientCoachingPacks from '../components/offers/ClientCoachingPacks';
import ClientClubSubscriptions, {useClientClubSubscriptions} from '../components/dashboard/ClientClubSubscriptions';
import { clubText } from '../i18n/clubText';
import { useSearchParams } from 'react-router-dom';
import ClientMemberships from '../components/dashboard/ClientMemberships';
import ClientFollowups from '../components/dashboard/ClientFollowups';
import { ClientSessionPacks } from '../components/dashboard/ClubSessionPacks';
import useSessionDraft from "../hooks/useSessionDraft";
// src/pages/ProfilePageClient.jsx
import React, { useEffect, useRef, useState } from "react";
import {
  Tabs, TabList, Tab, TabPanels, TabPanel,
  Box,
  Heading,
  FormControl,
  FormLabel,
  Input,
  Button,
  Stack,
  useToast,
  Select,
  HStack,
  Text,
  VStack,
  useColorModeValue,
  SimpleGrid,
  Circle,
  Icon,
  Textarea,
  Flex,
} from "@chakra-ui/react";
import { useAuth } from "../AuthContext";
import { doc, getDoc, updateDoc, serverTimestamp, runTransaction } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { useTranslation } from "react-i18next";

import { getAuth } from "firebase/auth";
import {
  MdOutlineFitnessCenter,
  MdOutlineLanguage,
  MdOutlinePerson,
  MdOutlineStraighten,
  MdOutlineTrackChanges,
} from "react-icons/md";
import AppLoading from "../components/ui/AppLoading";
import PageBackButton from "../components/ui/PageBackButton";
import { notify } from "../utils/notify";
import { ensureLanguageLoaded } from "../i18n";
import {
  invalidateClientSnapshotForUser,
  resolveClientSnapshotForUser,
} from "../utils/clientResolver";
import { apiFetch } from "../utils/api";
import { canonicalSharedClientFields, sharedClientFieldPresent } from "../utils/sharedClientFields";
import { saveSelfClientProfile } from "../utils/selfClientProfileWrites";
import { sharedClientMessage } from "../i18n/sharedClientFields";

/* ---- conversions identiques à ClientCreation.jsx ---- */
const KG_PER_LB = 0.45359237;
const IN_PER_FT = 12;
const CM_PER_IN = 2.54;
const toNumber = (v) => {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
};

/* ---------- Langues (codes ISO + libellés UI) ---------- */
const LANGS = [
  { code: "fr", label: "Français" },
  { code: "en", label: "English" },
  { code: "de", label: "Deutsch" },
  { code: "it", label: "Italiano" },
  { code: "es", label: "Español" },
  { code: "ru", label: "Русский" },
  { code: "ar", label: "العربية" },
];
const codeFromAny = (val) => {
  if (!val) return "fr";
  const hit =
    LANGS.find((l) => l.code === val) ||
    LANGS.find((l) => l.label?.toLowerCase() === String(val).toLowerCase());
  return hit?.code || "fr";
};
const labelFromCode = (code) =>
  LANGS.find((l) => l.code === code)?.label || "Français";

function StatMini({ label, value, helper, icon, accent, surfaceBg, borderColor, mutedText, subtleText, glassShadow }) {
  return (
    <Box
      bg={surfaceBg}
      border="1px solid"
      borderColor={borderColor}
      borderRadius="22px"
      p={4}
      position="relative"
      overflow="hidden"
      boxShadow={glassShadow}
      _before={{
        content: '""',
        position: "absolute",
        right: "-18px",
        bottom: "-22px",
        w: "110px",
        h: "110px",
        borderRadius: "full",
        bg: `${accent}16`,
        filter: "blur(24px)",
      }}
    >
      <HStack justify="space-between" align="flex-start" position="relative" zIndex={1}>
        <Box minW={0}>
          <Text fontSize="sm" color={mutedText} fontWeight="600">
            {label}
          </Text>
          <Text mt={2} fontSize={{ base: "xl", md: "2xl" }} fontWeight="600" letterSpacing="-0.03em">
            {value}
          </Text>
          {helper ? (
            <Text mt={2} fontSize="sm" color={subtleText}>
              {helper}
            </Text>
          ) : null}
        </Box>
        <Circle size="42px" bg={`${accent}20`} color={accent} flexShrink={0}>
          <Icon as={icon} boxSize="20px" />
        </Circle>
      </HStack>
    </Box>
  );
}

function SectionCard({ title, subtitle, icon, accent, children, cardBg, borderColor, glassShadow, subtleText }) {
  return (
    <Box
      bg={cardBg}
      borderRadius="22px"
      p={{ base: 4, md: 5 }}
      boxShadow={glassShadow}
      border="1px solid"
      borderColor={borderColor}
      position="relative"
      overflow="hidden"
      _before={{
        content: '""',
        position: "absolute",
        right: "-20px",
        bottom: "-24px",
        w: "140px",
        h: "140px",
        borderRadius: "full",
        bg: `${accent}14`,
        filter: "blur(30px)",
      }}
    >
      <HStack justify="space-between" align="flex-start" mb={4} position="relative" zIndex={1}>
        <HStack spacing={3} align="flex-start">
          <Circle size="40px" bg={`${accent}20`} color={accent} flexShrink={0}>
            <Icon as={icon} boxSize="20px" />
          </Circle>
          <Box>
            <Heading size="md" letterSpacing="-0.02em">{title}</Heading>
            {subtitle ? (
              <Text mt={1} fontSize="sm" color={subtleText}>
                {subtitle}
              </Text>
            ) : null}
          </Box>
        </HStack>
      </HStack>
      <Box position="relative" zIndex={1}>{children}</Box>
    </Box>
  );
}

export default function ProfilePageClient() {
  const [hiddenFollowupIds,setHiddenFollowupIds]=useState([]);
  const allClubSubscriptions = useClientClubSubscriptions();
  const clubSubscriptions = {...allClubSubscriptions,groups:allClubSubscriptions.groups?.filter(g=>!hiddenFollowupIds.includes(g.clientId))};
  const [profileParams, setProfileParams] = useSearchParams();
  const tabTrackBg = useColorModeValue('blackAlpha.50', 'whiteAlpha.100');
  const { t, i18n } = useTranslation("common");
  const { user } = useAuth();
  const auth = getAuth();
  const toast = useToast();

  const [isLoading, setLoading] = useState(true);
  const [isSaving, setSaving] = useState(false);
  const [clientDocId, setClientDocId] = useState(null);

  // unités & taille/poids
  const [heightUnit, setHeightUnit] = useState("cm"); // "cm" | "ft"
  const [weightUnit, setWeightUnit] = useState("kg"); // "kg" | "lbs"
  const [heightCm, setHeightCm] = useState("");
  const [heightFt, setHeightFt] = useState("");
  const [heightIn, setHeightIn] = useState("");

  // 🔤 langue (on stocke le code) + le reste du formulaire
  const [langCode, setLangCode] = useState("fr");
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    dateNaissance: "",
    sexe: "",
    poids: "",
    niveauSportif: "Débutant",
    objectifs: "Perte de poids",
    notes: "",
  });

  const [initialEmail, setInitialEmail] = useState("");
  const [profileDraft, setProfileDraft] = useSessionDraft(user?.uid ? `profile:${user.uid}` : null, null);
  const sharedProfileBaseline = useRef({});
  const sharedDirtyFields = useRef(new Set());
  const restoredDraftRef = useRef(false);
  const draftTouchedRef = useRef(false);
  useEffect(() => {
    if (isLoading || restoredDraftRef.current) return;
    restoredDraftRef.current = true;
    if (!profileDraft) return;
    if (profileDraft.sharedBaseline && Array.isArray(profileDraft.sharedDirtyFields)) {
      sharedProfileBaseline.current = profileDraft.sharedBaseline;
      sharedDirtyFields.current = new Set(profileDraft.sharedDirtyFields.filter(field => field !== 'email'));
    }
    setForm(profileDraft.form);
    setHeightUnit(profileDraft.heightUnit); setWeightUnit(profileDraft.weightUnit);
    setHeightCm(profileDraft.heightCm); setHeightFt(profileDraft.heightFt); setHeightIn(profileDraft.heightIn);
    setLangCode(profileDraft.langCode);
  }, [isLoading, profileDraft]);
  useEffect(() => {
    if (isLoading || !draftTouchedRef.current) return;
    setProfileDraft({ form, heightUnit, weightUnit, heightCm, heightFt, heightIn, langCode, sharedBaseline: sharedProfileBaseline.current, sharedDirtyFields: [...sharedDirtyFields.current] });
  }, [form, heightUnit, weightUnit, heightCm, heightFt, heightIn, langCode, isLoading, setProfileDraft]);

  const pageBg = useColorModeValue("#F5F7FB", "#070B14");
  const surfaceBg = useColorModeValue("rgba(255,255,255,0.85)", "rgba(15,21,35,0.86)");
  const surfaceBgStrong = useColorModeValue("rgba(255,255,255,0.95)", "rgba(11,16,27,0.95)");
  const cardBg = surfaceBg;
  const borderColor = useColorModeValue("rgba(15,23,42,0.08)", "rgba(255,255,255,0.08)");
  const borderStrong = useColorModeValue("rgba(15,23,42,0.12)", "rgba(255,255,255,0.12)");
  const mutedText = useColorModeValue("rgba(17,24,39,0.68)", "rgba(255,255,255,0.68)");
  const subtleText = useColorModeValue("rgba(17,24,39,0.52)", "rgba(255,255,255,0.46)");
  const textColor = useColorModeValue("#111827", "white");
  const glassShadow = useColorModeValue(
    "0 20px 50px rgba(15,23,42,0.08)",
    "0 20px 60px rgba(0,0,0,0.35)"
  );
  const topGlow = useColorModeValue("rgba(59,130,246,0.10)", "rgba(59,130,246,0.14)");
  const bottomGlow = useColorModeValue("rgba(16,185,129,0.08)", "rgba(16,185,129,0.10)");
  const heroGlow = useColorModeValue("rgba(59,130,246,0.08)", "rgba(59,130,246,0.10)");
  const heroSecondaryGlow = useColorModeValue("rgba(16,185,129,0.08)", "rgba(16,185,129,0.10)");
  const activeBlue = "#3B82F6";
  const activeGreen = "#10B981";
  const activePurple = "#8B5CF6";

  /* ---------- applyLanguage: change toute l'appli immédiatement ---------- */
  const applyLanguage = async (code) => {
    const next = codeFromAny(code);
    await ensureLanguageLoaded(next);
    i18n.changeLanguage(next);
    localStorage.setItem("i18nextLng", next);
    // RTL pour arabe
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
      document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
    }
  };

  /* ---------- Chargement initial users/{uid} + clients/{uid} ---------- */
  useEffect(() => {
    if (!user?.uid) return;
    const load = async () => {
      try {
        const usersRef = doc(db, "users", user.uid);
        const [userSnap, clientSnap] = await Promise.all([
          getDoc(usersRef),
          resolveClientSnapshotForUser(user, { logPrefix: "ProfilePageClient" }),
        ]);
        setClientDocId(clientSnap?.id || null);

        if (userSnap.exists()) {
          const u = userSnap.data();
          const accountEmail = (auth.currentUser?.email || u.email || "").trim();
          setForm((prev) => ({
            ...prev,
            firstName: u.firstName || "",
            lastName: u.lastName || "",
            email: accountEmail,
            phone: u.telephone || u.phone || "",
          }));
          setInitialEmail(accountEmail);

          if (
            accountEmail &&
            accountEmail.toLowerCase() !== String(u.email || "").trim().toLowerCase()
          ) {
            const emailSyncWrites = [
              updateDoc(usersRef, {
                email: accountEmail,
                pendingEmailChange: null,
                updatedAt: serverTimestamp(),
              }),
            ];
            if (clientSnap?.exists()) {
              emailSyncWrites.push(
                updateDoc(clientSnap.ref, {
                  email: accountEmail,
                  pendingEmailChange: null,
                  updatedAt: serverTimestamp(),
                })
              );
            }
            Promise.all(emailSyncWrites).catch((syncError) => {
              console.warn(
                "[ProfilePageClient] verified email sync skipped",
                syncError?.message || syncError
              );
            });
          }
        }

        if (clientSnap?.exists()) {
          const c = clientSnap.data();
          const shared = canonicalSharedClientFields(c);
          sharedProfileBaseline.current = shared;
          sharedDirtyFields.current.clear();

          // unités (défaut cm/kg)
          const units = c?.settings?.units || { height: "cm", weight: "kg" };
          setHeightUnit(units.height === "ft" ? "ft" : "cm");
          setWeightUnit(units.weight === "lbs" ? "lbs" : "kg");

          // taille
          const cm = shared.heightCm;
          if (cm != null) {
            if (units.height === "cm") setHeightCm(String(cm));
            else {
              const totalIn = cm / CM_PER_IN;
              const ft = Math.floor(totalIn / IN_PER_FT);
              const inch = Math.round(totalIn - ft * IN_PER_FT);
              setHeightFt(String(ft));
              setHeightIn(String(inch));
            }
          }

          // poids (affiché selon unité)
          const kg = shared.weightKg;
          let poidsAffiche = "";
          if (kg != null) {
            poidsAffiche =
              units.weight === "kg"
                ? String(kg)
                : String(Math.round(kg / KG_PER_LB));
          }

          // langue (accepte code, label, ou settings.langCode)
          setLangCode(shared.preferredLang || codeFromAny(i18n.language));

          setForm((prev) => ({
            ...prev,
            dateNaissance: shared.birthDate,
            sexe: shared.gender,
            poids: poidsAffiche,
            niveauSportif: c.niveauSportif || prev.niveauSportif,
            objectifs: c.objectifs || prev.objectifs,
            notes: c.notes || "",
            email: prev.email || c.email || "",
            phone: prev.phone || c.telephone || "",
            firstName: sharedClientFieldPresent(c, "firstName") ? shared.firstName : prev.firstName,
            lastName: sharedClientFieldPresent(c, "lastName") ? shared.lastName : prev.lastName,
          }));
        } else {
          const next = codeFromAny(i18n.language);
          setLangCode(next);

        }
      } catch (error) {
        console.error("[PROFILE] load error", error);
        toast({
          title: t("profile.toasts.load_error_title"),
          description: error?.message || t("profile.toasts.load_error_desc"),
          status: "error",
          isClosable: true,
        });
      } finally {
        setLoading(false);
      }
    };
    load();
     
  }, [user]);

  /* ---------- Handlers champs ---------- */
  const onField = (e) => {
    const { name, value } = e.target;
    const sharedField = {firstName:'firstName',lastName:'lastName',dateNaissance:'birthDate',sexe:'gender',poids:'weightKg'}[name];
    if (sharedField) sharedDirtyFields.current.add(sharedField);
    setForm((p) => ({ ...p, [name]: value }));
  };

  const onHeightUnitChange = (next) => {
    if (next === heightUnit) return;
    if (next === "ft") {
      const cm = toNumber(heightCm);
      if (cm != null) {
        const totalIn = cm / CM_PER_IN;
        const ft = Math.floor(totalIn / IN_PER_FT);
        const inch = Math.round(totalIn - ft * IN_PER_FT);
        setHeightFt(String(ft));
        setHeightIn(String(inch));
      }
    } else {
      const ft = toNumber(heightFt) ?? 0;
      const inch = toNumber(heightIn) ?? 0;
      const cm = Math.round((ft * IN_PER_FT + inch) * CM_PER_IN);
      setHeightCm(cm ? String(cm) : "");
    }
    setHeightUnit(next);
  };

  const onWeightUnitChange = (next) => {
    if (next === weightUnit) return;
    const cur = toNumber(form.poids);
    if (cur != null) {
      const converted =
        next === "kg"
          ? (cur * KG_PER_LB).toFixed(1) // lbs -> kg
          : (cur / KG_PER_LB).toFixed(0); // kg -> lbs
      setForm((c) => ({ ...c, poids: converted }));
    }
    setWeightUnit(next);
  };

  const onLanguageChange = (e) => {
    sharedDirtyFields.current.add('preferredLang');
    const next = codeFromAny(e.target.value);
    setLangCode(next);
    applyLanguage(next);
  };

  /* ---------- Payload client (conversions) ---------- */
  const buildComputedClientPayload = (emailOverride) => {
    // height -> cm
    let heightCmOut = null;
    if (heightUnit === "cm") {
      const v = toNumber(heightCm);
      heightCmOut = v == null ? null : Math.round(v);
    } else {
      const ft = toNumber(heightFt) ?? 0;
      const inch = toNumber(heightIn) ?? 0;
      const totalIn = ft * IN_PER_FT + inch;
      heightCmOut = heightFt === "" && heightIn === "" ? null : Math.round(totalIn * CM_PER_IN);
    }
    // weight -> kg
    const w = toNumber(form.poids);
    const weightKgOut =
      w == null
        ? null
        : weightUnit === "lbs"
        ? +(w * KG_PER_LB).toFixed(1)
        : +(+w).toFixed(1);

    const emailToUse = (emailOverride ?? form.email ?? "").trim();
    const langLabel = labelFromCode(langCode);

    return {
      prenom: form.firstName?.trim() || "",
      nom: form.lastName?.trim() || "",
      email: emailToUse,
      telephone: (form.phone || "").trim(),
      dateNaissance: form.dateNaissance || "",
      sexe: form.sexe || "",
      niveauSportif: form.niveauSportif || "",
      objectifs: form.objectifs || "",
      langue: langLabel, // compat historique
      notes: form.notes || "",
      heightCm: heightCmOut,
      weightKg: weightKgOut,
      settings: {
        units: { height: heightUnit, weight: weightUnit },
        defaultLanguage: langLabel,
        langCode,
      },
      updatedAt: serverTimestamp(),
    };
  };

  /* ---------- Mise à jour Firestore (users + clients) ---------- */
  const updateFirestoreDocs = async (emailOverride) => {
    const emailToUse = (emailOverride ?? form.email ?? "").trim();

    let resolvedClientId = clientDocId;
    if (!resolvedClientId) {
      const resolvedClient = await resolveClientSnapshotForUser(user, {
        disableCache: true,
        logPrefix: "ProfilePageClientSave",
      });
      resolvedClientId = resolvedClient?.id || null;
      if (resolvedClientId) setClientDocId(resolvedClientId);
    }

    if (!resolvedClientId) {
      throw new Error("client-profile-not-resolved");
    }

    const computed = buildComputedClientPayload(emailToUse);
    const draft = canonicalSharedClientFields({...computed, preferredLang:langCode});
    const clientExtras = {telephone:computed.telephone,niveauSportif:computed.niveauSportif,
      objectifs:computed.objectifs,notes:computed.notes,'settings.units':computed.settings.units};
    invalidateClientSnapshotForUser(user);
    const savedProfile = await saveSelfClientProfile({db,runTransaction,doc,serverTimestamp,uid:user.uid,clientId:resolvedClientId,
      baseline:sharedProfileBaseline.current,draft,dirtyFields:[...sharedDirtyFields.current],clientExtras,
      userExtras:{telephone:computed.telephone}});
    sharedProfileBaseline.current = savedProfile;
    sharedDirtyFields.current.clear();
    invalidateClientSnapshotForUser(user);
  };

  /* ---------- Submit ---------- */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user?.uid || !auth.currentUser || isSaving) return;
    setSaving(true);

    try {
      const newEmail = (form.email || "").trim();
      const emailChanged =
        newEmail &&
        initialEmail &&
        newEmail.toLowerCase() !== initialEmail.toLowerCase();

      if (emailChanged) {
        await apiFetch("/client-profile/email-change-verification", {
          method: "POST",
          body: JSON.stringify({
            newEmail,
            lang: langCode,
          }),
        });

        // L'ancienne adresse reste la référence tant que le lien reçu n'a
        // pas été confirmé.
        await updateFirestoreDocs(initialEmail);
        setForm((current) => ({ ...current, email: initialEmail }));

        notify(toast, "profileSaved", {
          title: t("profile.toasts.updated_title", "Profil mis à jour"),
          description: t(
            "profile.toasts.email_changed",
            "Un e-mail de vérification a été envoyé à la nouvelle adresse. Elle ne remplacera l’ancienne qu’après validation du lien."
          ),
        });
      } else {
        await updateFirestoreDocs();
        notify(toast, "profileSaved", {
          title: t("profile.toasts.updated_title", "Profil mis à jour"),
          description: t(
            "profile.toasts.updated_desc",
            "Vos informations ont bien été enregistrées."
          ),
        });
      }
      draftTouchedRef.current = false;
      setProfileDraft(null);
    } catch (error) {
      console.error("[PROFILE] handleSubmit error", error);
      let msg =
        (error?.code === "client-profile-conflict" ? sharedClientMessage(i18n.language, "conflict") : null) ||
        error?.message ||
        t("profile.toasts.update_error_desc", "Veuillez réessayer.");

      // On essaie d'interpréter les erreurs Firebase Auth les plus courantes
      if (error?.code === "auth/email-already-in-use") {
        msg = t("errors.email_in_use", "Cette adresse e-mail est déjà utilisée.");
      } else if (error?.code === "auth/invalid-email") {
        msg = t("errors.invalid_email", "Adresse e-mail invalide.");
      } else if (error?.message === "email-already-in-use") {
        msg = t("errors.email_in_use", "Cette adresse e-mail est déjà utilisée.");
      } else if (error?.message === "recent-login-required") {
        msg = t(
          "auth.requires_recent_login",
          "Pour votre sécurité, reconnectez-vous puis recommencez la modification."
        );
      } else if (error?.message === "client-profile-not-resolved") {
        msg = t(
          "profile.toasts.client_link_missing",
          "Votre dossier client n’a pas pu être identifié. Contactez votre coach avant de réessayer."
        );
      }

      notify(toast, "saveError", {
        title: t("profile.toasts.update_error_title", "Échec de la mise à jour"),
        description: msg,
      });
    } finally {
      setSaving(false);
    }
  };

  /* ---------- UI ---------- */
  if (isLoading) {
    return <AppLoading label={t("common.loading", "Chargement...")} />;
  }

  const weightPlaceholder =
    weightUnit === "kg"
      ? `${t("clientCreation.weight")} (kg)`
      : `${t("clientCreation.weight")} (lbs)`;
  const heightPlaceholderCm = `${t("clientCreation.height")} (cm)`;
  const profileCompletion = [
    form.firstName,
    form.lastName,
    form.email,
    form.phone,
    form.dateNaissance,
    form.sexe,
    form.poids,
    form.niveauSportif,
    form.objectifs,
  ].filter((v) => String(v || "").trim()).length;
  const profileCompletionPct = Math.round((profileCompletion / 9) * 100);
  const displayedHeight =
    heightUnit === "cm"
      ? (heightCm ? `${heightCm} cm` : "—")
      : (heightFt || heightIn ? `${heightFt || 0} ft ${heightIn || 0} in` : "—");
  const levelLabel = form.niveauSportif ? t(({Débutant:'clientCreation.levels.beginner',Intermédiaire:'clientCreation.levels.intermediate',Confirmé:'clientCreation.levels.advanced'})[form.niveauSportif] || '', {defaultValue:form.niveauSportif}) : clubText('Niveau non renseigné');
  const displayedWeight = form.poids ? `${form.poids} ${weightUnit}` : "—";

  return (
    <Box data-tour-page="client-profile" p={{ base: 4, md: 6 }} bg={pageBg} minH="100vh" position="relative" overflow="hidden">
      <Box
        position="absolute"
        top="-140px"
        right="-100px"
        w="420px"
        h="420px"
        borderRadius="full"
        bg={topGlow}
        filter="blur(90px)"
        pointerEvents="none"
      />
      <Box
        position="absolute"
        bottom="-140px"
        left="-100px"
        w="380px"
        h="380px"
        borderRadius="full"
        bg={bottomGlow}
        filter="blur(90px)"
        pointerEvents="none"
      />
      <VStack maxW="1120px" mx="auto" spacing={6} align="stretch" position="relative" zIndex={1}>
        <Box
          className="byl-rise" data-tour="client-profile-summary"
          bg={surfaceBgStrong}
          borderRadius="30px"
          p={{ base: 4, md: 5 }}
          boxShadow={glassShadow}
          border="1px solid"
          borderColor={borderStrong}
          position="relative"
          overflow="hidden"
        >
          <Box
            position="absolute"
            top="-40px"
            right="-20px"
            w="220px"
            h="220px"
            borderRadius="full"
            bg={heroGlow}
            filter="blur(38px)"
          />
          <Box
            position="absolute"
            bottom="-60px"
            left="20%"
            w="240px"
            h="240px"
            borderRadius="full"
            bg={heroSecondaryGlow}
            filter="blur(48px)"
          />
          <Flex
            position="relative"
            zIndex={1}
            direction={{ base: "column", xl: "row" }}
            justify="space-between"
            align={{ base: "stretch", xl: "center" }}
            gap={3}
          >
            <HStack spacing={3} align="center" minW={0} flex="1">
              <PageBackButton />
              <Box minW={0}>
                <Heading as="h1" size={{ base: "md", md: "lg" }} lineHeight="1.05" letterSpacing="-0.03em" color={textColor}>
                  {t("profile.title", "Mon profil")}
                </Heading>
                <Text mt={2} color={mutedText}>{t("auto.ProfilePageClient.centralisez_vos_informations_vos_objectifs_et_vos_", "Centralisez vos informations, vos objectifs et vos préférences de suivi dans un espace plus clair.")}</Text>
              </Box>
            </HStack>

            <SimpleGrid columns={{ base: 1, sm: 3 }} spacing={3} minW={{ base: "100%", xl: "480px" }}>
              <StatMini
                label={t("auto.ProfilePageClient.profil_complete", "Profil complété")}
                value={`${profileCompletionPct}%`}
                helper={t("auto.ProfilePageClient.informations_remplies", "Informations remplies")}
                icon={MdOutlinePerson}
                accent={activeBlue}
                surfaceBg={surfaceBg}
                borderColor={borderColor}
                mutedText={mutedText}
                subtleText={subtleText}
                glassShadow={glassShadow}
              />
              <StatMini
                label={t("nutritionCoach.table.objective", "Objectif")}
                value={form.objectifs ? t(({ 'Perte de poids':'clientCreation.objectives.loss', 'Prise de masse':'clientCreation.objectives.gain', Force:'clientCreation.objectives.strength', Endurance:'clientCreation.objectives.endurance', 'Remise au sport':'clientCreation.objectives.restart', Postural:'clientCreation.objectives.posture' })[form.objectifs] || '', {defaultValue:form.objectifs}) : '—'}
                helper={levelLabel}
                icon={MdOutlineTrackChanges}
                accent={activeGreen}
                surfaceBg={surfaceBg}
                borderColor={borderColor}
                mutedText={mutedText}
                subtleText={subtleText}
                glassShadow={glassShadow}
              />
              <StatMini
                label={t("settings.sections.preferences", "Préférences")}
                value={langCode.toUpperCase()}
                helper={`${heightUnit}/${weightUnit}`}
                icon={MdOutlineLanguage}
                accent={activePurple}
                surfaceBg={surfaceBg}
                borderColor={borderColor}
                mutedText={mutedText}
                subtleText={subtleText}
                glassShadow={glassShadow}
              />
            </SimpleGrid>
          </Flex>
        </Box>

        <Tabs w="100%" index={profileParams.get('tab') === 'suivi' ? 1 : 0} onChange={index => setProfileParams(current => { const next = new URLSearchParams(current); if (index) next.set('tab', 'suivi'); else next.delete('tab'); return next; }, { replace: true })} variant="unstyled" isLazy>
          <TabList className="byl-client-tabs" display="grid" gridTemplateColumns="repeat(2, minmax(0, 1fr))"
            _before={{bg:cardBg,boxShadow:"sm"}} gap={1} p={1} bg={tabTrackBg} borderRadius="full" aria-label={clubText("Rubriques du profil")}>
            <Tab flex="1" borderRadius="full" minH="44px" fontSize="xs" fontWeight="600" color={mutedText} _selected={{bg:cardBg,color:textColor,boxShadow:"sm"}}>{clubText("Mes informations")}</Tab>
            <Tab flex="1" borderRadius="full" minH="44px" fontSize="xs" fontWeight="600" color={mutedText} _selected={{bg:cardBg,color:textColor,boxShadow:"sm"}}>{clubText("Mon suivi")}</Tab>
          </TabList>
          <TabPanels>
            <TabPanel px={0} pt={6}>
        <SimpleGrid data-tour="client-profile-form" columns={{ base: 1, xl: 12 }} spacing={6}>
          <Box gridColumn="1 / -1" bg={cardBg} borderWidth="1px" borderColor={borderColor} borderRadius="22px" p={4}>
            <Text fontWeight="600">{clubText("Vue rapide et préférences")}</Text>
            <Text fontSize="xs" color={mutedText} mt={1}>{clubText("Ce résumé reflète les champs ci-dessous. Modifiez-les puis enregistrez votre profil.")}</Text>
            <SimpleGrid columns={{base:1, md:3}} spacing={3} mt={3} fontSize="sm">
              <Box><Text fontWeight="600">{form.firstName} {form.lastName}</Text><Text color={mutedText}>{form.email}</Text></Box>
              <Box><Text>{displayedWeight} · {displayedHeight}</Text><Text color={mutedText}>{form.phone || clubText('Téléphone non renseigné')}</Text></Box>
              <Box><Text>{labelFromCode(langCode)} · {heightUnit} / {weightUnit}</Text><Text color={mutedText}>{levelLabel}</Text></Box>
            </SimpleGrid>
          </Box>

          <Box gridColumn="1 / -1">
            <Box
              as="form"
              onChangeCapture={() => { draftTouchedRef.current = true; }}
              onSubmit={handleSubmit}
              aria-busy={isSaving}
              bg={cardBg}
              borderRadius="22px"
              p={{ base: 4, md: 5 }}
              boxShadow={glassShadow}
              border="1px solid"
              borderColor={borderColor}
            >
              <VStack as="fieldset" disabled={isSaving} border={0} p={0} minW={0} align="stretch" spacing={6}>
                <SectionCard
                  title={t("auto.ProfilePageClient.informations_personnelles", "Informations personnelles")}
                  subtitle={t("auto.ProfilePageClient.votre_identite_et_vos_coordonnees_de_contact", "Votre identité et vos coordonnées de contact.")}
                  icon={MdOutlinePerson}
                  accent={activeBlue}
                  cardBg={cardBg}
                  borderColor={borderColor}
                  glassShadow={glassShadow}
                  subtleText={subtleText}
                >
                  <Stack spacing={4}>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <FormControl isRequired>
              <FormLabel>{t("profile.labels.firstName")}</FormLabel>
              <Input
                name="firstName"
                value={form.firstName}
                onChange={onField}
                placeholder={t("profile.placeholders.firstName")}
                autoComplete="given-name"
              />
            </FormControl>
            <FormControl isRequired>
              <FormLabel>{t("profile.labels.lastName")}</FormLabel>
              <Input
                name="lastName"
                value={form.lastName}
                onChange={onField}
                placeholder={t("profile.placeholders.lastName")}
                autoComplete="family-name"
              />
            </FormControl>
                    </SimpleGrid>

          <FormControl isRequired>
            <FormLabel>{t("profile.labels.email")}</FormLabel>
            <Input
              type="email"
              name="email"
              value={form.email}
              onChange={onField}
              placeholder={t("profile.placeholders.email")}
              autoComplete="email"
            />
          </FormControl>

          <FormControl>
            <FormLabel>{t("profile.labels.phone")}</FormLabel>
            <Input
              name="phone"
              value={form.phone}
              onChange={onField}
              placeholder={t("profile.placeholders.phone")}
              autoComplete="tel"
            />
          </FormControl>
                  </Stack>
                </SectionCard>

                <SectionCard
                  title={t("auto.ProfilePageClient.donnees_physiques", "Données physiques")}
                  subtitle={t("auto.ProfilePageClient.les_informations_utiles_pour_adapter_le_suivi_a_vo", "Les informations utiles pour adapter le suivi à votre profil.")}
                  icon={MdOutlineStraighten}
                  accent={activeGreen}
                  cardBg={cardBg}
                  borderColor={borderColor}
                  glassShadow={glassShadow}
                  subtleText={subtleText}
                >
                  <Stack spacing={4}>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <FormControl>
              <FormLabel>{t("clientCreation.birthDate")}</FormLabel>
              <Input
                type="date"
                name="dateNaissance"
                value={form.dateNaissance}
                onChange={onField}
              />
            </FormControl>
            <FormControl>
              <FormLabel>{t("clientCreation.gender")}</FormLabel>
              <Select name="sexe" value={form.sexe} onChange={onField}>
                <option value="">{t("common.select", "Sélectionner")}</option>
                <option value="Homme">
                  {t("clientCreation.genderMale")}
                </option>
                <option value="Femme">
                  {t("clientCreation.genderFemale")}
                </option>
              </Select>
            </FormControl>
                    </SimpleGrid>

          {/* Taille */}
          <FormControl>
            <FormLabel>{t("clientCreation.height")}</FormLabel>
            {heightUnit === "cm" ? (
              <HStack>
                <Input
                  placeholder={heightPlaceholderCm}
                  type="number"
                  inputMode="decimal"
                  step="1"
                  value={heightCm}
                  onChange={(e) => { sharedDirtyFields.current.add('heightCm'); setHeightCm(e.target.value); }}
                />
                <Select
                  w="28"
                  value={heightUnit}
                  onChange={(e) => onHeightUnitChange(e.target.value)}
                >
                  <option value="cm">{t("units.cm", "cm")}</option>
                  <option value="ft">{t("auto.ProfilePageClient.ft", "ft")}</option>
                </Select>
              </HStack>
            ) : (
              <HStack>
                <Input
                  placeholder={t("auto.ProfilePageClient.ft", "ft")}
                  type="number"
                  inputMode="numeric"
                  step="1"
                  value={heightFt}
                  onChange={(e) => { sharedDirtyFields.current.add('heightCm'); setHeightFt(e.target.value); }}
                />
                <Input
                  placeholder={t("auto.ProfilePageClient.in", "in")}
                  type="number"
                  inputMode="numeric"
                  step="1"
                  value={heightIn}
                  onChange={(e) => { sharedDirtyFields.current.add('heightCm'); setHeightIn(e.target.value); }}
                />
                <Select
                  w="28"
                  value={heightUnit}
                  onChange={(e) => onHeightUnitChange(e.target.value)}
                >
                  <option value="cm">{t("units.cm", "cm")}</option>
                  <option value="ft">{t("auto.ProfilePageClient.ft", "ft")}</option>
                </Select>
              </HStack>
            )}
          </FormControl>

          <FormControl>
            <FormLabel>{t("clientCreation.weight")}</FormLabel>
            <HStack>
              <Input
                name="poids"
                placeholder={weightPlaceholder}
                type="number"
                inputMode="decimal"
                step={weightUnit === "kg" ? "0.1" : "1"}
                value={form.poids}
                onChange={onField}
              />
              <Select
                w="28"
                value={weightUnit}
                onChange={(e) => onWeightUnitChange(e.target.value)}
              >
                <option value="kg">{t("units.kg", "kg")}</option>
                <option value="lbs">{t("units.lbs", "lbs")}</option>
              </Select>
            </HStack>
          </FormControl>
                  </Stack>
                </SectionCard>

                <SectionCard
                  title={t("auto.ProfilePageClient.objectifs_et_preferences", "Objectifs et préférences")}
                  subtitle={t("auto.ProfilePageClient.le_cadre_general_de_votre_progression_et_de_vos_ha", "Le cadre général de votre progression et de vos habitudes.")}
                  icon={MdOutlineFitnessCenter}
                  accent={activePurple}
                  cardBg={cardBg}
                  borderColor={borderColor}
                  glassShadow={glassShadow}
                  subtleText={subtleText}
                >
                  <Stack spacing={4}>
                    <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                      <FormControl>
                        <FormLabel>{t("clientCreation.level")}</FormLabel>
                        <Select
                          name="niveauSportif"
                          value={form.niveauSportif}
                          onChange={onField}
                          required
                        >
                          <option value="Débutant">
                            {t("clientCreation.levels.beginner")}
                          </option>
                          <option value="Intermédiaire">
                            {t("clientCreation.levels.intermediate")}
                          </option>
                          <option value="Confirmé">
                            {t("clientCreation.levels.advanced")}
                          </option>
                        </Select>
                      </FormControl>

                      <FormControl>
                        <FormLabel>{t("clientCreation.objective")}</FormLabel>
                        <Select
                          name="objectifs"
                          value={form.objectifs}
                          onChange={onField}
                          required
                        >
                          <option value="Prise de masse">
                            {t("clientCreation.objectives.gain")}
                          </option>
                          <option value="Perte de poids">
                            {t("clientCreation.objectives.loss")}
                          </option>
                          <option value="Force">
                            {t("clientCreation.objectives.strength")}
                          </option>
                          <option value="Endurance">
                            {t("clientCreation.objectives.endurance")}
                          </option>
                          <option value="Remise au sport">
                            {t("clientCreation.objectives.restart")}
                          </option>
                          <option value="Postural">
                            {t("clientCreation.objectives.posture")}
                          </option>
                        </Select>
                      </FormControl>
                    </SimpleGrid>

                    <FormControl maxW={{ base: "100%", md: "280px" }}>
                      <FormLabel>{t("clientCreation.language")}</FormLabel>
                      <Select value={langCode} onChange={onLanguageChange}>
                        {LANGS.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.label}
                          </option>
                        ))}
                      </Select>
                    </FormControl>

                    <FormControl>
                      <FormLabel>{t("clientCreation.notes")}</FormLabel>
                      <Textarea
                        name="notes"
                        value={form.notes}
                        onChange={onField}
                        placeholder={t("clientCreation.notes")}
                        minH="120px"
                        resize="vertical"
                      />
                    </FormControl>
                  </Stack>
                </SectionCard>

                <HStack justify="space-between" align={{ base: "stretch", md: "center" }} flexDirection={{ base: "column", md: "row" }} spacing={4}>
                  <VStack align={{ base: "stretch", md: "flex-start" }} spacing={1}>
                    <Text fontWeight="600" color={textColor}>{t("auto.ProfilePageClient.mise_a_jour_du_profil", "Mise à jour du profil")}</Text>
                    <Text fontSize="sm" color={mutedText}>{t("auto.ProfilePageClient.les_modifications_sont_enregistrees_sur_votre_comp", "Les modifications sont enregistrées sur votre compte et votre fiche client.")}</Text>
                  </VStack>
                  <Button type="submit" isLoading={isSaving} alignSelf={{ base: "stretch", md: "center" }}>
                    {t("profile.actions.save")}
                  </Button>
                </HStack>
              </VStack>
            </Box>
          </Box>
        </SimpleGrid>
            </TabPanel>
            <TabPanel px={0} pt={6}>
              <Stack spacing={6}>
                <Box><Heading size="md">{clubText("Mon suivi")}</Heading><Text mt={2} color={mutedText}>{clubText("Retrouvez vos clubs, vos professionnels et le solde de vos packs de séances.")}</Text></Box>
                <ClientFollowups settings compact onVisibilityChange={setHiddenFollowupIds} />
                <ClientMemberships additionalClubs={[...new Map((clubSubscriptions.groups||[]).filter(g=>g.contracts.some(c=>['club','club_group'].includes(c.service))).map(g=>[g.clubId,{id:g.clubId,name:g.clubName}])).values()]} renderClubContent={club=><ClientClubSubscriptions data={clubSubscriptions} accessOnly clubId={club.id} embedded/>} />
                <ClientCoachingPacks hiddenFollowupIds={hiddenFollowupIds} />
                <ClientClubSubscriptions data={clubSubscriptions} />
                <ClientSessionPacks hiddenFollowupIds={hiddenFollowupIds} />
              </Stack>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </VStack>
    </Box>
  );
}
