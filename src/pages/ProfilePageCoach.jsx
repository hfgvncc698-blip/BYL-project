import CoachSpacesLink from "../components/CoachSpacesLink";
import PlanInclusionBadge from "../components/PlanInclusionBadge";
import NavbarBrandProfileCard from "../components/NavbarBrandProfileCard";
import ClubLogo from "../components/dashboard/ClubLogo";
// src/pages/ProfilePageCoach.jsx
import React, { useState, useEffect, useRef } from "react";
import {
  Box,
  FormControl,
  FormLabel,
  Input,
  Button,
  Stack,
  useToast,
  Progress,
  HStack,
  Text,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  VStack,
  useColorModeValue,
  SimpleGrid,
  Badge,
  Divider,
  Circle,
  Icon,
} from "@chakra-ui/react";
import { useAuth } from "../AuthContext";
import { doc, getDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebaseConfig";
import { getStorage, ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { useTranslation } from "react-i18next";
import {
  MdOutlineAlternateEmail,
  MdOutlineImage,
  MdOutlineMailOutline,
  MdOutlinePerson,
  MdOutlineSecurity,
} from "react-icons/md";
import AppLoading from "../components/ui/AppLoading";
import { AppSurface, AppSectionHeader } from "../components/ui/AppPrimitives";
import PageBackButton from "../components/ui/PageBackButton";
import { notify } from "../utils/notify";
import { canUseCustomBranding } from "../utils/proPlanAccess";
import { apiFetch } from "../utils/api";

import {
  getAuth,
  reauthenticateWithCredential,
  EmailAuthProvider,
} from "firebase/auth";

const storage = getStorage();

function SectionCard({ title, included = true, subtitle, icon, accent, children, cardBg, borderColor, glassShadow }) {
  return (
    <AppSurface bg={cardBg} borderColor={borderColor} boxShadow={glassShadow} p={{ base: 4, md: 5 }} minW={0}>
      <AppSectionHeader
        title={title}
        subtitle={subtitle}
        icon={icon}
        iconAccent={accent}
        action={<PlanInclusionBadge included={included} />}
        mb={5}
      />
      {children}
    </AppSurface>
  );
}

export default function ProfilePageCoach() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const auth = getAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    logoUrl: "",
  });
  const [initialEmail, setInitialEmail] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [savingLogo, setSavingLogo] = useState(false);
  const [resettingLogo, setResettingLogo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isLoading, setLoading] = useState(true);
  const [isSaving, setSaving] = useState(false);

  useEffect(() => {
    if (!logoFile) {
      setLogoPreview("");
      return;
    }
    const url = URL.createObjectURL(logoFile);
    setLogoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [logoFile]);

  const [reauthOpen, setReauthOpen] = useState(false);
  const [reauthPwd, setReauthPwd] = useState("");
  const [pendingNewEmail, setPendingNewEmail] = useState("");

  const pageBg = useColorModeValue("#F5F7FB", "#070B14");
  const surfaceBg = useColorModeValue("#FFFFFF", "#111827");
  const surfaceBgStrong = useColorModeValue("#FFFFFF", "#111827");
  const cardBg = surfaceBg;
  const borderColor = useColorModeValue("rgba(15,23,42,0.08)", "rgba(255,255,255,0.08)");
  const borderStrong = useColorModeValue("rgba(15,23,42,0.12)", "rgba(255,255,255,0.12)");
  const mutedText = useColorModeValue("#526176", "#B8C4D4");
  const subtleText = mutedText;
  const textColor = useColorModeValue("#111827", "white");
  const glassShadow = useColorModeValue(
    "0 20px 50px rgba(15,23,42,0.08)",
    "0 20px 60px rgba(0,0,0,0.35)"
  );
  const activeBlue = "#3B82F6";
  const activeGreen = "#10B981";
  const activePurple = "#8B5CF6";
  const darkButtonBg = "action";
  const darkButtonColor = "white";
  const secondaryButtonBg = useColorModeValue("white", "rgba(255,255,255,0.06)");
  const secondaryButtonHover = useColorModeValue("gray.50", "rgba(255,255,255,0.12)");
  const isClubMember = user?.accountType === "club_member" && user?.clubRole !== "owner";
  const customBrandingIncluded = canUseCustomBranding(user?.proAccess || {
    packageKey: user?.packageKey,
    packageTier: user?.packageTier,
    branding: user?.branding,
  });
  const customBrandingAllowed = !isClubMember && customBrandingIncluded;

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const snapshot = await getDoc(doc(db, "users", user.uid));
        if (snapshot.exists()) {
          const data = snapshot.data();
          const accountEmail = (auth.currentUser?.email || data.email || user.email || "").trim();
          setForm((prev) => ({
            ...prev,
            firstName: data.firstName ?? "",
            lastName: data.lastName ?? "",
            email: accountEmail,
            phone: data.telephone ?? data.phone ?? "",
            logoUrl: data.logoUrl ?? "",
          }));
          setInitialEmail(accountEmail);
          if (
            accountEmail &&
            accountEmail.toLowerCase() !== String(data.email || "").trim().toLowerCase()
          ) {
            updateDoc(doc(db, "users", user.uid), {
              email: accountEmail,
              pendingEmailChange: null,
              updatedAt: serverTimestamp(),
            }).catch(() => null);
          }
        } else {
          setForm((prev) => ({ ...prev, email: user.email ?? "" }));
          setInitialEmail(user.email ?? "");
        }
      } catch (error) {
        toast({
          title: t("profile.toasts.load_error_title"),
          description: error.message,
          status: "error",
          isClosable: true,
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [user, toast, t]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleLogoSelect = (e) => {
    if (!customBrandingAllowed) {
      notify(toast, "saveError", {
        title: "Logo non inclus",
        description: isClubMember
          ? "Le logo est géré par le responsable du club."
          : "Votre palier actuel ne débloque pas encore le logo personnalisé.",
      });
      e.target.value = "";
      return;
    }
    if (e.target.files?.[0]) setLogoFile(e.target.files[0]);
  };

  const handleResetLogo = async () => {
    if (!user?.uid || !customBrandingAllowed || resettingLogo || savingLogo || isLoading || isSaving) return;
    setResettingLogo(true);
    try {
      await updateDoc(doc(db, "users", user.uid), {
        logoUrl: "",
        updatedAt: serverTimestamp(),
      });
      setForm((previous) => ({ ...previous, logoUrl: "" }));
      setLogoFile(null);
      setUploadProgress(0);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast({ status: "success", title: t("profile.actions.defaultLogoRestored", "Logo par défaut rétabli") });
    } catch (error) {
      toast({ status: "error", title: t("profile.toasts.update_error_title"), description: error?.message || t("profile.toasts.update_error_desc") });
    } finally {
      setResettingLogo(false);
    }
  };

  const uploadLogoIfAny = () =>
    new Promise((resolve, reject) => {
      if (!logoFile) return resolve(form.logoUrl);
      if (!customBrandingAllowed) return resolve(form.logoUrl);
      const path = `logos/${user.uid}/${Date.now()}-${logoFile.name}`;
      const storageRef = ref(storage, path);
      const uploadTask = uploadBytesResumable(storageRef, logoFile);
      uploadTask.on(
        "state_changed",
        (snapshot) => {
          const prog = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
          setUploadProgress(Math.round(prog));
        },
        (err) => reject(err),
        () => {
          getDownloadURL(uploadTask.snapshot.ref).then(resolve).catch(reject);
        }
      );
    });

  const handleSaveLogo = async () => {
    if (!user?.uid || !logoFile || !customBrandingAllowed || savingLogo || resettingLogo || isLoading || isSaving) return;
    setSavingLogo(true);
    setUploadProgress(0);
    try {
      const logoUrl = await uploadLogoIfAny();
      await updateDoc(doc(db, "users", user.uid), { logoUrl, updatedAt: serverTimestamp() });
      setForm((previous) => ({ ...previous, logoUrl }));
      setLogoFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      toast({ status: "success", title: t("profile.actions.logoSaved", "Logo enregistré") });
    } catch (error) {
      toast({ status: "error", title: t("profile.toasts.update_error_title"), description: error?.message || t("profile.toasts.update_error_desc") });
    } finally {
      setSavingLogo(false);
      setUploadProgress(0);
    }
  };

  const updateFirestore = async (payloadOverrides = {}) => {
    const payload = {
      firstName: form.firstName?.trim(),
      lastName: form.lastName?.trim(),
      email: (payloadOverrides.email ?? form.email ?? "").trim(),
      phone: (form.phone ?? "").trim(),
      telephone: (form.phone ?? "").trim(),
      logoUrl: payloadOverrides.logoUrl ?? form.logoUrl ?? "",
      updatedAt: serverTimestamp(),
    };
    if (user.isCoachSpace) delete payload.email;
    await updateDoc(doc(db, "users", user.uid), payload);
    setForm((prev) => ({ ...prev, logoUrl: payload.logoUrl }));
    setLogoFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const requestEmailChange = (newEmail) =>
    apiFetch("/client-profile/email-change-verification", {
      method: "POST",
      body: JSON.stringify({
        newEmail,
        lang: String(i18n.resolvedLanguage || i18n.language || "fr").split("-")[0],
      }),
    });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || !auth.currentUser || resettingLogo || savingLogo || isSaving) return;
    setSaving(true);
    try {
      const url = await uploadLogoIfAny();

      const newEmail = (form.email || "").trim();
      const emailChanged =
        newEmail && initialEmail && newEmail.toLowerCase() !== initialEmail.toLowerCase();

      if (emailChanged) {
        const hasPasswordProvider = auth.currentUser.providerData.some((p) => p.providerId === "password");
        if (!hasPasswordProvider) {
          notify(toast, "profileSaved", {
            status: "info",
            title: t("profile.toasts.updated_title"),
            description: t(
              "auth.change_email_with_provider",
              "Votre compte est lié à un fournisseur externe. Changez votre e-mail depuis ce fournisseur ou contactez le support."
            ),
          });
          await updateFirestore({ email: initialEmail, logoUrl: url || "" });
          setForm((current) => ({ ...current, email: initialEmail }));
          setUploadProgress(0);
          setSaving(false);
          return;
        }

        try {
          await requestEmailChange(newEmail);
          await updateFirestore({ email: initialEmail, logoUrl: url || "" });
          setForm((current) => ({ ...current, email: initialEmail }));
          notify(toast, "profileSaved", {
            title: t("profile.toasts.updated_title"),
            description: t(
              "profile.toasts.email_changed",
              "Un e-mail de vérification a été envoyé. L’adresse changera après confirmation du lien."
            ),
          });
        } catch (err) {
          if (
            err?.code === "auth/requires-recent-login" ||
            err?.message === "recent-login-required"
          ) {
            setPendingNewEmail(newEmail);
            setReauthPwd("");
            setReauthOpen(true);
            setUploadProgress(0);
            setSaving(false);
            return;
          }
          let msg = t("profile.toasts.update_error_desc");
          if (
            err?.code === "auth/email-already-in-use" ||
            err?.message === "email-already-in-use"
          ) {
            msg = t("errors.email_in_use", "Cette adresse e-mail est déjà utilisée.");
          } else if (err?.code === "auth/invalid-email") {
            msg = t("errors.invalid_email", "Adresse e-mail invalide.");
          }
          throw new Error(msg);
        }
      } else {
        await updateFirestore({ logoUrl: url || "" });
        notify(toast, "profileSaved", {
          title: t("profile.toasts.updated_title"),
          description: t("profile.toasts.updated_desc"),
        });
      }
    } catch (error) {
      notify(toast, "saveError", {
        title: t("profile.toasts.update_error_title"),
        description: error?.message || t("profile.toasts.update_error_desc"),
      });
    } finally {
        setSaving(false);
        setUploadProgress(0);
    }
  };

  const handleConfirmReauth = async () => {
    if (isSaving) return;
    const authUser = auth.currentUser;
    if (!authUser || !pendingNewEmail) {
      setReauthOpen(false);
      return;
    }
    setSaving(true);
    try {
      const cred = EmailAuthProvider.credential(initialEmail, reauthPwd);
      await reauthenticateWithCredential(authUser, cred);
      await requestEmailChange(pendingNewEmail);
      await updateFirestore({ email: initialEmail });
      setForm((current) => ({ ...current, email: initialEmail }));
      notify(toast, "profileSaved", {
        title: t("profile.toasts.updated_title"),
        description: t(
          "profile.toasts.email_changed",
          "Un e-mail de vérification a été envoyé. L’adresse changera après confirmation du lien."
        ),
      });
      setReauthOpen(false);
      setPendingNewEmail("");
      setReauthPwd("");
    } catch (err) {
      let msg = t("profile.toasts.update_error_desc");
      if (err?.code === "auth/wrong-password") {
        msg = t("errors.wrong_password", "Mot de passe incorrect.");
      } else if (err?.code === "auth/too-many-requests") {
        msg = t("errors.too_many_requests", "Trop de tentatives, réessayez plus tard.");
      } else if (
        err?.code === "auth/email-already-in-use" ||
        err?.message === "email-already-in-use"
      ) {
        msg = t("errors.email_in_use", "Cette adresse e-mail est déjà utilisée.");
      } else if (err?.code === "auth/invalid-email") {
        msg = t("errors.invalid_email", "Adresse e-mail invalide.");
      }
      notify(toast, "saveError", {
        title: t("profile.toasts.update_error_title"),
        description: msg,
      });
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return <AppLoading label={t("common.loading", "Chargement...")} minH="55vh" />;
  }

  const currentFileLabel = (() => {
    if (logoFile?.name) return logoFile.name;
    if (!form.logoUrl) return t("profile.actions.defaultLogo", "Logo par défaut");
    try {
      const base = form.logoUrl.split("?")[0];
      return decodeURIComponent(base.split("/").pop() || "");
    } catch {
      return t("profile.file.none");
    }
  })();

  const coachFullName = `${form.firstName || ""} ${form.lastName || ""}`.trim() || t("profile.title");
  const emailChanged = !!(
    form.email?.trim() &&
    initialEmail &&
    form.email.trim().toLowerCase() !== initialEmail.toLowerCase()
  );

  return (
    <Box
      data-tour-page="coach-profile"
      minH="100vh"
      bg={pageBg}
      px={{ base: 4, md: 6 }}
      py={{ base: 5, md: 7 }}
      position="relative"
      overflow="hidden"
    >
      <Box maxW="1180px" mx="auto" minW={0}>
        <AppSurface data-tour="coach-profile-summary" p={{ base: 4, md: 5 }} mb={5}>
          <HStack spacing={3} align="center" minW={0}>
            <PageBackButton fallbackTo="/coach-dashboard" label={t("common.back", "Retour")} />
            <AppSectionHeader headingAs="h1" title={t("profile.title")} subtitle={coachFullName} minW={0} flex="1" />
          </HStack>
          <CoachSpacesLink mt={3} />
        </AppSurface>

        <SimpleGrid data-tour="coach-profile-form" columns={{ base: 1, xl: 2 }} spacing={5} alignItems="start">
          <VStack spacing={5} align="stretch" minW={0}>
          <SectionCard
            title={t("profile.coach.sections.identity", "Informations du coach")}
            subtitle={t("profile.coach.sections.identitySub", "Nom, prénom, e-mail et téléphone utilisés dans votre espace pro.")}
            icon={MdOutlinePerson}
            accent={activeBlue}
            cardBg={cardBg}
            borderColor={borderColor}
            glassShadow={glassShadow}
            subtleText={subtleText}
          >
            <HStack spacing={2} flexWrap="wrap" mb={4}>
              <Badge borderRadius="full" px={3} py={1} colorScheme={form.firstName?.trim() && form.lastName?.trim() ? "green" : "gray"} whiteSpace="normal">
                {t("profile.coach.stats.identity", "Identité")} : {form.firstName?.trim() && form.lastName?.trim() ? t("profile.coach.stats.complete", "Complète") : t("profile.coach.stats.pending", "À finir")}
              </Badge>
              <Badge borderRadius="full" px={3} py={1} colorScheme={form.phone?.trim() ? "green" : "gray"} whiteSpace="normal">
                {t("profile.coach.stats.contact", "Contact")} : {form.phone?.trim() ? t("profile.coach.stats.ready", "Prêt") : t("profile.coach.stats.add", "À ajouter")}
              </Badge>
            </HStack>
            <Box as="form" onSubmit={handleSubmit}
              aria-busy={isSaving}>
              <Stack as="fieldset" disabled={isSaving} border={0} p={0} minW={0} spacing={4}>
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl isRequired>
                    <FormLabel color={mutedText}>{t("profile.labels.firstName")}</FormLabel>
                    <Input
                      name="firstName"
                      value={form.firstName}
                      onChange={handleChange}
                      placeholder={t("profile.placeholders.firstName")}
                      bg={surfaceBgStrong}
                      borderColor={borderStrong}
                      h="48px"
                    />
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel color={mutedText}>{t("profile.labels.lastName")}</FormLabel>
                    <Input
                      name="lastName"
                      value={form.lastName}
                      onChange={handleChange}
                      placeholder={t("profile.placeholders.lastName")}
                      bg={surfaceBgStrong}
                      borderColor={borderStrong}
                      h="48px"
                    />
                  </FormControl>
                </SimpleGrid>

                <FormControl isRequired={!user.isCoachSpace} hidden={user.isCoachSpace}>
                  <FormLabel color={mutedText}>{t("profile.labels.email")}</FormLabel>
                  <Input
                    type="email"
                    isDisabled={user.isCoachSpace}
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder={t("profile.placeholders.email")}
                    bg={surfaceBgStrong}
                    borderColor={borderStrong}
                    h="48px"
                  />
                </FormControl>

                <FormControl>
                  <FormLabel color={mutedText}>{t("profile.labels.phone")}</FormLabel>
                  <Input
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder={t("profile.placeholders.phone")}
                    bg={surfaceBgStrong}
                    borderColor={borderStrong}
                    h="48px"
                  />
                </FormControl>

                <HStack pt={2} spacing={3} flexWrap="wrap" justify="space-between">

                  <Badge
                    px={3}
                    py={1.5}
                    borderRadius="full"
                    bg={emailChanged ? "rgba(245,158,11,0.12)" : "rgba(16,185,129,0.12)"}
                    color={emailChanged ? "#D97706" : activeGreen}
                    fontWeight="600" whiteSpace="normal"
                  >
                    {emailChanged
                      ? t("profile.coach.badges.emailPending", "E-mail modifié, validation requise")
                      : t("profile.coach.badges.savedState", "Coordonnées prêtes")}
                  </Badge>
                  <Button
                    minH="44px" h="auto" py={2} whiteSpace="normal"
                    type="submit"
                    isLoading={isSaving}
                    bg={darkButtonBg}
                    color={darkButtonColor}
                    _hover={{ opacity: 0.92 }}
                    borderRadius="full"
                    px={6}
                  >
                    {t("profile.actions.save")}
                  </Button>
                </HStack>
              </Stack>
            </Box>
          </SectionCard>

            {!user.isCoachSpace && <SectionCard
              title={t("profile.coach.sections.security", "Sécurité de connexion")}
              subtitle={t("profile.coach.sections.securitySub", "La modification d’e-mail peut demander une reconfirmation de votre identité.")}
              icon={MdOutlineSecurity}
              accent={activePurple}
              cardBg={cardBg}
              borderColor={borderColor}
              glassShadow={glassShadow}
              subtleText={subtleText}
            >
              <VStack align="stretch" spacing={4}>
                <Badge alignSelf="flex-start" borderRadius="full" px={3} py={1} colorScheme={emailChanged ? "orange" : "green"} whiteSpace="normal">
                  {t("profile.coach.stats.login", "Connexion")} : {emailChanged ? t("profile.coach.stats.modified", "Modifié") : t("profile.coach.stats.synced", "Synchronisé")}
                </Badge>
                <SimpleGrid columns={{ base: 1, md: emailChanged ? 2 : 1 }} spacing={3}>
                  <Box
                    bg={surfaceBgStrong}
                    borderRadius="18px"
                    border="1px solid"
                    borderColor={borderStrong}
                    p={4}
                  >
                    <HStack spacing={3} align="flex-start">
                      <Circle flexShrink={0} size="38px" bg="rgba(59,130,246,0.12)" color={activeBlue}>
                        <Icon as={MdOutlineMailOutline} boxSize="18px" />
                      </Circle>
                      <Box minW={0}>
                        <Text fontWeight="600" color={textColor}>
                          {t("profile.coach.security.emailTitle", "E-mail de connexion")}
                        </Text>
                        <Text mt={1} fontSize="sm" color={mutedText} wordBreak="break-word">
                          {initialEmail || form.email || "—"}
                        </Text>
                      </Box>
                    </HStack>
                  </Box>

                  {emailChanged && (
                  <Box
                    bg={surfaceBgStrong}
                    borderRadius="18px"
                    border="1px solid"
                    borderColor={borderStrong}
                    p={4}
                  >
                    <HStack spacing={3} align="flex-start">
                      <Circle flexShrink={0} size="38px" bg="rgba(139,92,246,0.12)" color={activePurple}>
                        <Icon as={MdOutlineAlternateEmail} boxSize="18px" />
                      </Circle>
                      <Box minW={0}>
                        <Text fontWeight="600" color={textColor}>
                          {t("profile.coach.security.nextEmailTitle", "Nouvelle adresse")}
                        </Text>
                        <Text mt={1} fontSize="sm" color={mutedText} wordBreak="break-word">
                          {form.email || "—"}
                        </Text>
                      </Box>
                    </HStack>
                  </Box>
                  )}
                </SimpleGrid>

                <Divider borderColor={borderColor} />

                <Text fontSize="sm" color={subtleText}>
                  {t(
                    "profile.coach.security.helper",
                    "Si votre session est jugée trop ancienne, une confirmation par mot de passe vous sera demandée au moment de l’enregistrement."
                  )}
                </Text>
              </VStack>
            </SectionCard>}
          </VStack>

          <VStack spacing={5} align="stretch" minW={0}>
              <SectionCard
                title={t("profile.coach.sections.branding", "Logo et identité visuelle")}
                included={customBrandingIncluded}
                subtitle={t("profile.coach.sections.brandingSub", "Ajoutez votre logo pour rendre votre espace encore plus professionnel.")}
                icon={MdOutlineImage} accent={activeGreen} cardBg={cardBg} borderColor={borderColor} glassShadow={glassShadow} subtleText={subtleText}
              >
                <Stack spacing={2}>
                  <Input
                    ref={fileInputRef}
                    type="file"
                    aria-label={t("profile.alt.logo")}
                    accept="image/*"
                    display="none"
                    onChange={handleLogoSelect}
                  />

                  <Stack direction={{ base: "column", md: "row" }} spacing={4} align={{ base: "stretch", md: "center" }}>
                    <ClubLogo src={logoPreview || form.logoUrl} alt={t("profile.alt.logo")} adaptiveSize={{ base: 64, md: 72 }} borderRadius="18px" bg={surfaceBgStrong} borderColor={borderStrong} />

                    <VStack align="stretch" spacing={2} flex="1" minW={0} textAlign="start">
                        <Badge alignSelf="flex-start" px={3} py={1.5} borderRadius="full" bg="rgba(59,130,246,0.10)" color={activeBlue} fontWeight="600">
                          {logoFile
                            ? t("profile.coach.badges.newLogo", "Nouveau logo sélectionné")
                            : form.logoUrl
                              ? t("profile.coach.badges.currentLogo", "Logo actuel")
                              : t("profile.actions.defaultLogo", "Logo par défaut")}
                        </Badge>
                      <HStack spacing={2} flexWrap="wrap" justify="flex-start">
                        <Button
                    minH="44px" h="auto" py={2} whiteSpace="normal"
                          type="button"
                          isDisabled={!customBrandingAllowed || resettingLogo || savingLogo || isLoading || isSaving}
                          onClick={() => fileInputRef.current?.click()}
                          borderRadius="full"
                          bg={secondaryButtonBg}
                          color={textColor}
                          fontWeight="600"
                          border="1px solid"
                          borderColor={borderStrong}
                          _hover={{ bg: secondaryButtonHover }}
                        >
                          {t("profile.actions.chooseFile", "Choisir un fichier")}
                        </Button>
                        {(form.logoUrl || logoFile) && (
                          <Button minH="44px" h="auto" py={2} whiteSpace="normal" type="button" variant="outline" borderRadius="full" onClick={handleResetLogo} isLoading={resettingLogo} isDisabled={!customBrandingAllowed || savingLogo || isLoading || isSaving}>
                            {t("profile.actions.resetLogo", "Remettre le logo par défaut")}
                          </Button>
                        )}

                        {(logoFile || !customBrandingAllowed) && (
                          <Button minH="44px" h="auto" py={2} whiteSpace="normal" type="button" borderRadius="full" bg={darkButtonBg} color={darkButtonColor} onClick={handleSaveLogo} isLoading={savingLogo} isDisabled={!customBrandingAllowed || !logoFile || resettingLogo || isLoading || isSaving}>
                            {t("profile.actions.saveLogo", "Enregistrer le logo")}
                          </Button>
                        )}
                      </HStack>

                      <Tooltip label={currentFileLabel} hasArrow>
                        <Text fontSize="xs" color={mutedText} overflowWrap="anywhere">
                          {currentFileLabel}
                        </Text>
                      </Tooltip>

                      {logoFile && (savingLogo || isSaving) ? (
                        <Progress value={uploadProgress} size="sm" borderRadius="full" colorScheme="blue" />
                      ) : null}
                    </VStack>
                  </Stack>
                  {!customBrandingAllowed && (
                    <Text fontSize="sm" color={mutedText}>
                      {isClubMember
                        ? "L’identité visuelle est gérée par le responsable du club."
                        : "La personnalisation du logo est incluse à partir du palier Croissance."}
                    </Text>
                  )}
                </Stack>
              </SectionCard>


            <NavbarBrandProfileCard />


          </VStack>
        </SimpleGrid>
      </Box>

      <Modal isOpen={reauthOpen} onClose={() => { if (!isSaving) setReauthOpen(false); }}
        closeOnOverlayClick={!isSaving}
        closeOnEsc={!isSaving} isCentered>
        <ModalOverlay bg="blackAlpha.400" backdropFilter="blur(8px)" />
        <ModalContent
          borderRadius="28px"
          bg={surfaceBgStrong}
          border="1px solid"
          borderColor={borderColor}
          boxShadow={glassShadow}
        >
          <ModalHeader>{t("profile.reauth.title", "Confirmer votre identité")}</ModalHeader>
          <ModalCloseButton isDisabled={isSaving} />
          <ModalBody pb={2}>
            <Stack spacing={4}>
              <Text fontSize="sm" color={mutedText}>
                {t(
                  "profile.reauth.body",
                  "Pour modifier votre adresse e-mail, entrez votre mot de passe actuel."
                )}
              </Text>
              <FormControl>
                <FormLabel color={mutedText}>{t("auth.password", "Mot de passe")}</FormLabel>
                <Input
                  type="password"
                  isDisabled={isSaving}
                  autoComplete="current-password"
                  value={reauthPwd}
                  onChange={(e) => setReauthPwd(e.target.value)}
                  placeholder="••••••••"
                  bg={surfaceBg}
                  borderColor={borderStrong}
                  h="48px"
                />
              </FormControl>
            </Stack>
          </ModalBody>
          <ModalFooter gap={3} flexWrap="wrap">
            <Button
                    minH="44px" h="auto" py={2} whiteSpace="normal"
              variant="outline"
              isDisabled={isSaving}
              onClick={() => setReauthOpen(false)}
              borderRadius="full"
              borderColor={borderStrong}
            >
              {t("common.cancel", "Annuler")}
            </Button>
            <Button
                    minH="44px" h="auto" py={2} whiteSpace="normal"
              onClick={handleConfirmReauth}
              isLoading={isSaving}
              bg={darkButtonBg}
              color={darkButtonColor}
              borderRadius="full"
              _hover={{ opacity: 0.92 }}
            >
              {t("common.confirm", "Confirmer")}
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
}
