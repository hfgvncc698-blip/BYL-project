import React from "react";
import { Box, Radio, RadioGroup, Stack, Text } from "@chakra-ui/react";

const translations = {
  fr: {
    account: "Compte BYL",
    create: "Nouveau compte",
    existing: "Déjà inscrit",
    hint: "Utilisez l’adresse de son compte BYL. Le professionnel devra accepter l’invitation dans « Mes espaces » avant d’accéder au club.",
    conflict: "Aucun compte créé. Vous pouvez envoyer une invitation à cette adresse.",
    send: "Envoyer l’invitation",
    received: "Demande enregistrée",
    result: "Si le compte est éligible, l’invitation apparaîtra dans « Mes espaces ». Aucun accès n’a été accordé.",
    failed: "Impossible de traiter la demande. Réessayez plus tard.",
  },
  en: {
    account: "BYL account",
    create: "New account",
    existing: "Already registered",
    hint: "Use their BYL account email. They must accept the invitation in My spaces before they can access the club.",
    conflict: "No account was created. You can send an invitation to this address.",
    send: "Send invitation",
    received: "Request received",
    result: "If the account is eligible, the invitation will appear in My spaces. No access has been granted.",
    failed: "Unable to process the request. Please try again later.",
  },
  es: {
    account: "Cuenta BYL",
    create: "Nueva cuenta",
    existing: "Ya tiene cuenta",
    hint: "Usa el correo de su cuenta BYL. El profesional debe aceptar la invitación en «Mis espacios» para acceder al club.",
    conflict: "No se creó ninguna cuenta. Puedes enviar una invitación a esta dirección.",
    send: "Enviar invitación",
    received: "Solicitud recibida",
    result: "Si la cuenta cumple los requisitos, la invitación aparecerá en «Mis espacios». No se ha concedido acceso.",
    failed: "No se pudo procesar la solicitud. Inténtalo más tarde.",
  },
  de: {
    account: "BYL-Konto",
    create: "Neues Konto",
    existing: "Bereits registriert",
    hint: "Verwende die E-Mail-Adresse des BYL-Kontos. Der Zugang zum Club wird erst nach Annahme der Einladung unter „Meine Bereiche“ freigeschaltet.",
    conflict: "Es wurde kein Konto erstellt. Du kannst eine Einladung an diese Adresse senden.",
    send: "Einladung senden",
    received: "Anfrage erhalten",
    result: "Bei einem berechtigten Konto erscheint die Einladung unter „Meine Bereiche“. Es wurde kein Zugriff gewährt.",
    failed: "Die Anfrage konnte nicht bearbeitet werden. Bitte versuche es später erneut.",
  },
  it: {
    account: "Account BYL",
    create: "Nuovo account",
    existing: "Già registrato",
    hint: "Usa l’indirizzo email del suo account BYL. Il professionista dovrà accettare l’invito in «I miei spazi» per accedere al club.",
    conflict: "Nessun account creato. Puoi inviare un invito a questo indirizzo.",
    send: "Invia invito",
    received: "Richiesta ricevuta",
    result: "Se l’account è idoneo, l’invito apparirà in «I miei spazi». Nessun accesso è stato concesso.",
    failed: "Impossibile elaborare la richiesta. Riprova più tardi.",
  },
  ru: {
    account: "Аккаунт BYL",
    create: "Новый аккаунт",
    existing: "Уже есть аккаунт",
    hint: "Укажите адрес электронной почты аккаунта BYL. Для доступа к клубу специалист должен принять приглашение в разделе «Мои пространства».",
    conflict: "Аккаунт не создан. На этот адрес можно отправить приглашение.",
    send: "Отправить приглашение",
    received: "Запрос получен",
    result: "Если аккаунт соответствует условиям, приглашение появится в разделе «Мои пространства». Доступ не предоставлен.",
    failed: "Не удалось обработать запрос. Повторите попытку позже.",
  },
  ar: {
    account: "حساب BYL",
    create: "حساب جديد",
    existing: "مسجّل مسبقًا",
    hint: "استخدم بريد حساب BYL الخاص بالمختص. يجب أن يقبل الدعوة في «مساحاتي» قبل الوصول إلى النادي.",
    conflict: "لم يتم إنشاء حساب. يمكنك إرسال دعوة إلى هذا العنوان.",
    send: "إرسال الدعوة",
    received: "تم استلام الطلب",
    result: "إذا كان الحساب مؤهلًا، فستظهر الدعوة في «مساحاتي». لم يتم منح أي صلاحية وصول.",
    failed: "تعذّرت معالجة الطلب. حاول مرة أخرى لاحقًا.",
  },
};

export function invitationCopy(language) {
  return translations[language?.split("-")[0]] || translations.fr;
}

export default function InviteExistingCoach({ copy, existing, onChange, disabled }) {
  return (
    <Box>
      <RadioGroup aria-label={copy.account} value={existing ? "existing" : "create"}
        onChange={mode => onChange(mode === "existing")}>
        <Stack direction={{ base: "column", sm: "row" }} spacing={{ base: 0, sm: 4 }}>
          <Radio minH="44px" value="create" isDisabled={disabled}>{copy.create}</Radio>
          <Radio minH="44px" value="existing" isDisabled={disabled}>{copy.existing}</Radio>
        </Stack>
      </RadioGroup>
      {existing && <Text mt={1} fontSize="sm">{copy.hint}</Text>}
    </Box>
  );
}
