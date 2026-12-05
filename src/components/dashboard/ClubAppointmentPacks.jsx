import {useEffect, useState} from 'react';
import {Box, Button, Link, Stack, Text} from '@chakra-ui/react';
import {Link as RouterLink} from 'react-router-dom';
import {useTranslation} from 'react-i18next';
import {useAuth} from '../../AuthContext';
import {apiFetch} from '../../utils/api';
import {clubText} from '../../i18n/clubText';
import {appointmentPacksUrl, requestAppointmentPacks} from '../../utils/clubAppointmentPacks.mjs';
import {isLastPackSession} from '../../utils/lastPackSession.mjs';
import LastPackSessionBadge from '../calendar/LastPackSessionBadge';
const identity = path => path;
function Balances({url, eventId, type, startsAt, theme, managementUrl}) {
  const [result,setResult] = useState({status:'loading',packs:[]});
  const [retry,setRetry] = useState(0);
  useEffect(() => {
    setResult({status:'loading',packs:[]});
    return requestAppointmentPacks(apiFetch,url,{id:eventId,type,startsAt},setResult);
  },[url,eventId,type,startsAt,retry]);
  return <Box {...theme.tileProps} p={4}>
    <Text fontWeight="600" mb={2}>{clubText(type==='nutrition'?'Nutrition':'Coaching individuel')}</Text>
    {result.status==='loading' && <Text role="status" fontSize="sm">{clubText('Actualisation…')}</Text>}
    {result.status==='error' && <Box><Text role="alert" fontSize="sm">{clubText('Chargement impossible.')}</Text><Button mt={2} size="sm" variant="outline" onClick={()=>setRetry(n=>n+1)}>{clubText('Réessayer')}</Button></Box>}
    {result.status==='ready' && <Stack spacing={3}>{result.packs.length ? result.packs.map(pack=><Box key={pack.id}>
      {managementUrl ? <Link as={RouterLink} to={managementUrl} fontSize="sm" fontWeight="600" textDecoration="underline">{pack.name}</Link> : <Text fontSize="sm" fontWeight="600">{pack.name}</Text>}
      {isLastPackSession(pack)&&<LastPackSessionBadge/>}
      <Text fontSize="sm">{clubText('{{remaining}} / {{total}} séances restantes',{remaining:pack.remaining,total:pack.quantity})}</Text>
      <Text fontSize="sm" color={theme.mutedText}>{clubText('{{reserved}} réservées · {{available}} disponibles',{reserved:pack.reserved||0,available:pack.available??pack.remaining})}</Text>
    </Box>):<Text fontSize="sm" color={theme.mutedText}>{clubText('Aucun pack pour ce type de séance : rendez-vous hors pack.')}</Text>}</Stack>}
  </Box>;
}
export default function ClubAppointmentPacks({open,enabled=true,loading,event,coach=false,urlFor=identity,scope='',theme}) {
  useTranslation();
  const {user,isAdmin}=useAuth();
  const path=appointmentPacksUrl({open,enabled:enabled&&!isAdmin,loading,event,coach});
  if(!path || !user?.uid)return null;
  const isClubOwner=user.role==='coach' && user.clubId && (user.accountType==='club_owner' || user.clubRole==='owner');
  const managementUrl=!coach && !isAdmin && isClubOwner && event.clubId===user.clubId
    ? `/clients/${encodeURIComponent(event.clientId)}?tab=packs` : null;
  const url=urlFor(path);
  const startsAt=new Date(event.startsAt||event.start).getTime();
  // Remount immediately on identity/context changes: no stale client balance even for one frame.
  const key=JSON.stringify([user.uid,user.clubId,user.role,user.accountType,user.clubRole,scope,event.clubId,event.clientId,event.id,event.type,startsAt,url]);
  return <Balances key={key} url={url} eventId={event.id} type={event.type} startsAt={startsAt} theme={theme} managementUrl={managementUrl}/>;
}
