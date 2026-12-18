import AppLoading from '../ui/AppLoading';
import React from 'react';
import {Center,Text} from '@chakra-ui/react';
import {useTranslation} from 'react-i18next';

export default function CoachPageAccess({pending}) {
  const {t}=useTranslation();
  if (pending && navigator.onLine) return <AppLoading />;
  return <Center minH="120px" role="status">
    <Text>{pending ? t('dashboard.offlineAccess','Connexion nécessaire pour vérifier l’accès.') : t('common.accessDenied','Accès indisponible.')}</Text>
  </Center>;
}
