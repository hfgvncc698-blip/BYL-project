import CancellationMessage from './CancellationMessage';
import useMessagingPlanAccess from './useMessagingPlanAccess';
import PlanInclusionBadge from '../PlanInclusionBadge';
import {clubText} from '../../i18n/clubText';
import useSuggestedMessage from '../../hooks/useSuggestedMessage';
import useSessionDraft from "../../hooks/useSessionDraft";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Avatar,
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Spinner,
  Text,
  Textarea,
  VStack,
} from "@chakra-ui/react";
import { ArrowBackIcon } from "@chakra-ui/icons";
import {
  collection,
  endBefore,
  limitToLast,
  orderBy,
  startAfter,
  limit,
} from "firebase/firestore";
import { useTranslation } from "react-i18next";
import { auth } from "../../firebaseConfig";
import { useVisibleReceipt } from "./useVisibleReceipt";
import { stampOrder } from "./useClubThread";
import { db } from "../../firebaseConfig";
import { useAuth } from "../../AuthContext";
import { conversationIdForClient, personName, toMessageMillis } from "../../utils/messaging";
import { api } from "./clubMessagingApi";
import { messagingThreadSnapshot as onSnapshot, messagingQuery as query, messagingServerDocs as getDocs } from "../../utils/firestoreMetrics";
import { useAppTheme } from "../../styles/appTheme";

const MAX_MESSAGE_LENGTH = 4000;
const FULL_PAGE_SIZE = 100;
const COMPACT_PAGE_SIZE = 40;

export default function MessagingThread({ contact, compact = false, onBack, suggestedDraft, onDraftApplied }) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const messageAccess = useMessagingPlanAccess(contact);
  const theme = useAppTheme();
  const [liveMessages, setLiveMessages] = useState([]);
  const [olderMessages, setOlderMessages] = useState([]);
  const [draft, setDraft] = useSessionDraft(user?.uid && contact?.clientId && contact?.coachUid ? `message:${user.uid}:${contact.clientId}:${contact.coachUid}` : null, "");
  useSuggestedMessage(suggestedDraft, setDraft, onDraftApplied);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const messagesPaneRef = useRef(null);
  const epoch=useRef(0);
  const historyCursorRef = useRef(null);
  const historyLoadedRef = useRef(false);
  const conversationId = conversationIdForClient(contact?.clientId, contact?.coachUid);
  const pageSize = compact ? COMPACT_PAGE_SIZE : FULL_PAGE_SIZE;
  const messages = useMemo(() => {
    const byId = new Map([...olderMessages, ...liveMessages].map((message) => [message.id, message]));
    return [...byId.values()].filter((message) => (
      (toMessageMillis(message.createdAt) || toMessageMillis(message.createdAtIso)) > (contact?.hiddenAtMillis || 0)
    )).sort((a, b) => (
      (toMessageMillis(a.createdAt) || toMessageMillis(a.createdAtIso)) -
      (toMessageMillis(b.createdAt) || toMessageMillis(b.createdAtIso))
    ));
  }, [contact?.hiddenAtMillis, liveMessages, olderMessages]);
  const pendingSend = useRef(null);
  const receiptRows=useMemo(()=>messages.map(m=>({...m,watermark:m.createdAt && [m.createdAt.seconds,m.createdAt.nanoseconds].join(':')})),[messages]);
  useVisibleReceipt({pane:messagesPaneRef,rows:receiptRows,account:auth.currentUser,
    params:JSON.stringify({conversationId}),enabled:!loading&&!error,professional:true,ownReadVersion:contact?.conversation?.readStamps?.[user?.uid]});
  const latestMessageId = messages[messages.length - 1]?.id || "";
  const locale = i18n.resolvedLanguage || i18n.language || "fr";
  const loadErrorLabel = t("messaging.loadError");

  useEffect(() => {
    if (!conversationId || !user?.uid || !contact?.clientUid) {
      setLiveMessages([]);
      setOlderMessages([]);
      setHasOlder(false);
      setLoading(false);
      return undefined;
    }
    setLiveMessages([]);
    setOlderMessages([]);
    setHasOlder(false);
    historyCursorRef.current = null;
    historyLoadedRef.current = false;
    setLoading(true);
    const messagesQuery = query(
      collection(db, "conversations", conversationId, "messages"),
      orderBy("createdAt", "asc"),
      limitToLast(pageSize)
    );
    epoch.current++;
    let active=true, lastDoc=null, queue=Promise.resolve();
    const stop=onSnapshot(messagesQuery, snapshot => {
      if(snapshot.metadata.fromCache) return;
      queue=queue.then(async()=>{
        if(!active) return;
        const docs=snapshot.docs;
        const additions=[];
        if(lastDoc && docs.length===pageSize && !docs.some(d=>d.id===lastDoc.id)){
          let cursor=lastDoc;
          while(active){
            const gap=await getDocs(query(collection(db,"conversations",conversationId,"messages"),orderBy("createdAt"),startAfter(cursor),endBefore(docs[0]),limit(pageSize)));
            additions.push(...gap.docs);
            if(gap.size<pageSize) break;
            cursor=gap.docs.at(-1);
          }
        }
        if(!active) return;
        setLiveMessages(old=>[...new Map([...old,...[...additions,...docs].map(d=>({id:d.id,...d.data()}))].map(m=>[m.id,m])).values()]);
        if(!lastDoc && !historyLoadedRef.current){
          historyCursorRef.current=docs[0]||null;
          setHasOlder(docs.length===pageSize);
        }
        lastDoc=docs.at(-1)||lastDoc;
        setLoading(false);setError("");
      }).catch(()=>{if(active){setLiveMessages([]);setOlderMessages([]);setError(loadErrorLabel);setLoading(false);}});
    },()=>{active=false;epoch.current++;setLiveMessages([]);setOlderMessages([]);setError(loadErrorLabel);setLoading(false);});
    return ()=>{active=false;epoch.current++;stop();};

  }, [contact?.clientUid, conversationId, loadErrorLabel, pageSize, user?.uid]);

  const loadOlderMessages = async () => {
    const cursor = historyCursorRef.current;
    if (!cursor || !conversationId || loadingOlder) return;
    const started=epoch.current;
    setLoadingOlder(true);
    setError("");
    try {
      const snapshot = await getDocs(query(
        collection(db, "conversations", conversationId, "messages"),
        orderBy("createdAt", "asc"),
        endBefore(cursor),
        limitToLast(pageSize)
      ));
      const rows = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }));
      if(started!==epoch.current || auth.currentUser?.uid!==user?.uid) return;
      historyLoadedRef.current = true;
      if (snapshot.docs.length) historyCursorRef.current = snapshot.docs[0];
      setOlderMessages((current) => {
        const byId = new Map([...rows, ...current].map((message) => [message.id, message]));
        return [...byId.values()];
      });
      setHasOlder(snapshot.size === pageSize);
    } catch {
      setError(loadErrorLabel);
    } finally {
      setLoadingOlder(false);
    }
  };

  useEffect(() => {
    const pane = messagesPaneRef.current;
    if (!pane) return;
    pane.scrollTo({
      top: pane.scrollHeight,
      behavior: messages.length > 1 ? "smooth" : "auto",
    });
  }, [latestMessageId]);

  const groupedMessages = useMemo(() => messages.map((message) => ({
    ...message,
    createdAtMillis: toMessageMillis(message.createdAt) || toMessageMillis(message.createdAtIso),
  })), [messages]);
  const lastOwnMessageId = useMemo(
    () => [...groupedMessages].reverse().find((message) => message.senderUid === user?.uid)?.id || "",
    [groupedMessages, user?.uid]
  );
  const recipientUid = user?.uid === contact?.clientUid ? contact?.coachUid : contact?.clientUid;
  const recipientReadAt = toMessageMillis(contact?.conversation?.readAtBy?.[recipientUid]);

  const sendMessage = async () => {
    const text = draft.trim();
    if (!messageAccess.included || !text || !conversationId || !user?.uid || sending) return;
    if (!contact?.clientUid || !contact?.coachUid) {
      setError(t("messaging.unlinkedAccount"));
      return;
    }
    setSending(true);
    setError("");
    try {
      if(pendingSend.current?.text!==text) pendingSend.current={text,requestId:crypto.randomUUID()};
      const started=epoch.current;
      const account=auth.currentUser;
      const payload=await api('send',{
        ...pendingSend.current, clientId:contact.clientId, clientUid:contact.clientUid, professionalUid:contact.coachUid,
        clientName:contact.clientName || (user.uid===contact.clientUid ? personName(user) : contact.title),
        professionalName:contact.professionalName || (user.uid===contact.coachUid ? personName(user) : contact.title)
      },null,account,true);
      if(started!==epoch.current || auth.currentUser!==account) return;
      if(!payload?.message?.id) throw new Error('unconfirmed-message');
      setLiveMessages((current) => {
        if (current.some((message) => message.id === payload.message.id)) return current;
        return [...current, payload.message];
      });
      pendingSend.current=null;
      setDraft("");
    } catch (sendError) {
      console.error("[messaging] send failed", sendError?.status || "unavailable");
      setError(t(sendError?.message === "messaging-not-included" ? "messaging.planReadOnly" : "messaging.sendError"));
    } finally {
      setSending(false);
    }
  };

  return (
    <Flex direction="column" minH={0} h="100%" bg={theme.surfaceBgStrong}>
      <HStack px={{ base: 3, md: 4 }} py={3} borderBottom="1px solid" borderColor={theme.borderColor}>
        {onBack ? <IconButton size="sm" minW="44px" minH="44px" variant="ghost" borderRadius="full" aria-label={t("common.back")} icon={<ArrowBackIcon />} onClick={onBack} /> : null}
        <Avatar size="sm" name={contact?.title} />
        <Box minW={0}>
          <Text fontWeight="600" overflowWrap="anywhere">{contact?.title || t("messaging.conversation")}</Text>
          <Text fontSize="xs" color={theme.mutedText}>{t("messaging.privateConversation")}</Text>
        </Box>
      </HStack>

      <VStack
        ref={messagesPaneRef}
        role="log"
        aria-label={t("messaging.conversation")}
        aria-live="polite"
        aria-relevant="additions"
        aria-busy={loading || loadingOlder}
        flex="1"
        minH={0}
        overflowY="auto"
        align="stretch"
        spacing={2.5}
        px={{ base: 3, md: 4 }}
        py={3}
      >
        {loading ? <Flex role="status" aria-label={t("common.loading", "Chargement...")} flex="1" align="center" justify="center"><Spinner size="sm" /></Flex> : null}
        {!compact && !loading && hasOlder ? (
          <Button
            alignSelf="center"
            size="sm"
            variant="ghost"
            borderRadius="full"
            isLoading={loadingOlder}
            onClick={() => void loadOlderMessages()}
          >
            {t("messaging.loadPrevious", "Charger les messages précédents")}
          </Button>
        ) : null}
        {!loading && !groupedMessages.length ? (
          <Box textAlign="center" py={8} px={4}>
            <Text fontWeight="600">{t("messaging.emptyTitle")}</Text>
            <Text mt={1} fontSize="sm" color={theme.mutedText}>{t("messaging.emptyBody")}</Text>
          </Box>
        ) : null}
        {groupedMessages.map((message) => {
          const mine = message.senderUid === user?.uid;
          const showReceipt = mine && message.id === lastOwnMessageId;
          const peerStamp=contact?.conversation?.readStamps?.[recipientUid];
          const isRead=showReceipt && (peerStamp && message.createdAt ? stampOrder(peerStamp,[message.createdAt.seconds,message.createdAt.nanoseconds].join(':'))>=0 : recipientReadAt >= message.createdAtMillis);
          return (
            <Flex data-message-id={message.id} key={message.id} justify={mine ? "flex-end" : "flex-start"}>
              <Box
                maxW="82%"
                px={3}
                py={2}
                borderRadius={mine ? "18px 18px 4px 18px" : "18px 18px 18px 4px"}
                bg={mine ? "blue.600" : theme.surfaceSoft}
                color={mine ? "white" : theme.textColor}
                border={mine ? "none" : "1px solid"}
                borderColor={theme.borderColor}
              >
                {message.type==='cancellation'&&message.cancellation ? <CancellationMessage request={message.cancellation} canReview={user?.uid===contact?.coachUid}/> : <Text fontSize="sm" whiteSpace="pre-wrap" overflowWrap="anywhere">{message.type==='cancellation-decision'?`${clubText(message.decision==='accepted'?'Justification acceptée':'Justification refusée')} · ${message.sessionTitle}${message.reviewNote?`\n${message.reviewNote}`:''}`:message.text}</Text>}
                <HStack mt={1} justify="flex-end" spacing={1}>
                  <Text fontSize="xs">
                    {message.createdAtMillis
                      ? new Date(message.createdAtMillis).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
                      : t("messaging.sending")}
                  </Text>
                  {showReceipt ? (
                    <Text fontSize="xs" fontWeight="600">
                      {isRead ? `✓✓ ${t("messaging.read")}` : `✓ ${t("messaging.sent")}`}
                    </Text>
                  ) : null}
                </HStack>
              </Box>
            </Flex>
          );
        })}
      </VStack>

      <Box p={3} borderTop="1px solid" borderColor={theme.borderColor}>
        {!messageAccess.included && <Box mb={3}>
          {!messageAccess.checking && !messageAccess.error && <PlanInclusionBadge included={false} />}
          <Text fontSize="sm" mt={1}>{t(messageAccess.checking ? "messaging.checkingPlan" : messageAccess.error ? "messaging.accessError" : "messaging.planReadOnly")}</Text>
        </Box>}
        {!contact?.clientUid || !contact?.coachUid ? <Text mb={2} fontSize="xs" color={theme.mutedText}>{t("messaging.unlinkedAccount")}</Text> : null}
        {error ? <Text role="alert" mb={2} fontSize="xs" color="red.500">{error}</Text> : null}
        <HStack align="end" spacing={2}>
          <Textarea
            isDisabled={sending || !messageAccess.included}
            value={draft}
            onChange={(event) => setDraft(event.target.value.slice(0, MAX_MESSAGE_LENGTH))}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && event.keyCode !== 229) {
                event.preventDefault();
                if (!event.repeat) void sendMessage();
              }
            }}
            placeholder={t("messaging.placeholder")}
            aria-label={t("messaging.placeholder")}
            resize="none"
            minH="44px"
            minW={0}
            maxH="110px"
            rows={1}
            borderRadius="16px"
          />
          <Button
            type="button"
            {...theme.primaryButtonProps}
            minW="44px" minH="44px" h="auto" py={2} whiteSpace="normal" flexShrink={0}
            borderRadius="full"
            px={5}
            isLoading={sending}
            isDisabled={!messageAccess.included || !draft.trim() || !contact?.clientUid || !contact?.coachUid}
            onClick={(event) => {
              event.preventDefault();
              void sendMessage();
            }}
          >
            {t("messaging.send")}
          </Button>
        </HStack>
      </Box>
    </Flex>
  );
}
