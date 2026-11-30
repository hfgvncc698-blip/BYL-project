// Only an explicit Firebase action-code rejection establishes an invalid link.
// Network failures, throttling and service/configuration errors do not.
export function accountActionErrorStatus(error) {
  return ['auth/expired-action-code', 'auth/invalid-action-code'].includes(error?.code)
    ? 'invalid'
    : 'verification-error';
}

export const ACCOUNT_ACTION_RETRY_COPY = {
  fr: ['Vérification indisponible', 'Impossible de vérifier ce lien pour le moment. Vérifiez votre connexion puis réessayez. Cela ne signifie pas que le lien a expiré.', 'Réessayer'],
  en: ['Verification unavailable', 'We cannot verify this link right now. Check your connection and try again. This does not mean the link has expired.', 'Try again'],
  es: ['Verificación no disponible', 'No podemos verificar este enlace por ahora. Comprueba tu conexión y vuelve a intentarlo. Esto no significa que el enlace haya caducado.', 'Reintentar'],
  de: ['Überprüfung nicht verfügbar', 'Dieser Link kann momentan nicht überprüft werden. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut. Das bedeutet nicht, dass der Link abgelaufen ist.', 'Erneut versuchen'],
  it: ['Verifica non disponibile', 'Non è possibile verificare questo link al momento. Controlla la connessione e riprova. Questo non significa che il link sia scaduto.', 'Riprova'],
  ru: ['Проверка недоступна', 'Сейчас не удаётся проверить ссылку. Проверьте подключение и повторите попытку. Это не означает, что срок действия ссылки истёк.', 'Повторить'],
  ar: ['التحقق غير متاح', 'يتعذر التحقق من هذا الرابط حالياً. تحقق من اتصالك ثم حاول مجدداً. هذا لا يعني انتهاء صلاحية الرابط.', 'إعادة المحاولة'],
};
