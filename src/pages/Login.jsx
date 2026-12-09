import { useState, useMemo } from "react";
import { useAuth } from "../AuthContext";
import { useNavigate, useLocation, Link as RouterLink } from "react-router-dom";
import {
  Box, Heading, Input, Button, Text, VStack, InputGroup,
  InputLeftElement, InputRightElement, Alert, AlertIcon,
  FormControl, FormLabel, Link, Divider, HStack
} from "@chakra-ui/react";
import { EmailIcon, LockIcon, ViewIcon, ViewOffIcon } from "@chakra-ui/icons";
import { FcGoogle } from "react-icons/fc";
import { useTranslation, Trans } from "react-i18next";

import { useAppTheme } from "../styles/appTheme";

/* -------------- helpers -------------- */
const isValidEmail = (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).toLowerCase());
const normalizeLoginEmail = (val) => String(val || "").trim().toLowerCase();
function looksLikeProIntent(params) {
  const next = params.get("next") || params.get("redirect") || "";
  const role = params.get("role");
  const from = params.get("from");
  const action = params.get("action");
  const subscribe = params.get("subscribe");
  return (
    role === "coach" ||
    from === "pro" ||
    action === "account" ||
    subscribe === "pro" ||
    /\/plans\/professionnel/i.test(next || "")
  );
}

function normalizeRedirectTarget(raw) {
  if (!raw || !String(raw).startsWith("/") || String(raw).startsWith("//")) return null;
  try {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://boostyourlife.coach";
    const url = new URL(raw, origin);
    if (url.origin !== origin) return null;
    if (url.pathname === "/client-dashboard") {
      const params = new URLSearchParams(url.search);
      const isNutritionLink = params.get("nutrition") === "1";
      params.delete("nutrition");
      const query = params.toString();
      const target = isNutritionLink ? "/nutrition" : "/user-dashboard";
      return `${target}${query ? `?${query}` : ""}${url.hash || ""}`;
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

/* -------------- component -------------- */
export default function Login() {
  const { t } = useTranslation("common");
  const { loginWithEmail, loginWithGoogle, resetPassword, error } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const params = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const next = params.get("next");
  const redirect = params.get("redirect");
  const targetAfterLogin = useMemo(() => normalizeRedirectTarget(next || redirect), [next, redirect]);
  const proIntent = looksLikeProIntent(params);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  const routeAfterAuth = (role, profile) => {
    if (role === "admin") return "/coach-dashboard";
    if (profile?.accountType === "club_owner" || profile?.clubRole === "owner") return "/club-dashboard";
    return role === "coach" ? "/coach-dashboard" : "/user-dashboard";
  };

  // Reset password UI
  const [resetMessage, setResetMessage] = useState("");
  const [resetSeverity, setResetSeverity] = useState("info"); // info | success | error | warning
  const [resetLoading, setResetLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0); // seconds

  const theme = useAppTheme();
  const bgColor = theme.surfaceBgStrong;
  const textColor = theme.textColor;
  const inputBg = theme.surfaceSoft;
  const inputPlaceholderColor = theme.mutedText;
  const borderColor = theme.borderColor;

  // --- Login email/mdp
  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    if (authLoading) return;
    setResetMessage("");
    const loginEmail = normalizeLoginEmail(email);
    if (!loginEmail || !password) {
      setResetMessage(t("auth.login.errors.missingCredentials", "Renseigne ton e-mail et ton mot de passe."));
      setResetSeverity("warning");
      return;
    }
    try {
      setAuthLoading(true);
      await loginWithEmail(loginEmail, password, (role, hasActiveSubscription, profile) => {
        if (profile?.emailVerificationRequired && !profile?.emailVerified) {
          const verificationParams = new URLSearchParams({ pending: "1" });
          if (targetAfterLogin) verificationParams.set("next", targetAfterLogin);
          navigate(`/verify-email?${verificationParams.toString()}`, { replace: true });
        } else if (targetAfterLogin) {
          navigate(targetAfterLogin === "/plans/professionnel" && hasActiveSubscription ? routeAfterAuth(role, profile) : targetAfterLogin, { replace: true });
        } else if ((proIntent || role === "coach") && !hasActiveSubscription) {
          navigate("/plans/professionnel", { replace: true });
        } else {
          navigate(routeAfterAuth(role, profile), { replace: true });
        }
      });
    } catch {
      // Le fournisseur d'authentification expose déjà le message traduit.
      // Cette capture garantit que le formulaire quitte toujours son état de chargement.
    } finally {
      setAuthLoading(false);
    }
  };

  // --- Login Google
  const handleGoogleLogin = async () => {
    try {
      setAuthLoading(true);
      await loginWithGoogle((role, hasActiveSubscription, profile) => {
        if (targetAfterLogin) {
          navigate(targetAfterLogin === "/plans/professionnel" && hasActiveSubscription ? routeAfterAuth(role, profile) : targetAfterLogin, { replace: true });
        } else if ((proIntent || role === "coach") && !hasActiveSubscription) {
          navigate("/plans/professionnel", { replace: true });
        } else {
          navigate(routeAfterAuth(role, profile), { replace: true });
        }
      });
    } finally {
      setAuthLoading(false);
    }
  };

  // --- Mot de passe oublié
  const handleResetPassword = async () => {
    setResetMessage("");
    setResetSeverity("info");

    const resetEmail = normalizeLoginEmail(email);
    if (!resetEmail) {
      setResetMessage(t("auth.login.reset.errors.missingEmail"));
      setResetSeverity("warning");
      return;
    }
    if (!isValidEmail(resetEmail)) {
      setResetMessage(t("auth.login.reset.errors.invalidEmail"));
      setResetSeverity("warning");
      return;
    }
    if (cooldown > 0 || resetLoading) return;

    try {
      setResetLoading(true);
      await resetPassword(resetEmail);
      setResetMessage(t("auth.login.reset.success"));
      setResetSeverity("success");
    } catch (err) {
      const code = err?.code || "";
      let msg = t("auth.login.reset.genericError");
      let sev = "error";

      if (code === "auth/user-not-found") {
        msg = t("auth.login.reset.errors.userNotFound");
        sev = "warning";
      } else if (code === "auth/invalid-email") {
        msg = t("auth.login.reset.errors.invalidEmail");
        sev = "warning";
      } else if (code === "auth/too-many-requests") {
        msg = t("auth.login.reset.errors.tooMany");
      } else if (code === "auth/network-request-failed") {
        msg = t("auth.login.reset.errors.network");
      } else if (err?.message) {
        msg = err.message;
      }
      setResetMessage(msg);
      setResetSeverity(sev);
    } finally {
      setResetLoading(false);
      setCooldown(60);
      const tmr = setInterval(() => {
        setCooldown((s) => {
          if (s <= 1) {
            clearInterval(tmr);
            return 0;
          }
          return s - 1;
        });
      }, 1000);
    }
  };

  const handleChangeEmail = (e) => {
    setEmail(e.target.value);
    setResetMessage("");
  };

  const handleGoToRegister = () => {
    let url = "/register";
    const search = new URLSearchParams();
    if (targetAfterLogin) search.set("next", targetAfterLogin);
    if (proIntent) {
      search.set("role", "coach");
      search.set("from", "pro");
    } else if (targetAfterLogin) {
      search.set("role", "particulier");
    }
    const qs = search.toString();
    if (qs) url += `?${qs}`;
    navigate(url);
  };

  return (
    <Box
      {...theme.cardProps}
      w="calc(100% - 2rem)"
      maxW="440px"
      mx="auto"
      my={{ base: 6, md: 10 }}
      p={{ base: 5, md: 8 }}
      bg={bgColor}
      color={textColor}
      borderRadius="22px"
      borderWidth="1px"
      borderColor={borderColor}
    >
      <Heading as="h1" size="lg" textAlign="center" mb={6}>{t("auth.login.title")}</Heading>

      {error && (
        <Alert status="error" mb={4} borderRadius="md">
          <AlertIcon />
          {error}
        </Alert>
      )}

      {resetMessage && (
        <Alert status={resetSeverity} mb={4} borderRadius="md">
          <AlertIcon />
          {resetMessage}
        </Alert>
      )}

      <form onSubmit={handleLogin} aria-busy={authLoading}>
        <VStack spacing={4} align="stretch">
          <FormControl id="login-email">
            <FormLabel>{t("auth.login.emailPlaceholder")}</FormLabel>
          <InputGroup>
            <InputLeftElement pointerEvents="none" h="48px"><EmailIcon color={theme.mutedText} /></InputLeftElement>
            <Input
              {...theme.inputProps}
              minH="48px"
              id="login-email"
              placeholder={t("auth.login.emailPlaceholder")}
              type="text"
              inputMode="email"
              value={email}
              onChange={handleChangeEmail}
              bg={inputBg}
              color={textColor}
              _placeholder={{ color: inputPlaceholderColor }}
              autoComplete="email"
            />
          </InputGroup>
          </FormControl>

          <FormControl id="login-password">
            <FormLabel>{t("auth.login.passwordPlaceholder")}</FormLabel>
          <InputGroup>
            <InputLeftElement pointerEvents="none" h="48px"><LockIcon color={theme.mutedText} /></InputLeftElement>
            <Input
              {...theme.inputProps}
              minH="48px"
              id="login-password"
              placeholder={t("auth.login.passwordPlaceholder")}
              type={showPassword ? "text" : "password"}
              pe="48px"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              bg={inputBg}
              color={textColor}
              _placeholder={{ color: inputPlaceholderColor }}
              autoComplete="current-password"
            />
            <InputRightElement h="48px" w="48px">
              <Button
                minW="44px"
                minH="44px"
                type="button"
                variant="ghost"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={t(showPassword ? "auth.login.hidePassword" : "auth.login.showPassword")}
              >
                {showPassword ? <ViewOffIcon /> : <ViewIcon />}
              </Button>
            </InputRightElement>
          </InputGroup>
          </FormControl>

          <Button
            type="button"
            minH="44px"
            variant="link"
            alignSelf="flex-end"
            color={"actionInk"}
            onClick={handleResetPassword}
            isDisabled={resetLoading || cooldown > 0}
          >
            {resetLoading
              ? t("auth.login.reset.sending")
              : cooldown > 0
              ? t("auth.login.reset.retryIn", { s: cooldown })
              : t("auth.login.forgot")}
          </Button>

          <Button
            w="full"
            {...theme.primaryButtonProps}
            _dark={{
              bg: "gray.200", color: "gray.900",
              _hover: { bg: "gray.100" },
              _active: { bg: "gray.300" },
            }}
            minH="48px"
            type="submit"
            isLoading={authLoading}
            isDisabled={authLoading}
          >
            {t("auth.login.signIn")}
          </Button>

          <Button
            w="full"
            leftIcon={<FcGoogle />}
            bg="white"
            color="black"
            _hover={{ bg: "gray.200" }}
            type="button"
            onClick={handleGoogleLogin}
            isDisabled={authLoading}
            borderWidth="1px"
            borderColor="gray.300"
          >
            {t("auth.login.signInWithGoogle")}
          </Button>

          <Text textAlign="center">
            <Trans i18nKey="auth.login.noAccount">{t("auth.login.noAccount", "Pas encore de compte ?")}</Trans>{" "}
            <Button type="button" variant="link" minH="44px" color={"actionInk"} onClick={handleGoToRegister}>
              {t("auth.login.createAccount")}
            </Button>
          </Text>

          <Divider />

          {/* Liens légaux */}
          <HStack justify="center" flexWrap="wrap" spacing={3} fontSize="sm" color={theme.mutedText}>
            <Link as={RouterLink} to="/terms">{t("legal.cgu")}</Link>
            <Text>•</Text>
            <Link as={RouterLink} to="/sales-policy">{t("legal.cgv")}</Link>
            <Text>•</Text>
            <Link as={RouterLink} to="/privacy">{t("legal.privacy")}</Link>
          </HStack>
        </VStack>
      </form>
    </Box>
  );
}
