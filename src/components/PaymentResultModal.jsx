// src/components/PaymentResultModal.jsx
import React from "react";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalBody,
  Button,
  VStack,
  Text,
  Icon,
} from "@chakra-ui/react";
import { CheckCircleIcon, WarningIcon } from "@chakra-ui/icons";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAppTheme } from "../styles/appTheme";

export default function PaymentResultModal({
  isOpen,
  status, // "success" | "cancel"
  redirectTo,
  message,
  subtext,
  subMessage,
  buttonText,
  onButtonClick,
}) {
  const { t } = useTranslation("common");
  const navigate = useNavigate();
  const theme = useAppTheme();
  const isSuccess = status === "success";
  const safeRedirectTo = redirectTo || (isSuccess ? "/user-dashboard" : "/programmes-premium");
  const description = subtext || subMessage;
  const handleClose = () => {
    if (onButtonClick) {
      onButtonClick();
      return;
    }
    navigate(safeRedirectTo);
  };

  const color = isSuccess ? "green.400" : "red.400";
  const icon = isSuccess ? CheckCircleIcon : WarningIcon;
  const btnLabel = isSuccess
    ? t("payment.result.dashboard", "Aller au tableau de bord")
    : t("payment.result.retry", "Réessayer le paiement");

  // Visuel pro
  return (
    <Modal isOpen={isOpen} onClose={handleClose} closeOnOverlayClick={false} closeOnEsc={false} isCentered>
      <ModalOverlay />
      <ModalContent
        {...theme.cardProps}
        py={6}
        px={6}
        borderRadius="2xl"
        boxShadow="2xl"
        maxW="sm"
        textAlign="center"
      >
        <ModalBody>
        <VStack spacing={4}>
          <Icon
            as={icon}
            w={16}
            h={16}
            color={color}
            aria-hidden="true"
          />
          <ModalHeader p={0} fontWeight="600" fontSize="2xl" color={theme.textColor}>
            {message ||
              (isSuccess
                ? t("payment.result.successTitle", "Paiement validé, merci pour votre achat !")
                : t("payment.result.cancelTitle", "Paiement annulé"))}
          </ModalHeader>
          <Text color={theme.mutedText} fontSize="md">
            {description ||
              (isSuccess
                ? t("payment.result.successDescription", "Votre espace est prêt. Utilisez le bouton ci-dessous pour continuer.")
                : t("payment.result.cancelDescription", "Veuillez vérifier vos informations et réessayer."))}
          </Text>
        </VStack>
        </ModalBody>
        <ModalFooter justifyContent="center" mt={6}>
          <Button
            colorScheme={isSuccess ? "green" : "red"}
            variant="solid"
            size="lg"
            px={8}
            borderRadius="full"
            onClick={handleClose}
          >
            {buttonText || btnLabel}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
