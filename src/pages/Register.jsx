// src/pages/Register.jsx
import { useState, useMemo, useEffect } from "react";
import { useAuth } from "../AuthContext";
import { useNavigate, useLocation, Link as RouterLink } from "react-router-dom";
import {
  Box,
  Heading,
  Input,
  Button,
  Text,
  VStack,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  IconButton,
  Alert,
  AlertIcon,
  Select,
  FormControl,
  FormLabel,
  Checkbox,
  Link,
  Divider,
} from "@chakra-ui/react";
import { LockIcon, ViewIcon, ViewOffIcon } from "@chakra-ui/icons";
import { FcGoogle } from "react-icons/fc";
import { useTranslation, Trans } from "react-i18next";

import i18n from "../i18n"; // ✅ pour récupérer la langue active
import { getRegistrationErrorMessage } from "../utils/registrationErrors";

import { useAppTheme } from "../styles/appTheme";

function calcAge(birthDateStr) {
  if (!birthDateStr) return 0;
  const today = new Date();
  const bd = new Date(birthDateStr);
  let age = today.getFullYear() - bd.getFullYear();
  const m = today.getMonth() - bd.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < bd.getDate())) age--;
  return age;
}

const Register = () => {
  const { t } = useTranslation("common");
  const { registerWithEmail, loginWithGoogle, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const params = new URLSearchParams(location.search);
  const redirect = params.get("redirect") || params.get("next");
  const forcedRole = params.get("role");
  const requestedPackage = params.get("package") || "";
  const requestedPackageTier = params.get("packageTier") || "";
  const requestedTrialDays = Number(params.get("trialDays") || 0);
  const isClientRedirect = /^\/(nutrition|user-dashboard|mes-programmes|statistiques|settings|profile)(\/|\?|$)/.test(
    redirect || ""
  );
  const trialDays =
    Number.isFinite(requestedTrialDays) && requestedTrialDays > 0
      ? Math.min(Math.round(requestedTrialDays), 30)
      : null;

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [clubName, setClubName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [email, setEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // UI role: "pro", "club" ou "eleve". Firestore garde "coach" pour les accès pro existants.
  const [role, setRole] = useState(
    requestedPackage === "club" ? "club" : forcedRole === "particulier" || forcedRole === "eleve" || isClientRedirect ? "eleve" : "pro"
  );

  useEffect(() => {
    if (forcedRole === "coach" || forcedRole === "pro") {
      setRole(requestedPackage === "club" ? "club" : "pro");
    }
    if (forcedRole === "club") setRole("club");
    if (forcedRole === "particulier" || forcedRole === "eleve") setRole("eleve");
  }, [forcedRole, requestedPackage]);

  const [isAdultChecked, setIsAdultChecked] = useState(false);
  const [acceptTermsChecked, setAcceptTermsChecked] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const theme = useAppTheme();
  const bgColor = theme.surfaceBgStrong;
  const textColor = theme.textColor;
  const inputBg = theme.surfaceSoft;
  const inputPlaceholderColor = theme.mutedText;
  const borderColor = theme.borderColor;

  const age = useMemo(() => calcAge(birthDate), [birthDate]);
  const isAdult = age >= 18;

  const clearError = () => errorMessage && setErrorMessage("");

  // Mapping UI -> Firestore: pro et club restent "coach" pour conserver les accès existants.
  const firestoreRole = useMemo(() => {
    return role === "pro" || role === "club" ? "coach" : "particulier";
  }, [role]);

  const accountType = role === "club" ? "club_owner" : role === "pro" ? "pro" : "";

  // ✅ Langue active (détectée par i18next)
  const activeLang = useMemo(() => {
    const raw = i18n.resolvedLanguage || i18n.language || "fr";
    return String(raw).split("-")[0]; // ex: "fr-FR" => "fr"
  }, []);

  const canSubmitIdentity =
    firstName &&
    lastName &&
    (role !== "club" || clubName) &&
    birthDate &&
    isAdult &&
    isAdultChecked &&
    acceptTermsChecked;

  const registrationDetails = () => ({
    firstName, lastName, role: firestoreRole, birthDate,
    consent: {
      ageVerified: true, cguAccepted: true, cgvAccepted: true,
      acceptedAt: new Date().toISOString(), cguVersion: "v1.0", cgvVersion: "v1.0",
      preferredLanguage: activeLang, trialDays,
      onboardingPackage: requestedPackage, onboardingPackageTier: requestedPackageTier,
      accountType, clubRole: role === "club" ? "owner" : "",
      clubName: role === "club" ? clubName : "",
    },
  });

  const validateIdentity = () => {
    if (!firstName.trim() || !lastName.trim() || !birthDate)
      return t("auth.register.errors.missingFields");
    if (!Number.isFinite(new Date(birthDate).getTime()) || new Date(birthDate) > new Date())
      return t("auth.register.errors.invalidBirthDate");
    if (!isAdult) return t("auth.register.errors.mustBeAdult");
    if (role === "club" && !clubName.trim())
      return t("auth.register.errors.clubNameRequired");
    if (!isAdultChecked || !acceptTermsChecked)
      return t("auth.register.errors.mustConfirmAndAccept");
    return "";
  };

  const handleRegister = async (e) => {
    if (e) e.preventDefault();
    if (authLoading) return;

    setErrorMessage("");
    const identityError = validateIdentity();
    if (identityError) return setErrorMessage(identityError);
    if (!email.trim() || !confirmEmail.trim() || !password || !confirmPassword)
      return setErrorMessage(t("auth.register.errors.missingFields"));
    if (email.trim().toLowerCase() !== confirmEmail.trim().toLowerCase()) return setErrorMessage(t("auth.register.errors.emailsMismatch"));
    if (password !== confirmPassword) return setErrorMessage(t("auth.register.errors.passwordsMismatch"));

    try {
      await registerWithEmail(
        email,
        password,
        firstName,
        lastName,
        firestoreRole,
        birthDate,
        registrationDetails().consent
      );

      const verificationParams = new URLSearchParams({ pending: "1", lang: activeLang });
      if (redirect) verificationParams.set("next", redirect);
      navigate(`/verify-email?${verificationParams.toString()}`, { replace: true });
    } catch (err) {
      console.error(err);
      setErrorMessage(getRegistrationErrorMessage(err, t));
    }
  };

  const handleGoogleRegister = async () => {
    if (authLoading) return;
    setErrorMessage("");
    const identityError = validateIdentity();
    if (identityError) return setErrorMessage(identityError);
    try {
      await loginWithGoogle((accountRole, _hasAccess, profile) => {
        if (profile?.emailVerificationRequired && !profile.emailVerified) {
          const verificationParams = new URLSearchParams({ pending: "1", lang: activeLang });
          if (redirect) verificationParams.set("next", redirect);
          navigate(`/verify-email?${verificationParams.toString()}`, { replace: true });
          return;
        }
        const safeRedirect = redirect?.startsWith("/") && !redirect.startsWith("//") ? redirect : null;
        const destination = profile?.accountType === "club_owner" || profile?.clubRole === "owner"
          ? "/club-dashboard" : accountRole === "coach" ? "/coach-dashboard" : "/user-dashboard";
        navigate(safeRedirect || destination, { replace: true });
      }, registrationDetails());
    } catch (err) {
      console.error(err);
      setErrorMessage(getRegistrationErrorMessage(err, t));
    }
  };

  const handleGoToLogin = () => {
    if (redirect) navigate(`/login?next=${encodeURIComponent(redirect)}`);
    else navigate("/login");
  };

  return (
    <Box
      {...theme.cardProps}
      w="calc(100% - 2rem)"
      maxW="480px"
      mx="auto"
      my={{ base: 6, md: 10 }}
      p={{ base: 5, md: 8 }}
      bg={bgColor}
      color={textColor}
      borderRadius="22px"
      borderWidth="1px"
      borderColor={borderColor}
    >
      <Heading as="h1" size="lg" textAlign="center" mb={6}>
        {t("auth.register.title")}
      </Heading>

      {errorMessage && (
        <Alert status="error" mb={4} borderRadius="md">
          <AlertIcon />
          {errorMessage}
        </Alert>
      )}

      <form onSubmit={handleRegister} aria-busy={authLoading}>
        <VStack spacing={4} align="stretch">
          <FormControl id="register-firstName">
            <FormLabel>{t("auth.register.firstName")}</FormLabel>
          <Input
            autoComplete="given-name"
              {...theme.inputProps}
              minH="48px"
            placeholder={t("auth.register.firstName")}
            type="text"
            value={firstName}
            onChange={(e) => {
              setFirstName(e.target.value);
              clearError();
            }}
            bg={inputBg}
            color={textColor}
            _placeholder={{ color: inputPlaceholderColor }}
          />
          </FormControl>
          <FormControl id="register-lastName">
            <FormLabel>{t("auth.register.lastName")}</FormLabel>
          <Input
            autoComplete="family-name"
              {...theme.inputProps}
              minH="48px"
            placeholder={t("auth.register.lastName")}
            type="text"
            value={lastName}
            onChange={(e) => {
              setLastName(e.target.value);
              clearError();
            }}
            bg={inputBg}
            color={textColor}
            _placeholder={{ color: inputPlaceholderColor }}
          />
          </FormControl>
          {role === "club" && (
            <FormControl id="register-club">
              <FormLabel>{t("auto.Register.nom_du_club_ou_de_la_structure", "Nom du club ou de la structure")}</FormLabel>
            <Input
              {...theme.inputProps}
              minH="48px"
              aria-label={t("auto.Register.nom_du_club_ou_de_la_structure", "Nom du club ou de la structure")}
              autoComplete="organization"
              placeholder={t("auto.Register.nom_du_club_ou_de_la_structure", "Nom du club ou de la structure")}
              type="text"
              value={clubName}
              onChange={(e) => {
                setClubName(e.target.value);
                clearError();
              }}
              bg={inputBg}
              color={textColor}
              _placeholder={{ color: inputPlaceholderColor }}
            />
            </FormControl>
          )}
          <FormControl id="register-birth-date">
            <FormLabel>{t("auth.register.birthDate")}</FormLabel>
            <Input {...theme.inputProps} minH="48px" autoComplete="bday" type="date" value={birthDate}
              onChange={(e) => { setBirthDate(e.target.value); clearError(); }} />
          </FormControl>
          {!isAdult && birthDate && (
            <Text fontSize="sm" color="red.400">
              {t("auth.register.ageWarning", { age })}
            </Text>
          )}

          <FormControl id="register-email">
            <FormLabel>{t("auth.register.email")}</FormLabel>
          <Input
            autoComplete="email"
              {...theme.inputProps}
              minH="48px"
            placeholder={t("auth.register.email")}
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearError();
            }}
            bg={inputBg}
            color={textColor}
            _placeholder={{ color: inputPlaceholderColor }}
          />
          </FormControl>
          <FormControl id="register-confirmEmail">
            <FormLabel>{t("auth.register.confirmEmail")}</FormLabel>
          <Input
            autoComplete="email"
              {...theme.inputProps}
              minH="48px"
            placeholder={t("auth.register.confirmEmail")}
            type="email"
            value={confirmEmail}
            onChange={(e) => {
              setConfirmEmail(e.target.value);
              clearError();
            }}
            bg={inputBg}
            color={textColor}
            _placeholder={{ color: inputPlaceholderColor }}
          />
          </FormControl>

          <FormControl id="register-role">
            <FormLabel>{t("auth.register.role", "Type de compte")}</FormLabel>
          <Select
            {...theme.inputProps}
            minH="48px"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              clearError();
            }}
            bg={inputBg}
            color={textColor}
            borderColor={borderColor}
          >
            <option value="pro">{t("auto.ClubDashboard.pro", "Pro")}</option>
            <option value="club">{t("auto.Register.club_structure", "Club / structure")}</option>
            <option value="eleve">{t("auto.Register.eleve", "Élève")}</option>
          </Select>
          </FormControl>

          <FormControl id="register-password">
            <FormLabel>{t("auth.register.password")}</FormLabel>
          <InputGroup>
            <InputLeftElement pointerEvents="none" h="48px">
              <LockIcon color={theme.mutedText} />
            </InputLeftElement>
            <Input
              {...theme.inputProps}
              minH="48px"
              autoComplete="new-password"
              placeholder={t("auth.register.password")}
              type={showPassword ? "text" : "password"}
              pe="48px"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearError();
              }}
              bg={inputBg}
              color={textColor}
              _placeholder={{ color: inputPlaceholderColor }}
            />
            <InputRightElement h="48px" w="48px">
              <IconButton
                aria-label={t("auth.register.togglePassword")}
                icon={showPassword ? <ViewOffIcon /> : <ViewIcon />}
                onClick={() => setShowPassword(!showPassword)}
                minW="44px"
                minH="44px"
                type="button"
                variant="ghost"
              />
            </InputRightElement>
          </InputGroup>
          </FormControl>

          <FormControl id="register-confirmPassword">
            <FormLabel>{t("auth.register.confirmPassword")}</FormLabel>
          <InputGroup>
            <InputLeftElement pointerEvents="none" h="48px">
              <LockIcon color={theme.mutedText} />
            </InputLeftElement>
            <Input
              {...theme.inputProps}
              minH="48px"
              autoComplete="new-password"
              placeholder={t("auth.register.confirmPassword")}
              type={showConfirmPassword ? "text" : "password"}
              pe="48px"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearError();
              }}
              bg={inputBg}
              color={textColor}
              _placeholder={{ color: inputPlaceholderColor }}
            />
            <InputRightElement h="48px" w="48px">
              <IconButton
                aria-label={t("auth.register.togglePassword")}
                icon={showConfirmPassword ? <ViewOffIcon /> : <ViewIcon />}
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                minW="44px"
                minH="44px"
                type="button"
                variant="ghost"
              />
            </InputRightElement>
          </InputGroup>
          </FormControl>

          <VStack align="start" spacing={2}>
            <Checkbox
              isChecked={isAdultChecked}
              onChange={(e) => {
                setIsAdultChecked(e.target.checked);
                clearError();
              }}
            >
              <Trans i18nKey="auth.register.adultConfirm">{t("auto.Register.j_atteste_avoir", "J’atteste avoir")}<b>{t("auto.Register.18_ans_ou_plus", "18 ans ou plus")}</b>.
              </Trans>
            </Checkbox>

            <Checkbox
              isChecked={acceptTermsChecked}
              onChange={(e) => {
                setAcceptTermsChecked(e.target.checked);
                clearError();
              }}
            >
              <Trans
                i18nKey="auth.register.acceptTerms"
                components={{
                  cgu: <Link as={RouterLink} to="/terms" color={theme.accentBlue} />,
                  cgv: <Link as={RouterLink} to="/sales-policy" color={theme.accentBlue} />,
                }}
              />
            </Checkbox>

            <Text fontSize="xs" color={theme.mutedText}>
              <Trans
                i18nKey="auth.register.privacyHint"
                components={{ privacy: <Link as={RouterLink} to="/privacy" color={theme.accentBlue} /> }}
              />
            </Text>
          </VStack>

          <Button
            w="full"
            {...theme.primaryButtonProps}
            minH="48px"
            type="submit"
            isDisabled={authLoading}
            isLoading={authLoading}
          >
            {t("auth.register.signUp")}
          </Button>

          <Divider />

          <Button
            w="full"
            leftIcon={<FcGoogle />}
            bg="white"
            color="black"
            _hover={{ bg: "gray.200" }}
            type="button"
            onClick={handleGoogleRegister}
            isDisabled={authLoading}
            isLoading={authLoading}
            borderWidth="1px"
            borderColor="gray.300"
          >
            {t("auth.register.signUpWithGoogle")}
          </Button>
          {!canSubmitIdentity && (
            <Text fontSize="sm" color={theme.mutedText}>
              {t("auth.register.googleDetailsRequired", "Pour Google aussi, renseigne ton identité et accepte les conditions ci-dessus. L’e-mail et le mot de passe ne sont pas nécessaires.")}
            </Text>
          )}

          <Text textAlign="center">
            {t("auth.register.haveAccount")}{" "}
            <Button type="button" variant="link" minH="44px" color={"actionInk"} onClick={handleGoToLogin}>
              {t("auth.register.goToLogin")}
            </Button>
          </Text>
        </VStack>
      </form>
    </Box>
  );
};

export default Register;
