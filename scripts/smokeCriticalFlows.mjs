import { clientListPage } from '../src/utils/clientVisibleMetrics.js';
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { getVisitLocationDisplay } from "../src/utils/geoVisitDisplay.js";
import { getLegalPageCopy } from "../src/pages/legalPageCopy.js";
import { isSessionValidatedRecord } from "../src/utils/sessionCompletion.js";
import { getProgramMinimumRestDays, isProgramRestDay } from "../src/utils/programDuration.js";
import { inferNutritionMealHabits, nutritionMealKeysForDate, nutritionMealMoment, selectTimeRelevantMeal } from "../src/utils/nutritionMealTiming.js";
import { findNextClientHabit, findNextWorkoutRhythm, findUpcomingCoachHabit } from "../src/utils/coachScheduleHabits.js";
import { expandRecurringDates } from "../src/utils/calendarRecurrence.js";
import { hasPlanModule, isActiveCoachTrial } from "../src/utils/proPlanAccess.js";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const checks = [];

check("global loading keeps optional work off the critical path", () => {
  const client = read("src/components/Clientdashboard.jsx");
  const admin = read("src/components/AdminDashboard.jsx");
  const club = read("src/pages/ClubDashboard.jsx");
  const auth = read("src/AuthContext.jsx");
  assert.match(client, /watchDashboardPrograms\(accessScope/);
  assert.match(client, /if \(!active\) return;/);
  assert.match(client, /user\?\.uid, user\?\.linkedClientId, user\?\.email, user\?\.role, i18n.language, previewMode/);
  assert.match(client, /void apiFetch\('\/payments\/recover-premium-purchases'/);
  assert.match(admin, /const coachAuthStatusesPromise = apiFetch/);
  assert.match(admin, /void coachAuthStatusesPromise.then/);
  assert.match(club, /version !== summaryLoadVersion.current/);
  assert.match(auth, /import\("firebase\/functions"\)/);
  assert.doesNotMatch(auth, /import \{[^\n]+\} from "firebase\/functions"/);
});

check("nutrition dashboard follows the local meal time", () => {
  const at = (hour, minute = 0) => new Date(2026, 8, 1, hour, minute);
  const mainMeals = [
    { key: "petit_dej" },
    { key: "dejeuner" },
    { key: "diner" },
  ];
  assert.equal(nutritionMealMoment(at(4), mainMeals), "breakfast");
  assert.equal(nutritionMealMoment(at(10, 59), mainMeals), "breakfast");
  assert.equal(nutritionMealMoment(at(12, 30), mainMeals), "lunch");
  assert.equal(nutritionMealMoment(at(16), mainMeals), "lunch");
  assert.equal(nutritionMealMoment(at(23, 30), mainMeals), "dinner");

  const mealsWithSnacks = [
    { key: "petit_dej" },
    { key: "collation_1" },
    { key: "dejeuner" },
    { key: "collation_2" },
    { key: "diner" },
    { key: "collation_3" },
  ];
  assert.equal(selectTimeRelevantMeal(mealsWithSnacks, at(9))?.key, "collation_1");
  assert.equal(selectTimeRelevantMeal(mealsWithSnacks, at(16))?.key, "collation_2");
  assert.equal(selectTimeRelevantMeal(mealsWithSnacks, at(23, 30))?.key, "collation_3");

  const mondayWithoutSnack = { meals: [
    { mealKey: "petit_dej", items: [{ name: "Flocons" }] },
    { mealKey: "dejeuner", items: [{ name: "Riz" }] },
    { mealKey: "diner", items: [{ name: "Poisson" }] },
  ] };
  const tuesdayWithSnack = { meals: [
    { mealKey: "petit_dej", items: [{ name: "Pain" }] },
    { mealKey: "collation_2", items: [{ name: "Fruit" }] },
    { mealKey: "diner", items: [{ name: "Soupe" }] },
  ] };
  assert.deepEqual(
    nutritionMealKeysForDate([mondayWithoutSnack, tuesdayWithSnack], [], new Date(2026, 8, 7, 16)),
    ["breakfast", "lunch", "dinner"]
  );
  assert.deepEqual(
    nutritionMealKeysForDate([mondayWithoutSnack, tuesdayWithSnack], [], new Date(2026, 8, 8, 16)),
    ["breakfast", "afternoonSnack", "dinner"]
  );

  const breakfastLogs = [0, 1, 2, 3, 4].map((day) => ({
    entries: [{
      mealKey: "petit_dej",
      source: "plan",
      eaten: true,
      eatenAtIso: new Date(2026, 8, day + 1, 11, day).toISOString(),
    }],
  }));
  const habits = inferNutritionMealHabits(breakfastLogs);
  assert.equal(habits.breakfast, 11 * 60 + 2);
  assert.equal(nutritionMealMoment(at(10, 59), mainMeals, habits), "breakfast");
});

check("desktop and mobile client headers share the same priority action", () => {
  const dashboard = read("src/components/Clientdashboard.jsx");
  const dailyJournal = read("src/components/ClientNutritionDailyJournal.jsx");
  const desktopActions = dashboard.match(/<SimpleGrid display=\{\{ base: "none", md: "grid" \}\}[\s\S]*?<\/SimpleGrid>/)?.[0] || "";
  assert.ok(desktopActions.includes("title={mobilePrimaryButtonLabel}"), "Desktop must reuse the mobile priority label");
  assert.ok(desktopActions.includes("onClick={handleMobilePrimaryTodayAction}"), "Desktop must reuse the mobile priority action");
  assert.ok(desktopActions.includes("canStartFreshNextSession"), "Desktop must only offer the next session when it really exists");
  assert.ok(
    dashboard.includes("mealKey: dayCue.mealKey") &&
      dashboard.includes("setQuickMealOpenRequest((request) => ({") &&
      dashboard.includes("onMealKeysChange={setDashboardNutritionMealKeys}") &&
      dailyJournal.includes("handledQuickMealRequestRef.current = requestId") &&
      dailyJournal.includes("canonicalNutritionMealKey(meal) === requestedMealKey") &&
      dailyJournal.includes("onMealKeysChange([...new Set(") &&
      dailyJournal.includes("quickMealModal.onOpen()"),
    "The header meal action must open the same quick-meal dialog as the nutrition card"
  );
});

check("three-session programs keep a rest day between workouts", () => {
  const program = {
    nomProgramme: "Prise de masse — 3x/Sem",
    _lastSessionMs: new Date(2026, 8, 7, 16).getTime(),
  };
  assert.equal(getProgramMinimumRestDays(program), 1);
  assert.equal(isProgramRestDay(program, new Date(2026, 8, 8, 10)), true);
  assert.equal(isProgramRestDay(program, new Date(2026, 8, 9, 10)), false);
});

check("coach and client calendars learn stable workout rhythms", () => {
  const completedCoachEvents = [11, 18, 25].map((day) => ({
    clientId: "client-1",
    clientName: "Susan",
    start: new Date(2026, 7, day, 16),
    status: "validée",
  }));
  const monday = new Date(2026, 7, 31, 12).getTime();
  const upcoming = findUpcomingCoachHabit(completedCoachEvents, { nowMs: monday, horizonHours: 36 });
  assert.equal(upcoming?.clientName, "Susan");
  assert.equal(upcoming?.target.getDay(), 2);
  assert.equal(upcoming?.target.getHours(), 16);

  const nextCoachHabit = findNextClientHabit(completedCoachEvents, {
    clientId: "client-1",
    currentStart: new Date(2026, 8, 1, 16),
    nowMs: new Date(2026, 8, 1, 17).getTime(),
  });
  assert.equal(nextCoachHabit?.target.getDate(), 8);

  const clientRhythm = findNextWorkoutRhythm(
    [new Date(2026, 7, 28, 18), new Date(2026, 7, 30, 18)],
    { currentStart: new Date(2026, 8, 1, 18), sessionsPerWeek: 3 }
  );
  assert.equal(clientRhythm?.spacingDays, 2);
  assert.equal(clientRhythm?.target.getDate(), 3);
  assert.equal(clientRhythm?.target.getHours(), 18);
});

check("coach and client calendars create bounded recurring series", () => {
  const weekly = expandRecurringDates(new Date(2026, 8, 7, 16, 30), {
    frequency: "weekly",
    endMode: "count",
    count: 6,
  });
  assert.equal(weekly.length, 6);
  assert.ok(weekly.every((date) => date.getDay() === 1 && date.getHours() === 16 && date.getMinutes() === 30));

  const monthEnd = expandRecurringDates(new Date(2026, 0, 31, 9), {
    frequency: "monthly",
    endMode: "count",
    count: 3,
  });
  assert.equal(monthEnd[1].getDate(), 28);
  assert.equal(monthEnd[2].getDate(), 31);

  const until = expandRecurringDates(new Date(2026, 8, 7, 16), {
    frequency: "weekly",
    endMode: "until",
    until: "2026-10-12",
  });
  assert.equal(until.length, 6);
  assert.equal(until.at(-1).getDate(), 12);

  const bounded = expandRecurringDates(new Date(2026, 0, 1, 8), {
    frequency: "daily",
    endMode: "count",
    count: 500,
  });
  assert.equal(bounded.length, 100);
});

function check(name, fn) {
  checks.push({ name, fn });
}

function countMatches(text, pattern) {
  return [...text.matchAll(pattern)].length;
}

const resourceTranslationLanguages = ["es", "de", "it", "ru", "ar"];
const resourceSlugs = [
  "logiciel-coach-sportif",
  "application-coach-sportif",
  "logiciel-suivi-client-coach",
  "application-coaching-nutrition",
  "logiciel-nutritionniste",
  "logiciel-coach-sportif-nutrition",
  "logiciel-club-sport",
  "logiciel-salle-de-sport",
];

check("critical app routes are registered", () => {
  const app = read("src/App.jsx");
  [
    'path="/plans/professionnel"',
    'path="/checkout/:productId"',
    'path="/club-dashboard/*"',
    'path="/admin/emails"',
    'path="/admin/client-preview/:clientId"',
    'path="/activate-account"',
    'path="/reset-password"',
    'path="/verify-email"',
    'path="/messages"',
    'path="/clients/:clientId/nutrition/:assessmentId/ration"',
    'path="/programmes/:id/session/:sessionIndex/play"',
  ].forEach((route) => assert.ok(app.includes(route), `Missing route ${route}`));
});

check("messaging stays unified and keeps its dashboard launcher", () => {
  const app = read("src/App.jsx");
  const navbar = read("src/components/Navbar.jsx");
  const messaging = read("src/utils/messaging.js");
  const thread = read("src/components/messaging/MessagingThread.jsx");
  const messagingPage = read("src/pages/MessagingPage.jsx");
  const contacts = read("src/components/messaging/useMessagingContacts.js");
  const contactList = read("src/components/messaging/MessagingContactList.jsx");
  const messagingRoute = read("backend/routes/messaging.js");
  const rules = read("firestore.rules");

  assert.ok(
    messaging.includes("conversationIdForClient") && messaging.includes("professionalUid") && messaging.includes("`${client}__${professional}`"),
    "Each client-professional pair must map to one conversation regardless of coaching or nutrition"
  );
  assert.ok(
    messagingPage.includes("messagingRole.clientSubtitle") &&
      messagingPage.includes("messagingRole.professionalSubtitle") &&
      messagingPage.includes("isClient"),
    "Messaging guidance must match the client or professional role"
  );
  assert.ok(
    messagingPage.includes('display={{ base: selectedContact ? "none" : "block", md: "block" }}') &&
      messagingPage.includes('selectedContact ? "calc(100dvh - 64px)"') &&
      messagingPage.includes('onBack={() => setSearchParams({})}') &&
      !messagingPage.includes('(isClient && contacts.length === 1 ? contacts[0] : null)') &&
      app.includes('location.pathname === "/messages" && new URLSearchParams(location.search).has("conversation")') &&
      app.includes("!isFocusedMessagingRoute"),
    "A selected mobile conversation must replace the messaging card and bottom navigation"
  );
  assert.ok(
    app.includes('path="/messages"') &&
      navbar.includes('messaging: "/messages"') &&
      (/<DashboardMessagingBubble\b[^>]*\/>/.test(app)),
    "Messaging must remain available from both the dashboard launcher and the menu"
  );
  const bubble = read("src/components/messaging/DashboardMessagingBubble.jsx");
  const notificationMode = app.match(/<DashboardMessagingBubble\s+notificationsOnly=\{([^}]+)\}/);
  assert.ok(notificationMode, "The shared launcher must declare its notification-only mode");
  const notificationsOnly = new Function("location", `return (${notificationMode[1]});`);
  for (const pathname of ["/user-dashboard", "/coach-dashboard"]) {
    assert.equal(notificationsOnly({ pathname }), false, `The launcher must be visible on ${pathname}`);
  }
  for (const pathname of ["/messages", "/profile", "/club-dashboard"]) {
    assert.equal(notificationsOnly({ pathname }), true, `Background notifications must remain enabled on ${pathname}`);
  }
  assert.ok(bubble.indexOf('toast({') < bubble.indexOf('if(notificationsOnly)return null;'),
    "Notification-only mode must hide the launcher without suppressing notifications");

  assert.ok(
    bubble.includes('icon={<Icon as={open ? CloseIcon : MdOutlineChat}') &&
      bubble.includes('messaging.openFull') &&
      !bubble.includes('ExternalLinkIcon') &&
      bubble.includes('<Text fontWeight="600">{t("messaging.title")}</Text>') &&
      bubble.includes('document.addEventListener("pointerdown", closeOnOutsidePress, true)') &&
      bubble.includes('panelRef.current?.contains(event.target)') &&
      bubble.includes('launcherRef.current?.contains(event.target)') &&
      bubble.includes('display={{ base: "inline-flex", md: "none" }}') &&
      bubble.includes('display={{ base: open ? "none" : "block", md: "block" }}') &&
      bubble.includes('aria-label={t("messaging.startConversation")}') &&
      bubble.includes('icon={<AddIcon boxSize="11px" />}') &&
      bubble.includes('<InputGroup mb={3}>') &&
      messagingPage.includes('<HStack mb={3} spacing={2}>') &&
      messagingPage.includes('icon={<AddIcon boxSize="12px" />}') &&
      bubble.includes('onClick={() => setOpen((value) => !value)}'),
    "The full page and bubble keep compact new-conversation controls beside their primary content"
  );
  assert.ok(
    messagingRoute.includes('type: "text"') &&
      thread.includes("MAX_MESSAGE_LENGTH = 4000") &&
      thread.includes("api('send'") &&
      read("src/components/messaging/clubMessagingApi.js").includes("account.getIdToken()") &&
      messagingRoute.includes('router.post("/send", requireFirebaseAuth') &&
      messagingRoute.includes("await db.runTransaction(") &&
      messagingRoute.includes("tx.set(ref,") &&
      messagingRoute.includes("tx.set(messageRef") &&
      messagingRoute.includes("tx.get(messageRef)") &&
      thread.includes("endBefore(cursor)") &&
      thread.includes("loadOlderMessages") &&
      thread.includes('messaging.loadPrevious') &&
      !thread.includes('[contact?.conversation, conversationId, loadErrorLabel, pageSize, user?.uid]') &&
      thread.includes('readAtBy?.[recipientUid]') &&
      thread.includes('✓✓ ${t("messaging.read")}'),
    "Messaging must save atomically, paginate older history and expose real read receipts"
  );
  assert.ok(
    contacts.includes('useMessagingFeed({professional:true') &&
      read("backend/utils/clubInboxWatch.js").includes(".onSnapshot(") &&
      bubble.includes('bg="red.500"') &&
      bubble.includes('messaging.unread') &&
      bubble.includes('MESSAGING_NOTIFICATION_STORAGE_PREFIX') &&
      bubble.includes('localSessionStorage.setItem(') &&
      bubble.includes('notificationTime(version)<=notificationTime(old)') &&
      bubble.includes('duration:1800') &&
      navbar.includes('link.to === ROUTES.messaging && messagingUnreadCount'),
    "Unread messages must update live, notify only on new activity and remain visible on the launcher and navigation menu"
  );
  assert.ok(
    contactList.includes("onTouchStart") &&
      contactList.includes("onTouchMove") &&
      contactList.includes("DeleteIcon") &&
      contactList.includes("AlertDialog") &&
      contactList.includes('messaging.deleteConversationTitle') &&
      contactList.includes('common.cancel') &&
      contacts.includes("hiddenAtBy.${user.uid}") &&
      messagingRoute.includes("row.hiddenAtBy?.[uid]") &&
      bubble.includes("onDelete={hideConversation}") &&
      thread.includes("contact?.hiddenAtMillis") &&
      contacts.includes("updateDoc(doc(db,'conversations',c.id)") &&
      !thread.includes("deleteField") &&
      rules.includes('newData.hiddenAtBy.diff(oldData.hiddenAtBy).affectedKeys().hasOnly([request.auth.uid])'),
    "Mobile conversations must support a private swipe-to-remove action without deleting the other participant's history"
  );
  assert.ok(
    messaging.includes('export const clientAccountUid = (client = {}, fallback = "") =>\n  client?.authUid\n  || client?.accountUid\n  || client?.linkedUserId\n  || client?.userId\n  || client?.uid') &&
      rules.includes("conversationClientUidMatches(data.clientId, data.clientUid)") &&
      rules.includes("conversationProfessionalMatches(data.clientId, data.professionalUid)") &&
      rules.includes("data.participantUids.size() == 2"),
    "Conversation identities must match the linked client and assigned professional without widening membership"
  );
  assert.ok(
    rules.includes("match /conversations/{conversationId}") &&
      rules.includes("existsAfter(/databases/$(database)/documents/conversations/$(conversationId))") &&
      rules.includes("getAfter(/databases/$(database)/documents/conversations/$(conversationId)).data") &&
      rules.includes("validConversationCreate(conversationId, request.resource.data)") &&
      rules.includes('data.participantUids.size() == 2') &&
      rules.includes('data.readAtBy.keys().hasOnly([request.auth.uid])') &&
      rules.includes('newData.readAtBy.diff(oldData.readAtBy).affectedKeys().hasOnly([request.auth.uid])') &&
      rules.includes('request.resource.data.keys().hasOnly(["text", "senderUid", "createdAt", "createdAtIso", "type"])') &&
      rules.includes("request.resource.data.senderUid == request.auth.uid") &&
      rules.includes("allow update, delete: if false"),
    "Conversation access and immutable message authorship must be enforced by Firestore"
  );

  execFileSync(process.execPath, ["scripts/testMessagingEmailPolicy.cjs"], { cwd: root, stdio: "pipe" });
  const emailPreferenceCard = read("src/components/EmailNotificationPreferenceCard.jsx");
  const clientProfileRoute = read("backend/routes/clientProfile.js");
  const cloudFunctions = read("functions/index.js");
  assert.ok(
    emailPreferenceCard.includes('settings.email.messaging_label') &&
      emailPreferenceCard.includes('messagingEnabled') &&
      clientProfileRoute.includes('"emailPreferences.messaging"') &&
      cloudFunctions.includes("exports.onConversationMessageCreated") &&
      cloudFunctions.includes("messagingEmailEnabled") &&
      cloudFunctions.includes("claimMessagingEmail") &&
      cloudFunctions.includes("retry: true") &&
      cloudFunctions.includes("MESSAGING_EMAIL_MAX_ATTEMPTS = 3") &&
      cloudFunctions.includes("require('./lib/messagingEmailPolicy.cjs')") &&
      cloudFunctions.includes("emailSkipReason({messageAt,previousMessageAt,readAt:recipientReadAt,lastSentAt,now:nowMs})") &&
      cloudFunctions.includes("detail: senderName") &&
      !cloudFunctions.includes("detail: message.text"),
    "Messaging emails must be optional, deduplicated and avoid exposing message contents"
  );
  assert.ok(
    messaging.includes("[contact.id, contact]") &&
      read("src/components/ClientNutritionDailyJournal.jsx").includes('borderTopWidth="1px"') &&
      !read("src/components/ClientNutritionDailyJournal.jsx").includes("borderYWidth"),
    "Professionals with identical names must stay distinct and nutrition cards must use valid Chakra props"
  );
  execFileSync(process.execPath, ["scripts/testMessagingMultipleProfessionals.cjs"], { cwd: root, stdio: "pipe" });
});

check("latest program cards never force a cramped three-column layout", () => {
  const dashboard = read("src/components/CoachDashboard.jsx");
  assert.ok(
    dashboard.includes('columns={{ base: 1, lg: 2, "2xl": 1 }}') &&
      dashboard.includes('flexWrap="wrap"'),
    "The side widget must use one column and wrap its actions when space is constrained"
  );
});

check("slow loads and render failures never leave an empty application root", () => {
  const main = read("src/main.jsx");
  const index = read("index.html");
  const boundary = read("src/components/ui/AppErrorBoundary.jsx");

  assert.ok(
    main.includes("<AppErrorBoundary>") && main.includes("</AppErrorBoundary>"),
    "The complete application tree must remain protected by a recovery boundary"
  );
  assert.ok(
    index.includes('id="app-boot-shell"') && index.includes('role="status"'),
    "A visible loading shell must exist before JavaScript finishes loading"
  );
  assert.ok(
    boundary.includes("static getDerivedStateFromError") && boundary.includes("window.location.reload()"),
    "The recovery screen must catch render errors and offer a clean reload"
  );
});

check("geolocation respects permission renewal and never reuses a saved place", () => {
  const geolocation = read("src/hooks/useGeolocation.js");
  const routeAnalytics = read("src/components/RouteAnalyticsListener.jsx");

  assert.ok(
    geolocation.includes('GEO_PERMISSION_DECISION_KEY = "BYL_GEO_PERMISSION_DECISION_V1"') &&
      geolocation.includes('writeStoredGeoDecision("granted")') &&
      geolocation.includes('writeStoredGeoDecision("denied")'),
    "Geolocation consent decisions must survive page reloads"
  );
  // Permission behavior is exercised by testGeolocationSessionLifecycle below:
  // browser denial blocks requests, while an expired temporary grant waits for
  // explicit renewal. Do not tie this contract to the ternary's source spelling.
  assert.ok(
    geolocation.includes("const clearCachedGeo") &&
      geolocation.includes("maximumAge: 0") &&
      geolocation.includes('localSessionStorage.getItem(GEO_PAGE_LOAD_STORAGE_KEY) !== GEO_PAGE_LOAD_ID') &&
      geolocation.includes("navigator.geolocation.watchPosition"),
    "Every app opening must discard stale coordinates before acquiring a genuinely current position"
  );
  assert.ok(
    geolocation.includes("GEO_PAGE_LOAD_STORAGE_KEY") &&
      routeAnalytics.includes("pageLoadId !== GEO_PAGE_LOAD_ID"),
    "Analytics must only use coordinates captured during the current page load"
  );
  execFileSync(process.execPath, ["scripts/testGeolocationSessionLifecycle.mjs"], { cwd: root, encoding: "utf8" });
});

check("admin geo never presents a saved profile position as the current visit", () => {
  const adminGeo = read("src/pages/AdminGeo.jsx");
  const analyticsRoutes = read("backend/routes/analytics.js");

  assert.ok(
    !adminGeo.includes('event.lat != null ? event.lat : (typeof person?.location?.lat') &&
      !analyticsRoutes.includes('visit.lat != null ? visit.lat : (typeof person?.location?.lat') &&
      !analyticsRoutes.includes("normalizeLocation(data)"),
    "Missing event coordinates must remain missing instead of falling back to a profile"
  );
  assert.ok(
    adminGeo.includes('getVisitLocationDisplay(visit)') &&
      analyticsRoutes.includes("geolocated: lat != null && lng != null"),
    "The admin must clearly identify visits whose current location was unavailable"
  );
  assert.equal(getVisitLocationDisplay({ country: "UN", city: "unknown" }).label, "Position non disponible");
  assert.equal(getVisitLocationDisplay({ lat: 43.5, lng: 7 }).label, "43.5000, 7.0000");
  assert.ok(
    adminGeo.includes("function mergeCanonicalCities") &&
      adminGeo.includes("function mergeCanonicalPeriods") &&
      adminGeo.includes("`${safeCountry}-${slug(safeCity)}`") &&
      analyticsRoutes.includes("legacyGeoId"),
    "Legacy and current geo identifiers must merge into one city with one visitor list"
  );
});

check("admin geo preserves manual zoom through polling and popup loading", () => {
  execFileSync(process.execPath, ["scripts/testAdminGeoInteraction.mjs"], { cwd: root, encoding: "utf8" });
});

check("late GPS completes the original visit without a duplicate or lost position", () => {
  execFileSync(process.execPath, ["scripts/testGeoVisitTracking.mjs"], { cwd: root, encoding: "utf8" });
  execFileSync(process.execPath, ["scripts/testGeoVisitEnrichment.cjs"], { cwd: root, encoding: "utf8" });
});

check("authenticated geo visits wait for Firebase identity", () => {
  const analytics = read("src/utils/analytics.js");
  const routeAnalytics = read("src/components/RouteAnalyticsListener.jsx");

  assert.ok(
    analytics.includes("getAuthHeaders({ timeoutMs: 5000 })") &&
      analytics.includes('authError.code = "analytics-auth-not-ready"'),
    "A known user must never be downgraded to an anonymous analytics visit while auth restores"
  );
  assert.ok(
    routeAnalytics.includes('e?.code === "analytics-auth-not-ready"') &&
      routeAnalytics.includes("authRetryCountRef.current < 3"),
    "Geo tracking must retry a bounded number of times when Firebase identity is not ready"
  );
});

check("admin geo markers reveal the visitors connected from each area", () => {
  const adminGeo = read("src/pages/AdminGeo.jsx");
  const analyticsRoutes = read("backend/routes/analytics.js");

  assert.ok(
    adminGeo.includes("popupopen: () => { setOpenPointId(point.clusterId)") &&
      /!isMobileMap\s*&&\s*<Popup\b/.test(adminGeo) &&
      adminGeo.includes("openPointId === point.clusterId && renderPointDetails(point)"),
    "Desktop markers must open a popup with the selected area's details"
  );
  assert.ok(
    /click:\s*\(\)\s*=>\s*\{\s*if\s*\(isMobileMap\)\s*\{\s*setMobilePoint\(point\)/.test(adminGeo) &&
      adminGeo.includes("isMobileMap && mobilePoint &&") &&
      adminGeo.includes('aria-label="Détails des positions sélectionnées"') &&
      adminGeo.includes("renderPointDetails(mobilePoint, true)") &&
      adminGeo.includes('maxH={mobile ? "none" : "280px"}') &&
      adminGeo.includes('overflowY={mobile ? "visible" : "auto"}'),
    "Mobile markers must open readable details outside the map without a nested scroll limit"
  );
  assert.ok(
    adminGeo.includes("const renderPointDetails = (point, mobile = false)") &&
      adminGeo.includes("new Map(point.members.map") &&
      adminGeo.includes("[...people.values()].slice(0, peopleLimit).map") &&
      adminGeo.includes("visitorVisitHistory(recentVisitors, person)"),
    "Both layouts must list the selected area's people and their visit history"
  );
  assert.ok(
      adminGeo.includes("clusterGeoPoints(measuredPoints, visualClusterRadiusKm)") &&
      adminGeo.includes("visualClusterRadiusKm") &&
      adminGeo.includes('className="geo-cluster-count"') &&
      adminGeo.includes("mapRef.current?.fitBounds(point.members.map"),
    "Nearby positions must merge and low-zoom clusters must split when the admin zooms in"
  );
  assert.ok(
    adminGeo.includes('value={roleFilter}') &&
      adminGeo.includes('value={personSearch}') &&
      adminGeo.includes('value={mergeRadiusKm}') &&
      adminGeo.includes("focusCityOnMap(c)"),
    "Role, person and proximity filters must coexist with clickable city rows"
  );
  assert.ok(
    analyticsRoutes.includes('router.get("/admin/geo/:geoId/visitors"') &&
      analyticsRoutes.includes("requireAnalyticsAdmin") &&
      analyticsRoutes.includes("visitors_all") &&
      analyticsRoutes.includes('db.collectionGroup("visitors")') &&
      analyticsRoutes.includes("locationHistory"),
    "Visitor identities and their city-level history must be served by authenticated analytics endpoints"
  );
});

check("navigation preloads stay bounded and reuse warm page data", () => {
  const app = read("src/App.jsx");
  const dashboard = read("src/components/CoachDashboard.jsx");
  const clients = read("src/components/Clients.jsx");
  const programs = read("src/components/ProgramsPage.jsx");
  const pageCache = read("src/utils/pageDataCache.js");
  const clientMobileNav = read("src/components/ClientMobileNav.jsx");
  const coachMobileNav = read("src/components/CoachMobileNav.jsx");
  const clubMobileNav = read("src/components/ClubMobileNav.jsx");

  assert.ok(
    app.includes("const runNext = () =>") && app.includes("currentIndex += 1") && app.includes("staggerId"),
    "Background route chunks must be loaded progressively instead of in one CPU/network burst"
  );
  assert.ok(
    !app.includes("COACH_ROUTE_PRELOADS") && !app.includes("ADMIN_ROUTE_PRELOADS"),
    "Role detection must not eagerly preload every heavy route"
  );
  [clientMobileNav, coachMobileNav, clubMobileNav].forEach((source) => {
    assert.ok(
      !source.includes("warmVisibleRoutes"),
      "Mobile navigation must preload on user intent instead of compiling every tab at mount"
    );
  });
  assert.ok(
    dashboard.includes("`byl:programs-page:v1:${effectiveCoachUid}`") &&
      dashboard.includes("loadProgramBatches(source,effectiveCoachUid") && read("src/utils/coachListRows.js").includes("source.peek('bundle/'"),
    "Dashboard data must warm the next common coach pages"
  );
  assert.ok(
    clients.includes("initialClientsPageCache") && programs.includes("initialProgramsPageCache"),
    "Warm list pages must hydrate before their first loading paint"
  );
  assert.ok(
    pageCache.includes("DEFAULT_PAGE_DATA_STALE_TTL_MS") &&
      pageCache.includes("export function readPageDataCacheEntry") &&
      pageCache.includes("isStale: ageMs >= ttlMs"),
    "Expired page data must remain available instantly while the network refreshes it"
  );
  assert.ok(
    clients.includes("source.roots.current()") && clients.includes("readPageDataCacheEntry(clientsPageCacheKey") &&
      programs.includes("await restorePageDataCacheEntry") &&
      clients.includes("load.cache(") && programs.includes("load.cache(") &&
      !programs.includes("getDocsFromCache"),
    "Lists must restore full saved snapshots without duplicating the large Firestore program cache read"
  );
  assert.ok(
    dashboard.includes("warmDashboardDestination") &&
      dashboard.includes("partial: true") &&
      programs.includes("if (cached)") && programs.includes("load.ready("),
    "Dashboard destinations must warm their code and accept partial data without blocking"
  );
  assert.ok(
    clients.includes("!isMobileClientsLayout &&") &&
      clients.includes("isMobileClientsLayout &&") &&
      programs.includes("!isMobileProgramsLayout &&") &&
      programs.includes("isMobileProgramsLayout &&"),
    "Large responsive lists must render only the active layout instead of duplicating every row"
  );
});

check("coach dashboard paints cached clients before expensive enrichment", () => {
  execFileSync(process.execPath, ["scripts/testCoachDashboardLoading.mjs"], { cwd: root, stdio: "pipe" });
  const dashboard = read("src/components/CoachDashboard.jsx");
  assert.ok(
    dashboard.includes("readDashboardDataCache(cacheScope") &&
      dashboard.includes("buildQuickDashboardClients") &&
      dashboard.includes("partial: true") &&
      dashboard.includes("data.partial === true"),
    "The dashboard must hydrate a lightweight partial cache while refreshing it in the background"
  );
  assert.ok(
    /loadProgramBatches\(source,effectiveCoachUid,quickDashboardClients(?:,|\))/.test(dashboard) &&
      dashboard.includes("primaryClientSnapPromise.then") &&
      dashboard.includes("setLoadingData(false)"),
    "The first client query must release the loading state without waiting for every client detail"
  );
  assert.ok(
    dashboard.includes("const sessionSnapsPromise = source.calendar.read(") &&
      dashboard.includes("nutritionClientIdsKey") &&
      dashboard.includes("dashboardLoadSeqRef.current++"),
    "Dashboard work must stay bounded and nutrition must survive client detail updates"
  );
});

check("client profiles hydrate before their background refresh", () => {
  const clientView = read("src/components/ClientView.jsx");
  const clientNutrition = read("src/components/ClientNutritionSection.jsx");
  const clients = read("src/components/Clients.jsx");
  const dashboard = read("src/components/CoachDashboard.jsx");

  assert.ok(
    clientView.includes("location.state?.prefetchedProgrammes") &&
      clientView.includes("location.state?.prefetchedClient?.programmesAssignes") &&
      clientView.includes("getDocsFromCache(programmesRef)"),
    "Client profiles must paint prefetched or persisted programs before waiting for Firestore"
  );
  assert.ok(
    dashboard.includes("prefetchedProgrammes: programmesForCard") &&
      dashboard.includes("prefetchedNutritionAssessments: nutritionAssessmentsForCard") &&
      clients.includes("programmesAssignes:bundle.programs.docs.map") && clients.includes("prefetchedClient: clientForNavigation(c)"),
    "Coach entry points must pass already-loaded program and nutrition data into client profiles"
  );
  assert.ok(
    clientView.includes("const [sessSnap, notesSnap, resolvedName] = await Promise.all") &&
      clientView.includes("secondaryContentReady && programmeDetailsReady"),
    "Detailed histories must load concurrently without competing with the first profile paint"
  );
  assert.ok(
    clientNutrition.includes("nutritionAssessmentMemoryCache") &&
      clientNutrition.includes("hasPrefetchedAssessments"),
    "Nutrition summaries must reuse warm data instead of returning to a blocking loader"
  );
});

check("sport PDFs include localized exercise notes", () => {
  const programView = read("src/components/ProgramView.jsx");
  const autoPreview = read("src/components/AutoProgramPreview.jsx");
  const sportPdf = read("src/utils/sportProgramPdf.jsx");

  [programView, autoPreview].forEach((source) => {
    assert.ok(
      /notes:\s*getExerciseNoteLines\((resolved|performedExercise), pdfLang\)/.test(source) &&
        source.includes("notesLabel={L.notes}"),
      "Each sport PDF entry point must pass localized exercise notes to the PDF document"
    );
    assert.ok(
      source.includes("settleWithTimeout(preloadPdfImagesForAllSessions(), 8000, {})") &&
        source.includes("if (!blob) throw new Error(\"PDF generation timed out\")"),
      "PDF generation must fall back when a remote image hangs and must always release its loading state"
    );
  });
  assert.ok(
    sportPdf.includes("const notes = Array.isArray(exercise.notes)") &&
      sportPdf.includes("styles.notesBox"),
    "The shared sport PDF renderer must display exercise notes"
  );
  assert.ok(
    programView.includes("advancedSets: advanced.enabled") &&
      sportPdf.includes("const advancedSets = exercise?.advancedSets") &&
      sportPdf.includes("styles.advancedBox"),
    "Program PDFs must include the configured per-set values"
  );
});

check("session performance history freezes actual values per completed set", () => {
  const player = read("src/components/SessionPlayer.jsx");
  const comparator = read("src/components/SessionComparator.jsx");
  assert.ok(
    player.includes("function captureCurrentSetPerformance()") &&
      player.includes("const completedSetKey = captureCurrentSetPerformance()"),
    "A set must be captured when the effort ends"
  );
  assert.ok(
    player.includes("stageCurrentSetPerformance(field, value)") &&
      player.includes("performedSetsRef.current.values()") &&
      player.includes("seedFollowingSetPerformance(exIndex, currentSet, currentSet + 1)"),
    "Live values must feed completion snapshots and become the starting point of the next set"
  );
  assert.ok(
    player.includes("finalizeCurrentSetRestPerformance()") &&
      player.includes("activeRestPerformance"),
    "Actual rest time must be finalized and survive session resume"
  );
  ["fr", "en", "es", "de", "it", "ru", "ar"].forEach((lang) => {
    const common = JSON.parse(read(`src/i18n/locales/${lang}/common.json`));
    [
      "currentSessionHistory",
      "pendingSessionValidation",
      "inProgress",
      "completedSetsAppearHere",
      "pendingValidation",
      "setN",
      "setRecorded",
    ].forEach((key) => {
      assert.ok(common.sessionPlayer?.[key], `Missing session-in-progress translation ${lang}.${key}`);
    });
  });
  assert.ok(
    player.includes("performanceDraftsRef.current = new Map()") &&
      player.includes("clearSessionResumeState(sessionResumeStorageKey)") &&
      !player.includes("performanceDrafts: Array.from(performanceDraftsRef.current.values())"),
    "Leaving an unfinished session must discard its provisional performance values"
  );
  assert.ok(
    comparator.includes('"sessionsEffectuees"') &&
      comparator.includes("buildRunsFromCompletionRecords") &&
      comparator.includes("isValidatedExerciseCompletion(record)") &&
      comparator.includes("record?.exerciseSnapshots || []"),
    "Session comparison must read validated completion snapshots, even when no value was manually modified"
  );
});

check("session player resumes the latest recorded load when the plan has none", () => {
  const player = read("src/components/SessionPlayer.jsx");
  assert.ok(
    player.includes("function getLatestRecordedExerciseLoad(") &&
      player.includes("getLatestRecordedExerciseLoad(exercise, completionHistory)"),
    "The player must resolve the latest validated load for the current exercise"
  );
  assert.ok(
    player.includes("plannedLoad != null && plannedLoad > 0") &&
      player.includes('"Charge (kg)": latestLoad'),
    "A planned load must remain authoritative while an empty load falls back to history"
  );
});

check("dashboard resume keeps the exact unfinished player position", () => {
  const player = read("src/components/SessionPlayer.jsx");
  const dashboard = read("src/components/CoachDashboard.jsx");
  const resumeState = read("src/utils/sessionResume.js");
  assert.ok(
    player.includes("persistPlayerResumeSnapshot();") &&
      !player.includes("handleBeforeUnload = () => {\n      clearSessionResumeState"),
    "Leaving the player must keep its local resume checkpoint"
  );
  assert.ok(
    dashboard.includes("findLatestSessionResumeState({") &&
      dashboard.includes("_resumeExerciseIndex: Math.max(0, Number(latestLocalResume.resume.exerciseIndex) || 0)") &&
      dashboard.includes("_resumeSet: Math.max(1, Number(latestLocalResume.resume.currentSet) || 1)"),
    "The dashboard resume action must target the latest local session, exercise and set"
  );
  assert.ok(
    resumeState.includes("byl-session-player-resume") &&
      !dashboard.includes("discardStoredResume:") &&
      !dashboard.includes("clearProgramSessionResumeStates({") &&
      player.includes("resolveSessionAttempt("),
    "Starting from the dashboard must preserve attempts until the player checks confirmed completions"
  );
});

check("session completion confirms the workout and calendar before leaving", () => {
  const player = read("src/components/SessionPlayer.jsx");
  assert.ok(
    player.includes("deferSecondarySync: true") &&
      player.includes("secondarySyncPromise") &&
      player.includes("Promise.allSettled") &&
      player.includes("isLoading={completionSubmitting"),
    "The completion modal must confirm the workout and defer noncritical progression sync"
  );
  assert.ok(
    player.includes('if (!(await confirmCalendarCompletion({ ratingOverride: rating }))) return;') &&
      player.includes('if (!(await confirmCalendarCompletion({ ratingOverride: null, clearDifficulty: true }))) return;'),
    "Both completion actions must await calendar confirmation before leaving"
  );
  assert.ok(
    player.includes("if (!completionResult?.saved)") &&
      player.includes("showCompletionSaveError();"),
    "A failed critical save must keep the completion modal open"
  );
});

check("customer emails share the BoostYourLife visual system", () => {
  const app = read("src/App.jsx");
  const actionPage = read("src/pages/ActivateAccount.jsx");
  const brandedEmail = read("backend/utils/brandedEmail.js");
  const clientProfile = read("backend/routes/clientProfile.js");
  const payments = read("backend/routes/payments.js");
  const adminEmails = read("backend/routes/adminEmails.js");
  const clubs = read("backend/routes/clubs.js");
  const functionsIndex = read("functions/index.js");

  assert.ok(
    app.includes('path="/reset-password"') &&
      app.includes('path="/verify-email"') &&
      actionPage.includes("const RECOVERY_COPY") &&
      actionPage.includes("const EMAIL_VERIFICATION_COPY"),
    "Password recovery and email verification must use dedicated branded pages"
  );
  ["fr", "en", "es", "de", "it", "ru", "ar"].forEach((lang) => {
    assert.ok(
      brandedEmail.includes(`  ${lang}: {`) &&
        actionPage.includes(`  ${lang}: {`),
      `Password recovery email and page must include ${lang}`
    );
  });
  assert.ok(
    brandedEmail.includes("BoostYourLife.coach") &&
      brandedEmail.includes("background:#17213a") &&
      brandedEmail.includes("border-radius:20px"),
    "The shared backend email shell must preserve the approved brand design"
  );
  assert.ok(
    clientProfile.includes("sendBrandedPasswordReset") &&
      clientProfile.includes("sendBrandedEmailChangeVerification") &&
      payments.includes("sendBrandedPasswordReset") &&
      !clientProfile.includes("accounts:sendOobCode") &&
      !payments.includes("accounts:sendOobCode"),
    "Client and admin password resets must use the custom tracked SMTP flow"
  );
  assert.ok(
    adminEmails.includes("brandedEmailHtml") &&
      clubs.includes("brandedEmailHtml"),
    "Manual admin and nutrition emails must use the shared backend shell"
  );
  assert.ok(
    functionsIndex.includes("function buildBrandedEmailLayout") &&
      countMatches(functionsIndex, /buildBrandedEmailLayout\(\{/g) >= 5,
    "All automatic Cloud Function templates must use the common branded layout"
  );
  assert.ok(
    functionsIndex.includes("exports.onNutritionProgramAttached = onDocumentWritten(") &&
      functionsIndex.includes('document: "clients/{clientId}/nutrition_assessments/{assessmentId}"') &&
      functionsIndex.includes('claimLifecycleEmail(afterSnap.ref, "nutritionAssigned")'),
    "Nutrition sharing must retain its deployed, duplicate-safe email trigger"
  );
});

check("coach invitations and self-registration stay distinct", () => {
  const app = read("src/App.jsx");
  const activationPage = read("src/pages/ActivateAccount.jsx");
  const authContext = read("src/AuthContext.jsx");
  const clubsRoute = read("backend/routes/clubs.js");
  const clientProfile = read("backend/routes/clientProfile.js");
  const functionsIndex = read("functions/index.js");

  assert.ok(
    app.includes('path="/activate-account"') &&
      app.includes('accountActionPath === "/activate-account"') &&
      app.includes('!isSessionPlayerRoute && !isAccountActivationRoute'),
    "The account activation page must be public and excluded from normal navigation"
  );
  ["fr", "en", "es", "de", "it", "ru", "ar"].forEach((lang) => {
    assert.ok(
      clubsRoute.includes(`  ${lang}: {`) && activationPage.includes(`  ${lang}: {`),
      `Activation email and page copy must include ${lang}`
    );
  });
  assert.ok(
    clubsRoute.includes('accountCreationSource: "coach-created"') &&
      authContext.includes('accountCreationSource: "self-registration"'),
    "Coach-created invitations and direct registrations must keep distinct origins"
  );
  assert.ok(
    clubsRoute.includes("generateClientActivationLink") &&
      clubsRoute.includes('type: "accountActivation"') &&
      clubsRoute.includes('deliveryProvider: provider'),
    "Coach invitations must use the tracked custom activation flow"
  );
  assert.ok(
    clientProfile.includes('router.post("/activation-complete", requireFirebaseAuth') &&
      activationPage.includes('"sendWelcomeEmail"') &&
      functionsIndex.includes('claimLifecycleEmail(userRef, "welcome")'),
    "A completed activation must trigger the deduplicated welcome email"
  );
  assert.ok(
    authContext.includes("isRecentlyCreatedAccount") &&
      functionsIndex.includes('reason: "historical-account"') &&
      functionsIndex.includes("isRecentActivation"),
    "Historical accounts must never receive a first-login welcome email"
  );
  assert.ok(
    clientProfile.includes("scoreClientIdentityCandidate") &&
      clientProfile.includes("data.accountUid === auth.uid") &&
      authContext.includes('where("accountUid", "==", firebaseUser.uid)'),
    "Duplicate legacy client profiles must resolve to the account-linked profile"
  );
});

check("nutrition and sport client creation use coach-safe backend identity lookup", () => {
  const nutritionPrefill = read("src/utils/nutritionPrefill.js");
  const clientCreation = read("src/components/ClientCreation.jsx");

  assert.ok(
    nutritionPrefill.includes("/clubs/client-lookup?email=") &&
      nutritionPrefill.includes('apiFetch("/clubs/link-existing-client"') &&
      nutritionPrefill.indexOf("if (email) {") < nutritionPrefill.indexOf("findExistingClientByIdentity(profile, createdByUid)"),
    "Nutrition creation with an email must resolve identity through the authorized backend before any Firestore scan"
  );
  assert.ok(
    clientCreation.includes("/clubs/client-lookup?email=") &&
      clientCreation.includes('apiFetch("/clubs/clients"') &&
      clientCreation.includes('apiFetch("/clubs/link-existing-client"'),
    "Sport client creation must use the same authorized backend workflow"
  );
});

check("new self-registrations require a verified email before trial access", () => {
  const authContext = read("src/AuthContext.jsx");
  const register = read("src/pages/Register.jsx");
  const login = read("src/pages/Login.jsx");
  const verificationPage = read("src/pages/ActivateAccount.jsx");
  const adminDashboard = read("src/components/AdminDashboard.jsx");
  const adminUsersRoute = read("backend/routes/adminUsers.js");
  const rules = read("firestore.rules");

  assert.ok(
    authContext.includes('subscriptionStatus: "pending_verification"') &&
      authContext.includes("await sendEmailVerification(fbUser") &&
      authContext.includes("syncVerifiedEmailAccount"),
    "Email/password registration must defer the trial and send a verification link"
  );
  assert.ok(
    register.includes('navigate(`/verify-email?') &&
      login.includes("profile?.emailVerificationRequired") &&
      verificationPage.includes("const PENDING_EMAIL_COPY"),
    "Registration and login must route unverified users through the confirmation screen"
  );
  ["fr", "en", "es", "de", "it", "ru", "ar"].forEach((lang) => {
    assert.ok(
      verificationPage.includes(`  ${lang}: {`),
      `Email verification screen must include ${lang}`
    );
  });
  assert.ok(
    rules.includes("function verifiedEmail()") &&
      rules.includes("function canActivateVerifiedCoachTrial()") &&
      rules.includes('resource.data.subscriptionStatus == "pending_verification"'),
    "Firestore must verify the Auth email claim before activating a pending trial"
  );
  assert.ok(
    adminUsersRoute.includes('router.post("/email-verification-statuses"') &&
      adminDashboard.includes("getEmailVerificationBadge") &&
      adminDashboard.includes('return "E-mail non vérifié"'),
    "The admin must use Firebase Auth as the source of truth for email verification"
  );
});

check("contact form uses the shared API base", () => {
  const contact = read("src/pages/ContactPage.jsx");
  assert.ok(contact.includes('apiFetch("/contact"'), "Contact form must call /api/contact via apiFetch");
  assert.ok(!contact.includes('fetch(`${API_BASE}/contact`'), "Contact form still calls a raw /contact URL");
});

check("nutrition access respects packages, client sharing and assigned coaches", () => {
  const rules = read("firestore.rules");
  const app = read("src/App.jsx");
  const assessmentEditor = read("src/components/NutritionAssessmentEditor.jsx");
  const rationPage = read("src/components/NutritionRationPage.jsx");
  const foodSurvey = read("src/components/FoodSurvey.jsx");
  const menuPage = read("src/components/MenuJournalierFromRation.jsx");
  const clientShared = read("src/components/ClientNutritionSharedSection.jsx");
  const clientDashboard = read("src/components/Clientdashboard.jsx");
  const nutritionBlock = rules.match(/match \/nutrition_assessments\/\{document=\*\*\} \{[\s\S]*?\n\s{6}\}/)?.[0] || "";
  assert.ok(nutritionBlock.includes("allow create, update, delete"), "Nutrition write rules are missing");
  assert.ok(nutritionBlock.includes("hasNutritionAccess()"), "Nutrition writes must require nutrition access");
  assert.ok(nutritionBlock.includes("canAccessClient("), "Nutrition writes must be scoped to accessible clients");
  assert.ok(nutritionBlock.includes("clientShare.enabled == true"), "Clients must only read explicitly shared assessments");
  assert.ok(app.includes("if (!hasPlanModule(user, module))"), "Module routes must reject packages without the requested module");
  [assessmentEditor, rationPage, foodSurvey, menuPage].forEach((source) => {
    assert.ok(source.includes("hasPlanModule"), "Every coach nutrition editor must enforce the nutrition package");
  });
  assert.ok(
    clientShared.includes('where("clientShare.enabled", "==", true)') &&
      clientDashboard.includes('where("clientShare.enabled", "==", true)'),
    "Client assessment queries must only request shared documents"
  );
});

check("nutrition daily logs are client-owned and coach-readable", () => {
  const rules = read("firestore.rules");
  const block = rules.match(/match \/nutrition_daily_logs\/\{dateKey\} \{[\s\S]*?\n\s{6}\}/)?.[0] || "";
  assert.ok(block.includes("hasNutritionAccess()") && block.includes("canAccessClient("), "Daily nutrition logs must be visible to an assigned coach with nutrition access");
  assert.ok(block.includes("clientIsOwnProfile("), "Clients must be able to maintain their own daily log");
  assert.ok(block.includes("request.resource.data.dateKey == dateKey"), "Daily log writes must stay scoped to their date document");
});

check("nutrition feedback and coach history remain available without hiding assessments", () => {
  const rules = read("firestore.rules");
  const dashboard = read("src/components/CoachDashboard.jsx");
  const journal = read("src/components/ClientNutritionDailyJournal.jsx");
  const feedbackBlock = rules.match(/match \/nutrition_feedback\/\{document=\*\*\} \{[\s\S]*?\n\s{6}\}/)?.[0] || "";
  assert.ok(feedbackBlock.includes("hasNutritionAccess()") && feedbackBlock.includes("canAccessClient("), "Nutrition feedback must be readable by the assigned nutrition coach");
  assert.ok(feedbackBlock.includes('type == "client"') && feedbackBlock.includes('type == "coach"'), "Feedback authorship must be separated between client and coach");
  assert.ok(dashboard.includes('.catch(() => ({ docs: [] }))'), "A feedback read failure must not hide nutrition assessments");
  assert.ok(
    journal.includes("[historyRangeDays, setHistoryRangeDays] = useState(30)") &&
      journal.includes("<option value={7}>") &&
      journal.includes("<option value={30}>") &&
      journal.includes("<option value={90}>"),
    "Coach nutrition history must expose 7, 30 and 90 day periods"
  );
});

check("coach daily nutrition feedback is scoped, readable and acknowledged safely", () => {
  const rules = read("firestore.rules");
  const journal = read("src/components/ClientNutritionDailyJournal.jsx");
  const feedbackBlock = rules.match(/match \/nutrition_feedback\/\{document=\*\*\} \{[\s\S]*?\n\s{6}\}/)?.[0] || "";
  assert.ok(journal.includes("coach_daily__${dateKey}"), "Coach feedback must use one stable document per client day");
  assert.ok(journal.includes('type: "coach"') && journal.includes("clientReadAt: null"), "Sending a coach reply must make it unread for the client");
  assert.ok(journal.includes("summarizeNutritionWeek") && journal.includes("nutritionLogStatus"), "Both journals must expose weekly context and day status");
  assert.ok(
    feedbackBlock.includes('affectedKeys().hasOnly(["clientReadAt", "clientReadAtIso"])'),
    "Clients may only acknowledge coach feedback, not edit its content"
  );
  const clientShared = read("src/components/ClientNutritionSharedSection.jsx");
  assert.ok(
    clientShared.includes("unreadCoachFeedbackCount") && clientShared.includes("viewCoachFeedback"),
    "Unread coach feedback must be visible and actionable from the compact client nutrition card"
  );
});

check("stripe diagnostics are admin-only and do not expose key fragments", () => {
  const payments = read("backend/routes/payments.js");
  assert.ok(
    payments.includes('router.get("/_diag/stripe-key", requireAdminKey'),
    "Stripe key diagnostic route must require admin auth"
  );
  assert.ok(
    payments.includes('router.get("/_diag/echo", requireAdminKey'),
    "Diagnostic echo route must require admin auth"
  );
  const diagBlock = payments.match(/router\.get\("\/_diag\/stripe-key"[\s\S]*?\n\}\);/)?.[0] || "";
  assert.ok(!diagBlock.includes("slice("), "Stripe diagnostic must not expose key fragments");
});

check("program generation and client data access are scoped", () => {
  const programsRoute = read("backend/routes/programs.js");
  const rules = read("firestore.rules");
  const clientCreation = read("src/components/ClientCreation.jsx");
  const clientDashboard = read("src/components/Clientdashboard.jsx");
  const adminDashboard = read("src/components/AdminDashboard.jsx");

  assert.ok(
    programsRoute.includes('router.post("/generate", requireFirebaseAuth'),
    "Program generation must require Firebase authentication"
  );
  assert.ok(
    programsRoute.includes("resolveGenerationScope(req, clientIdFromBody, firebaseUid)") &&
      programsRoute.includes("consumeGenerationQuota(req.auth.uid)"),
    "Program generation must validate ownership and enforce a per-user quota"
  );
  assert.ok(
    !rules.includes("allow list: if isAdmin() || isCoach();"),
    "Coaches must not be able to list every user account"
  );
  assert.ok(
    clientCreation.includes("clubId: base.clubId || clubId || null") &&
      !clientCreation.includes("clubId: base.clubId || user?.clubId"),
    "Personal clients must not inherit a coach club implicitly"
  );
  assert.ok(
    clientDashboard.includes("watchDashboardPrograms(accessScope,collection") &&
      read("src/utils/clientProgramFeed.js").includes("entry.history=snap") && !clientDashboard.includes("sessionsEffectuees: [],"),
    "Client progress must use the shared per-program history without resetting confirmed counts"
  );
  assert.ok(
    adminDashboard.includes("const initialReads = {") &&
      adminDashboard.includes("setRefreshing(true)") &&
      adminDashboard.includes("Actualisation…"),
    "Admin data must load concurrently behind a visible progressive state"
  );
});

check("client account creation and identity resolution are fail-safe", () => {
  const clubsRoute = read("backend/routes/clubs.js");
  const clientProfileRoute = read("backend/routes/clientProfile.js");
  const clientCreation = read("src/components/ClientCreation.jsx");
  const nutritionPrefill = read("src/utils/nutritionPrefill.js");
  const clientResolver = read("src/utils/clientResolver.js");
  const clientView = read("src/components/ClientView.jsx");
  const clientDashboard = read("src/components/Clientdashboard.jsx");
  const adminClient = read("src/pages/AdminClient.jsx");
  const functionsIndex = read("functions/index.js");
  const authContext = read("src/AuthContext.jsx");
  const clientProfile = read("src/pages/ProfilePageClient.jsx");
  const paymentSuccess = read("src/pages/Success.jsx");
  const firestoreRules = read("firestore.rules");

  assert.ok(
    clubsRoute.includes('router.post("/clients", requireFirebaseAuth') &&
      clubsRoute.includes("if (!assertClientManager(req, res, requester)) return"),
    "Client creation must require an authenticated professional account"
  );
  assert.ok(
    clubsRoute.includes("await batch.commit()") &&
      clubsRoute.includes("await admin.auth().deleteUser(uid)") &&
      clubsRoute.includes("passwordSetupRequired: true"),
    "Auth and Firestore client creation must be atomic with rollback and password setup tracking"
  );
  assert.ok(
    clubsRoute.includes('router.get("/client-lookup", requireFirebaseAuth') &&
      clubsRoute.includes('router.post("/link-existing-client", requireFirebaseAuth'),
    "Client lookup and linking must remain authenticated"
  );
  assert.ok(
    clientCreation.includes('apiFetch("/clubs/clients"') &&
      !clientCreation.includes("createUserWithEmailAndPassword") &&
      !clientCreation.includes("sendPasswordResetEmail"),
    "Sport client creation must use the audited server endpoint"
  );
  assert.ok(
    nutritionPrefill.includes('apiFetch("/clubs/clients"') &&
      !nutritionPrefill.includes("createUserWithEmailAndPassword") &&
      !nutritionPrefill.includes("sendPasswordResetEmail"),
    "Nutrition client creation must use the same audited server endpoint"
  );
  assert.ok(
    clientProfileRoute.includes("resolvedBy: \"linkedClientId\"") &&
      clientProfileRoute.includes('error: "client-profile-ambiguous"'),
    "Client identity must prefer the explicit link and block ambiguous legacy emails"
  );
  assert.ok(
    functionsIndex.includes('throw new HttpsError("unauthenticated", "Authentification requise.")') &&
      functionsIndex.includes("const requester = await requireProfessionalCaller(request)") &&
      functionsIndex.includes("Accès professionnel actif requis."),
    "Legacy password setup callable must reject anonymous and non-professional callers"
  );
  assert.ok(
    authContext.includes("await syncAccountLanguage(data)") &&
      authContext.includes('localSessionStorage.setItem("i18nextLng", langCode)'),
    "The client account language must be applied immediately after login"
  );
  assert.ok(
    authContext.includes("const registrationBatch = writeBatch(db)") &&
      authContext.includes('doc(db, "clients", fbUser.uid)') &&
      authContext.includes("await deleteUser(createdUser)") &&
      authContext.includes("throw err"),
    "Public registration must atomically create the client profile, clean orphan Auth users and propagate failures"
  );
  assert.ok(
    clientProfile.includes('/client-profile/email-change-verification') &&
      clientProfile.includes("resolveClientSnapshotForUser") &&
      !clientProfile.includes("sendPasswordResetEmail") &&
      !clientProfile.includes("http://localhost:5173/login?from=email-change"),
    "Client email changes must be verified and legacy client profiles must use safe identity resolution"
  );
  assert.ok(
    clientResolver.includes("export function invalidateClientSnapshotForUser") &&
      clientResolver.includes("clientResolveCacheEpoch") &&
      clientProfile.includes("invalidateClientSnapshotForUser(user)") &&
      clientProfile.includes("await saveSelfClientProfile({db,runTransaction,doc,serverTimestamp") &&
      clientProfile.includes('throw new Error("client-profile-not-resolved")'),
    "Profile saves must atomically update both identities and invalidate stale snapshots"
  );
  const profileSaveStart = clientProfile.indexOf("const updateFirestoreDocs = async");
  const profileSaveEnd = clientProfile.indexOf("/* ---------- Submit", profileSaveStart);
  const profileSave = clientProfile.slice(profileSaveStart, profileSaveEnd);
  const commitAt = profileSave.indexOf("await saveSelfClientProfile(");
  assert.ok(
    profileSave.indexOf("invalidateClientSnapshotForUser(user)") < commitAt &&
      profileSave.lastIndexOf("invalidateClientSnapshotForUser(user)") > commitAt,
    "Profile cache invalidation must surround the confirmed transaction"
  );
  // Exercise the real save helper with isolated dependencies: distinct linked
  // IDs, both writes, conflicts, clear/zero and preservation of a newer email.
  execFileSync(process.execPath, [path.join(root, "scripts/testSelfClientProfileWrites.mjs")], {
    cwd: root, stdio: "pipe",
  });
  assert.match(clientDashboard, /import\s*\{\s*resolveVerifiedClient\s*\}\s*from\s*["']\.\.\/utils\/clientResolver["']/);
  assert.match(clientDashboard, /resolveVerifiedClient\(user,\s*["']ClientDashboard["']\)/);
  const verifiedClient = clientResolver.match(/export async function resolveVerifiedClient\b[\s\S]*?^\}/m)?.[0] ?? "";
  assert.match(verifiedClient, /resolveClientSnapshotForUser\(u,\s*\{[^}]*disableCache:\s*true\b/,
    "Client dashboard must bypass cached account-to-client resolution");
  assert.match(verifiedClient, /!dossier\?\.metadata\?\.fromCache && !dossier\?\.metadata\?\.hasPendingWrites\) return dossier;\s*const verified\s*=\s*await getDocFromServer\(dossier\.ref\);\s*return verified\.exists\(\) \? verified : null;/,
    "Cached or pending client snapshots must be verified on the server before loading progress");
  assert.ok(
    clientResolver.includes("export async function resolveClientSnapshotFromIdentifier") &&
      clientView.includes("resolveClientSnapshotFromIdentifier(clientId)") &&
      clientView.includes("replace: true") &&
      clientDashboard.includes("adminPreview = false") &&
      clientDashboard.includes("notifyPreviewReadOnly") &&
      clientDashboard.includes('aria-readonly={previewMode ? "true" : undefined}') &&
      clientDashboard.includes("Modifier le dossier") &&
      !clientDashboard.includes('pointerEvents={previewMode ? "none" : "auto"}') &&
      clientDashboard.includes("if (previewMode || !clientId") &&
      adminClient.includes("clientData?.id || userData?.linkedClientId || id"),
    "Coach views must canonicalize account UIDs to the linked client document before loading progress"
  );
  assert.ok(
    paymentSuccess.includes('apiFetch("/payments/finalize-session"') &&
      paymentSuccess.includes("classifyPaymentReturn") &&
      paymentSuccess.includes("state.destination") &&
      !paymentSuccess.includes('navigate("/auto-program-preview")'),
    "Program checkout must use the verified server delivery destination, not guess a client/program or claim unpaid success"
  );
  assert.ok(
    firestoreRules.includes("function safeSelfUserCreate") &&
      firestoreRules.includes('data.role in ["particulier", "coach"]') &&
      firestoreRules.includes('data.subscriptionStatus == "trialing"') &&
      firestoreRules.includes('duration.value(30, "d")'),
    "Self registration rules must reject admin roles, paid flags and unbounded trials"
  );
});

check("session completion is consistent across client views", () => {
  assert.equal(
    isSessionValidatedRecord({
      status: "validée",
      isPartial: false,
      pourcentageTermine: 35,
    }),
    true,
    "A session explicitly finished by the user must count below 90%"
  );
  assert.equal(
    isSessionValidatedRecord({
      status: "en_cours",
      isPartial: true,
      pourcentageTermine: 95,
    }),
    false,
    "Autosaved partial progress must not count as a completed session"
  );
  [
    "src/components/Clientdashboard.jsx",
    "src/pages/MyPrograms.jsx",
    "src/pages/StatisticsPageCoach.jsx",
  ].forEach((file) => {
    assert.ok(
      read(file).includes('from "../utils/sessionCompletion"') ||
        read(file).includes("from '../utils/sessionCompletion'"),
      `${file} must use the shared completion rule`
    );
  });
  const stats = read('src/pages/StatisticsPageClient.jsx');
  assert.ok(stats.includes('<ClientCurrentProgress') && stats.includes('<ClientJourneyHistory'), 'statistics delegates completion to shared history components');
  assert.ok(read('src/components/client/ClientCurrentProgress.jsx').includes('journeyProgress(program,records)'));
  assert.ok(read('src/components/client/ClientJourneyHistory.jsx').includes('journeyProgress(program,records)'));
  assert.ok(read('src/utils/clientJourney.js').includes('isSessionValidatedRecord(record)'));
});

check("cloud functions source has a single toDate helper", () => {
  const functionsIndex = read("functions/index.js");
  assert.equal(countMatches(functionsIndex, /function toDate\(/g), 1, "functions/index.js must define toDate once");
});

check("deferred dashboard widgets cannot crash the whole dashboard", () => {
  const dashboard = read("src/components/CoachDashboard.jsx");
  const calendar = read("src/components/dashboard/CoachDashboardCalendar.jsx");
  const calendarInterop = read("src/utils/reactBigCalendarDnd.js");
  const boundary = read("src/components/ui/DeferredWidgetBoundary.jsx");
  assert.ok(
    calendar.includes("resolveDragAndDropFactory(withDragAndDrop)") &&
      calendar.includes('import StableCalendar from "../calendar/StableCalendar"') &&
      calendar.includes("dragAndDropFactory ? dragAndDropFactory(StableCalendar) : StableCalendar") &&
      calendarInterop.includes("current.default") &&
      calendarInterop.includes('current["module.exports"]') &&
      calendarInterop.includes('typeof current === "function" ? current : null'),
    "The calendar addon must support Vite CommonJS interop and retain a safe fallback"
  );
  assert.ok(
    dashboard.includes("<DeferredWidgetBoundary") &&
      dashboard.includes('t("calendar.load_error"') &&
      boundary.includes("static getDerivedStateFromError()"),
    "Deferred widgets must be isolated behind an error boundary"
  );
});

check("recent-client progress only counts the displayed program", () => {
  const dashboard = read("src/components/CoachDashboard.jsx");
  assert.ok(dashboard.includes('currentCoachProgram(c, programmesForCard)'), 'card must resolve the current programme, not the last completed one');
  assert.ok(
    dashboard.includes("getProgramValidatedSessionCount(primaryProgramForCard)") &&
      dashboard.includes("getProgramActiveSessionTotal(primaryProgramForCard)"),
    "The progress numerator and denominator must come from the displayed program"
  );
  assert.ok(
    !dashboard.includes("nbTerminees += doneThisProg") &&
      !dashboard.includes("nbTotalSessions += nbTotalProg"),
    "Historical programs must not inflate the displayed program progress"
  );
});

check("security boundaries stay fail-closed", () => {
  const app = read("backend/app.js");
  const payments = read("backend/routes/payments.js");
  const adminEmails = read("backend/routes/adminEmails.js");
  const firestoreRules = read("firestore.rules");
  const storageRules = read("storage.rules");
  const indexHtml = read("index.html");
  const nginxHeaders = read("nginx/boostyourlife-security-headers.conf");

  assert.ok(app.includes("app.set('trust proxy', 'loopback')"), "The API must only trust the local reverse proxy");
  assert.ok(!app.includes("skip: (req) => req.path === '/api/health'"), "Health checks must remain rate limited");
  assert.ok(
    payments.includes("ADMIN GUARD — identité Firebase vérifiée") &&
      !payments.includes('req.headers["x-admin-key"]'),
    "Interactive billing administration must not accept a shared machine key"
  );
  assert.ok(
    !adminEmails.includes('req.headers["x-admin-key"]') && adminEmails.includes("getUserRole(decoded.uid)"),
    "Email administration must require a verified Firebase administrator"
  );
  [
    '"accountType"',
    '"isAdmin"',
    '"clubId"',
    '"subscriptionStatus"',
    '"hasActiveSubscription"',
    '"proAccess"',
  ].forEach((field) => assert.ok(firestoreRules.includes(field), `Protected user field missing: ${field}`));
  assert.ok(
    firestoreRules.includes("function clientSecurityFieldsUnchanged()") &&
      firestoreRules.includes("safeSelfClientCreate(clientId, data)"),
    "Clients must not be able to assign coaches or alter entitlement fields on their own record"
  );
  assert.ok(
    !storageRules.includes("match /{allPaths=**} {\n      allow read: if signedIn()"),
    "Storage must not grant every authenticated user a global read"
  );
  assert.ok(
    nginxHeaders.includes("Content-Security-Policy") && nginxHeaders.includes("Strict-Transport-Security"),
    "The production web server must have a reviewed security header include"
  );
  assert.ok(
    indexHtml.includes("'wasm-unsafe-eval'") && nginxHeaders.includes("'wasm-unsafe-eval'"),
    "The browser and production CSP must allow the WebAssembly PDF renderer"
  );
  assert.ok(
    indexHtml.includes("media-src") &&
      indexHtml.includes("https://storage.googleapis.com") &&
      nginxHeaders.includes("media-src") &&
      nginxHeaders.includes("https://storage.googleapis.com"),
    "Exercise images and videos must remain allowed by the security policy"
  );
});

check("admin email history is lazy and automatic sends are deduplicated", () => {
  const app = read("backend/app.js");
  const route = read("backend/routes/adminEmails.js");
  const clubsRoute = read("backend/routes/clubs.js");
  const paymentsRoute = read("backend/routes/payments.js");
  const clientProfileRoute = read("backend/routes/clientProfile.js");
  const tracking = read("backend/routes/emailTracking.js");
  const page = read("src/pages/AdminClient.jsx");
  const coachPage = read("src/pages/AdminCoach.jsx");
  const adminDashboard = read("src/components/AdminDashboard.jsx");
  const emailPanel = read("src/components/admin/AdminClientEmailPanel.jsx");
  const functionsIndex = read("functions/index.js");
  const authContext = read("src/AuthContext.jsx");

  assert.ok(app.includes("app.use('/api/admin-emails', adminEmailRoutes)"), "Admin email API must be mounted");
  assert.ok(app.includes("app.use('/api/email-tracking', emailTrackingRoutes)"), "Email open tracking must be mounted");
  assert.ok(route.includes('router.use(requireAdmin)'), "Admin email API must require admin access");
  assert.ok(route.includes('duplicate-email-blocked'), "Manual email API must block duplicate requests");
  [
    'router.post("/client/:id/preview"',
    'router.post("/client/:id/test"',
    'router.post("/client/:id/retry/:eventId"',
    'router.post("/client/:id/upcoming/:scheduleId/cancel"',
    'router.patch("/client/:id/delivery"',
    'router.patch("/client/:id/templates/:type"',
    'router.get("/upcoming"',
    'router.post("/upcoming/:scheduleId/cancel"',
  ].forEach((endpoint) => assert.ok(route.includes(endpoint), `Missing email management endpoint: ${endpoint}`));
  assert.ok(route.includes('retry-only-after-failure'), "Retry must only be allowed after a failed send");
  assert.ok(route.includes('test-email-must-not-be-client'), "Test sends must never target the client");
  assert.ok(route.includes('email_admin_audit'), "Admin email actions must be audited");
  assert.ok(route.includes('permanent-bounce'), "Permanent SMTP bounces must suspend delivery");
  assert.ok(
    page.includes('lazy(() => import("../components/admin/AdminClientEmailPanel"))'),
    "Email management must be split into a lazy chunk"
  );
  assert.ok(
    coachPage.includes('lazy(() => import("../components/admin/AdminClientEmailPanel"))') &&
      coachPage.includes('<AdminClientEmailPanel profileId={id} audience={emailAudience} onPasswordReset={sendResetPassword}'),
    "Coach and club-owner profiles must expose the shared email management panel"
  );
  assert.ok(
    adminDashboard.includes("E-mails du club") && adminDashboard.includes("?tab=emails"),
    "Club cards must provide direct access to the owner email panel"
  );
  const appSource = read("src/App.jsx");
  const globalEmailPage = read("src/pages/AdminEmails.jsx");
  assert.ok(appSource.includes('AdminEmails: () => import("./pages/AdminEmails.jsx")'), "Global admin email page must be lazy");
  assert.ok(globalEmailPage.includes("Ne pas envoyer"), "Global email planning must allow cancellation");
  assert.ok(
    globalEmailPage.includes("Éligible à partir du") &&
      globalEmailPage.includes("Traitement vers 09:00"),
    "Global email planning must explain the daily delivery window"
  );
  assert.ok(page.includes('lazyBehavior="keepMounted"'), "Admin tabs must preserve lazily loaded email state");
  assert.ok(functionsIndex.includes("async function claimLifecycleEmail"), "Automatic emails need an atomic claim");
  assert.ok(!tracking.includes("firstOpenedAt") && !tracking.includes("firebaseAdmin"), "Legacy email pixels must not record recipient activity");
  assert.ok(!functionsIndex.includes("withEmailTrackingPixel"), "Service notifications must not include open tracking");
  assert.ok(
    clubsRoute.includes('source: "client-update"') &&
      clubsRoute.includes('type: "accountActivation"') &&
      paymentsRoute.includes('source: "admin-password-reset"'),
    "Client activation and admin password reset emails must create history events"
  );
  assert.ok(
    clientProfileRoute.includes('router.post("/password-reset"') &&
      clientProfileRoute.includes("allowPasswordResetAttempt") &&
      authContext.includes("/client-profile/password-reset") &&
      !authContext.includes("sendPasswordResetEmail"),
    "Self-service password resets must use the rate-limited tracked backend flow"
  );
  assert.ok(
    route.includes('"passwordReset"') &&
      route.includes("passwordResetEmailSentAt") &&
      authContext.includes("queueWelcomeEmail"),
    "Legacy password reset markers and first-login welcome emails must appear in admin history"
  );
  assert.ok(emailPanel.includes('["welcome", "Bienvenue"'), "Welcome email must be listed in admin preferences");
  assert.ok(emailPanel.includes('send({ type: templateType, subject: templateSubject, message: templateMessage })'), "Template send must use the current edited content");
  assert.ok(emailPanel.includes('await onPasswordReset()') && page.includes('onPasswordReset={sendPasswordReset}'), "Email panel must expose the secure password-reset flow");
  execFileSync(process.execPath, ["scripts/testAdminTemplateSend.cjs"], { cwd: root, stdio: "pipe" });
  [
    "Prochains e-mails prévus",
    "Éligible à partir du",
    "Modèles d’e-mail",
    "Journal administrateur",
    "Échecs et rebonds",
    "Envoyer un test",
    "Restaurer l’origine",
  ].forEach((label) => assert.ok(emailPanel.includes(label), `Missing email UI control: ${label}`));
  assert.ok(
    functionsIndex.includes('claimLifecycleEmail(userRef, "welcome")'),
    "Welcome email must use the atomic duplicate guard"
  );
  assert.ok(
    functionsIndex.includes("hasLifecycleEmailCancellation(data, name)"),
    "Scheduled automatic emails must honor admin cancellations"
  );
  assert.ok(
    functionsIndex.includes("profile?.emailDelivery?.suspended === true"),
    "Automatic email sends must honor bounce suspension"
  );
  assert.ok(
    functionsIndex.includes("profile?.settings?.emailNotificationsEnabled === false"),
    "Automatic email sends must honor the account-wide notification preference"
  );
  assert.ok(
    functionsIndex.includes("if (!(await claimLifecycleEmail(programRef, kind, { field, date: program[field] }))) return false"),
    "Program lifecycle emails must claim delivery before SMTP"
  );
  assert.ok(
    functionsIndex.includes("function completedSessionIndex") &&
      functionsIndex.includes("readActiveWeeks(program) * sessionsPerWeek") &&
      functionsIndex.includes("if (index !== null) completed += 1") &&
      functionsIndex.includes("return completed"),
    "Program completion must count validated executions across every active week"
  );
  const completedSessionHelperSource = functionsIndex.match(
    /(function completedSessionIndex[\s\S]*?\n})\n\nasync function getCompletedSessionCount/
  )?.[1];
  assert.ok(completedSessionHelperSource, "Completed-session helper must remain testable");
  const completedSessionIndex = new Function(
    "safeTrim",
    `"use strict"; return (${completedSessionHelperSource});`
  )((value) => String(value || "").trim());
  assert.equal(
    completedSessionIndex(
      { status: "validée", isPartial: false, pourcentageTermine: 35, sessionIndex: 0 },
      3
    ),
    0,
    "Clicking Terminer la séance must validate the session even below 90%"
  );
  assert.equal(
    completedSessionIndex(
      { status: "en_cours", isPartial: true, pourcentageTermine: 95, sessionIndex: 0 },
      3
    ),
    null,
    "Partial progress must never validate a session"
  );
  assert.ok(
    functionsIndex.includes("const completedSessions = await getCompletedSessionCount(docSnap.ref, program)") &&
      functionsIndex.includes("completionEmailDueAt: admin.firestore.FieldValue.delete()"),
    "Scheduled completion emails must revalidate every session before sending"
  );
  const completionTriggerSource = functionsIndex.match(
    /exports\.onProgramSessionCompleted[\s\S]*?\/\* =======================================================================\n \* 7\)/
  )?.[0] || "";
  assert.ok(
    completionTriggerSource.includes("nextParisMorningEligibility()") &&
      completionTriggerSource.includes("completionEmailDueAt") &&
      !completionTriggerSource.includes("sendProgramLifecycleEmail({"),
    "Completing a program must queue its email for the next morning instead of sending immediately"
  );
  assert.ok(
    coachPage.includes("subscriptionAccessFor(userData, stripeInfo)") &&
      coachPage.includes('quotaFromMetadata(metadata, "clientLimit"') &&
      coachPage.includes('quotaFromMetadata(metadata, "proLimit"') &&
      coachPage.includes('"storageLimitGb"'),
    "Admin entitlement fields must start from the subscribed client, professional and storage quotas"
  );
});

check("email notifications can be disabled by clients, coaches and clubs", () => {
  const component = read("src/components/EmailNotificationPreferenceCard.jsx");
  const clientSettings = read("src/pages/SettingsPageClient.jsx");
  const coachSettings = read("src/pages/SettingsPageCoach.jsx");
  const clubSettings = read("src/pages/ClubDashboard.jsx");
  const adminEmails = read("backend/routes/adminEmails.js");

  const clientProfileApi = read("backend/routes/clientProfile.js");
  assert.ok(
    clientProfileApi.includes('update["emailPreferences.allAutomatic"] = req.body.enabled') &&
      clientProfileApi.includes('update["emailPreferences.messaging"] = req.body.messagingEnabled'),
    "Preference must control all automatic emails"
  );
  assert.ok(
    component.includes('apiFetch("/client-profile/email-preferences"'),
    "Preference changes must use the authenticated API"
  );
  assert.ok(component.includes("SAVE_TIMEOUT_MS"), "Preference changes must have a finite timeout");
  assert.ok(
    clientProfileApi.includes('router.put("/email-preferences", requireFirebaseAuth'),
    "The preference API must require Firebase authentication"
  );
  assert.ok(
    clientProfileApi.includes('router.get("/email-preferences", requireFirebaseAuth'),
    "The saved preference must be read from the authenticated API"
  );
  assert.ok(clientProfileApi.includes("const batch = db.batch()"), "Account and client preferences must be saved atomically");
  assert.ok(clientProfileApi.includes("findLinkedClient"), "The API must synchronize the linked CRM profile");
  assert.ok(clientSettings.includes("<EmailNotificationPreferenceCard"), "Client settings must expose the email toggle");
  assert.ok(coachSettings.includes("<EmailNotificationPreferenceCard"), "Coach settings must expose the email toggle");
  assert.ok(clubSettings.includes("<EmailNotificationPreferenceCard"), "Club settings must expose the email toggle");
  assert.ok(
    adminEmails.includes("profile.user?.settings?.emailNotificationsEnabled === false"),
    "Global admin planning must exclude opted-out accounts"
  );
});

check("nutrition workflow uses the requested default modes", () => {
  const ration = read("src/components/NutritionRationPage.jsx");
  const menu = read("src/components/MenuJournalierFromRation.jsx");
  const survey = read("src/components/FoodSurvey.jsx");

  assert.ok(ration.includes('const DEFAULT_RATION_MODE = "auto"'), "Ration must default to automatic mode");
  assert.ok(
    ration.includes("const modeFromDoc = explicitMode || DEFAULT_RATION_MODE"),
    "Ration must keep an explicitly saved mode"
  );
  assert.ok(menu.includes("const DEFAULT_MENU_TAB = 1"), "Menu must default to the automatic tab");
  assert.ok(
    menu.includes("else setActiveTab(DEFAULT_MENU_TAB)"),
    "Menu fallback must not inherit the ration construction mode"
  );
  assert.ok(
    survey.includes('const DEFAULT_FOOD_SURVEY_MODE = "excel"'),
    "Food survey must default to simplified mode"
  );
  assert.ok(
    survey.includes('["excel", "ciqual"].includes(fs?.mode)'),
    "Food survey must keep a valid explicitly saved mode"
  );
});

check("program active weeks are editable and included in private drafts", () => {
  const builder = read("src/components/ProgramBuilder.jsx");
  const durationUtils = read("src/utils/programDuration.js");
  const weekProgressConsumers = [
    read("src/components/Clientdashboard.jsx"),
    read("src/components/ClientView.jsx"),
    read("src/components/CoachDashboard.jsx"),
    read("src/pages/MyPrograms.jsx"),
  ];
  assert.ok(
    builder.includes("const [programActiveWeeksInput, setProgramActiveWeeksInput]") &&
      builder.includes('if (rawValue === "") return'),
    "The active-weeks input must allow clearing and replacing the current value"
  );
  assert.ok(
    builder.includes("const serverDraft = useProgramDraft(") &&
      builder.includes("hasModifications||activeWeeksDirty") &&
      builder.includes("durationWeeks: sanitizeActiveWeeks(programActiveWeeks)"),
    "Active weeks must be autosaved as a private draft and published only by an explicit confirmed save"
  );
  assert.ok(
    builder.includes("return useMemo(() =>") &&
      builder.includes("[clientId, id, programId, programIdState]"),
    "The program document reference must stay stable between renders"
  );
  assert.ok(
    builder.includes("const PROGRAM_SAVE_TIMEOUT_MS = 5000") &&
      builder.includes("saveWithTimeout("),
    "Program saves must stop loading after a finite timeout"
  );
  assert.ok(
    builder.includes("!hasModifications && !activeWeeksDirty") &&
      builder.includes("Aucune nouvelle modification à enregistrer."),
    "Already-saved programs must not rewrite the full document"
  );
  assert.ok(
    durationUtils.includes("Math.ceil(validatedCount / sessionsPerWeek)") &&
      weekProgressConsumers.every((source) => source.includes("formatProgramWeekProgress")),
    "Every client, coach and admin program view must share the current-week calculation"
  );
});

check("client search ignores accents", () => {
  const clients = read("src/components/Clients.jsx");
  assert.ok(clients.includes('clientListPage(clientsForDisplay, searchQuery, page)'));
  const rows = [{ id: 'accented', prenom: 'Élodie', nom: 'Noël' },
    { id: 'plain', prenom: 'Elodie', nom: 'Noel' },
    { id: 'other', prenom: 'Alice', nom: 'Martin' }];
  for (const query of ['elodie noel', 'ÉLODIE NOËL']) {
    assert.deepEqual(clientListPage(rows, query, 0).rows.map(row => row.id).sort(), ['accented', 'plain']);
  }
});

check("coach session planning is atomic, bounded and duplicate-safe", () => {
  const app = read("backend/app.js");
  const route = read("backend/routes/coachSessions.js");
  const dashboard = read("src/components/CoachDashboard.jsx");
  const navbar = read("src/components/Navbar.jsx");

  assert.ok(
    app.includes("app.use('/api/coach-sessions', coachSessionRoutes)"),
    "Coach session API must be mounted"
  );
  assert.ok(
    route.includes("router.post(\"/\", requireFirebaseAuth"),
    "Coach session creation must require Firebase authentication"
  );
  assert.ok(route.includes("db.runTransaction"), "Session and calendar writes must be atomic");
  assert.ok(route.includes("crypto.createHash(\"sha256\")"), "Session retries must use a stable duplicate key");
  assert.ok(
    route.includes("transaction.create(sessionRef") && route.includes("transaction.create(calendarRef"),
    "Session and calendar documents must be created in the same transaction"
  );
  assert.ok(
    dashboard.includes('apiFetch("/coach-sessions"'),
    "The dashboard add button must use the authenticated session API"
  );
  assert.ok(dashboard.includes("sessionCreateSaving"), "The add button must expose a saving state");
  assert.ok(dashboard.includes("controller.abort()"), "Session creation must have a finite timeout");
  assert.ok(
    dashboard.includes("const sessionSnapsPromise = source.calendar.read("),
    "Cached dashboard returns must revalidate session widgets in the background"
  );
  assert.ok(
    dashboard.includes("if (isLatestLoad()) setLoadingData(false);") &&
      dashboard.includes('markDashboardTiming("coreCache", "ready"') &&
      !dashboard.includes("if (!cachedDashboardEntry.isStale)"),
    "A snapshot must display immediately and still revalidate cross-device changes"
  );
  assert.ok(
    dashboard.includes("const sessionSnaps = await sessionSnapsPromise"),
    "Cached session refreshes must rebuild dashboard calendar events"
  );
  assert.ok(
    dashboard.includes('coachEventAppearance(event).backgroundColor') &&
      read('src/utils/calendarEventAppearance.mjs').includes('calendarEventAppearance(event, undefined, now, coachEventColors[coachEventCategory(event)])'),
    "Calendar sessions must use shared coach colors and validation markers"
  );
  execFileSync(process.execPath, ["scripts/testCalendarEventAppearance.mjs"], { cwd: root, stdio: "pipe" });
  assert.ok(
    dashboard.includes("difficultyRating: getSessionDifficultyRating(s)") &&
      dashboard.includes("difficultyRating: match.difficultyRating ?? null"),
    "Full refreshes must rebuild difficulty colors from root and completed sessions"
  );
  assert.ok(
    dashboard.includes("setSessions(previous => [") &&
      dashboard.includes('(event._kind !== "planned" || event.clubAppointmentId)') &&
      dashboard.includes('!quickEvents.some(fresh => fresh.id === event.id || isStrictSameSession(fresh, event))'),
    "Fresh planning must preserve independent club appointments and completed history without duplicates"
  );
  assert.ok(
    dashboard.includes("const backgroundRefresh = silent || hasCachedDashboardData") &&
      dashboard.includes('t("dashboard.refresh_failed"'),
    "The saved snapshot must remain visible through partial reads and refresh failures"
  );
  assert.ok(
    dashboard.includes("const reviveDashboardPayload") &&
      dashboard.includes("const data = reviveDashboardPayload(payload.data)"),
    "In-memory dashboard cache dates must be revived before weekly widgets consume them"
  );
  assert.ok(
    navbar.includes('nav("nav.new_appointment", "Nouveau rendez-vous")') &&
      navbar.includes("`${ROUTES.coachDashboard}?quickAction=plan`"),
    "The desktop New menu must expose appointment planning"
  );
  assert.ok(
    dashboard.includes("{...shortcutPrimaryButtonProps}") &&
      dashboard.includes('t("dashboard.add_session", "Ajouter une séance")') &&
      dashboard.includes("addSessionModal.onOpen()"),
    "Session planning must remain the primary dashboard shortcut"
  );
  assert.ok(
    dashboard.includes("const resolveCoachAccessContext") &&
      dashboard.includes('getProPlanAccess(') &&
      dashboard.includes('isClubAccount ? "club" : "complete"'),
    "Admin coach preview must resolve active trial modules like a real coach login"
  );
  assert.ok(
    dashboard.includes("{hasNutritionCalendarAccess && (") &&
      dashboard.includes('t("nav.new_nutrition_followup", "Nouveau suivi diététique")') &&
      dashboard.includes('navigate(withAdminCoach("/nutrition-coach?new=1"))') &&
      dashboard.includes('t("auto.CoachDashboard.faire_une_ration", "Faire une ration")') &&
      dashboard.includes("onAdd={rationShortcutModal.onOpen}") &&
      dashboard.includes('openNutritionAppointmentForClient("")') &&
      dashboard.includes(
        "`/clients/${entry.clientId}/nutrition/${entry.assessmentId}/ration`"
      ),
    "Nutrition-only dashboards must expose creation, ration and appointment planning as distinct actions"
  );
  assert.ok(
    dashboard.includes('params.get("adminPlan")') &&
      dashboard.includes('["sport", "nutrition", "complete"].includes(requestedAdminPlan)') &&
      dashboard.includes("&adminPlan=") &&
      dashboard.includes('role: "coach"'),
    "Admin plan previews must be explicit, bounded and preserved during navigation"
  );
  assert.ok(
    dashboard.includes("const isNutritionOnlyPatient = Boolean(nutritionRow && !hasSportProgram)") &&
      dashboard.includes('t("nutritionCoach.openAssessment", "Ouvrir le bilan")') &&
      dashboard.includes('t("dashboard.plan_nutrition_appointment", "Planifier un suivi")'),
    "Nutrition-only patient cards must replace sport session actions with nutrition actions"
  );
});

check("legal pages are complete and dated", () => {
  [
    "src/pages/PrivacyPolicyPage.jsx",
    "src/pages/TermsOfServicePage.jsx",
    "src/pages/SalesPolicyPage.jsx",
  ].forEach((file) => {
    const page = read(file);
    assert.ok(!page.includes("le reste des sections"), `${file} still contains placeholder copy`);
  });
  const copy = read("src/pages/legalPageCopy.js");
  assert.ok(copy.includes("20 novembre 2026"), "Legal copy must show the current update date");
  assert.ok(getLegalPageCopy("fr", "legal").contactEmail === "contact@boostyourlife.coach", "Legal copy must expose the legal contact email");
  assert.ok(JSON.stringify(getLegalPageCopy("fr", "legal")).includes("18 place des Arcades, 06250 Mougins, France"), "Legal copy must expose the current business address");
  const renderer = read("src/pages/LegalDocumentPage.jsx");
  assert.ok(!renderer.includes("companyAddress"), "Legal address must not be rendered in every legal page footer");
  ["fr", "en", "it", "es", "de", "ru", "ar"].forEach((lng) => {
    assert.ok(copy.includes(`${lng},`) || copy.includes(`${lng} }`) || copy.includes(`${lng}:`), `Legal copy must include ${lng}`);
  });
  ["en", "it", "es", "de", "ru", "ar"].forEach((lng) => {
    const legal = JSON.stringify([
      getLegalPageCopy(lng, "privacy"),
      getLegalPageCopy(lng, "terms"),
      getLegalPageCopy(lng, "sales"),
    ]);
    [
      "Conditions générales d'utilisation",
      "Les présentes conditions encadrent",
      "Présentation du service",
      "Création de compte",
      "Vendeur et contact",
      "Offres et prix",
      "La commande devient effective",
      "Les paiements sont traités",
      "Données collectées",
    ].forEach((marker) => {
      assert.ok(!legal.includes(marker), `Legal pages for ${lng} still contain French marker: ${marker}`);
    });
  });
});

check("footer navigation preserves the selected language", () => {
  const i18nConfig = read("src/i18n/index.js");
  const footer = read("src/components/Footer.jsx");
  const routeSync = read("src/components/LanguageRouteSync.jsx");
  const seoLanding = read("src/pages/SeoLandingPage.jsx");

  assert.ok(
    i18nConfig.includes('order: ["querystring", "localStorage", "path", "navigator", "htmlTag"]'),
    "i18n detection must prefer query string and stored language before path detection"
  );
  assert.ok(footer.includes('as={RouterLink}'), "Footer links must use React Router navigation");
  assert.ok(footer.includes("hrefFor(link.href)"), "Footer links must preserve the active language in URLs");
  assert.ok(routeSync.includes('localStorage.getItem(STORAGE_KEY)'), "Route sync must reuse the stored language");
  assert.ok(
    seoLanding.includes("RESOURCE_TRANSLATIONS[base]?.[slug]"),
    "SEO footer landing pages must use localized resource translations before falling back"
  );
  for (const lng of resourceTranslationLanguages) {
    assert.ok(seoLanding.includes(`  ${lng}: {`), `SEO footer landing pages must include ${lng} translations`);
    for (const slug of resourceSlugs) {
      assert.ok(
        new RegExp(`\\b${lng}: \\{[\\s\\S]*?"${slug}"`).test(seoLanding),
        `SEO footer landing pages must include ${lng} translation for ${slug}`
      );
    }
  }
});

check("coach trials persist sport and nutrition entitlements", () => {
  const authContext = read("src/AuthContext.jsx");
  const startTrial = authContext.slice(
    authContext.indexOf("const startCoachTrialIfNeeded"),
    authContext.indexOf("// Reset password")
  );

  assert.ok(
    startTrial.includes("const selectedAccess = FULL_PRO_TRIAL_ACCESS") &&
      startTrial.includes("modules: selectedAccess.modules") &&
      startTrial.includes("proAccess: selectedAccess"),
    "Starting a coach trial must persist the complete sport and nutrition access"
  );
});

check("every active coach trial can open every nutrition workflow", () => {
  const activeTrial = {
    role: "coach",
    subscriptionStatus: "trialing",
    trialEndsAt: new Date(Date.now() + 60_000),
    manualEntitlements: true,
    modules: ["sport"],
    packageKey: "sport",
  };
  const expiredTrial = {
    ...activeTrial,
    trialEndsAt: new Date(Date.now() - 60_000),
  };
  const app = read("src/App.jsx");

  assert.equal(isActiveCoachTrial(activeTrial), true, "The active trial must be recognized");
  assert.equal(hasPlanModule(activeTrial, "nutrition"), true, "An active trial must include Nutrition even when old manual entitlements are incomplete");
  assert.equal(hasPlanModule(activeTrial, "sport"), true, "An active trial must include Coach/Sport");
  assert.equal(isActiveCoachTrial(expiredTrial), false, "An expired trial must stay closed");
  [
    'path="/nutrition-coach"',
    'path="/clients/:clientId/nutrition-journal"',
    'path="/clients/:clientId/nutrition/:assessmentId"',
    'path="/clients/:clientId/nutrition/:assessmentId/food-survey"',
    'path="/clients/:clientId/nutrition/:assessmentId/ration"',
    'path="/clients/:clientId/nutrition/:assessmentId/menu"',
  ].forEach((route) => {
    const routeIndex = app.indexOf(route);
    assert.ok(routeIndex >= 0, `${route} must exist`);
    assert.ok(
      app.slice(routeIndex, routeIndex + 260).includes('<ModuleRoute module="nutrition">'),
      `${route} must use the shared Nutrition access guard`
    );
  });
});

check("guided tutorials match the current screens and keep targets bright", () => {
  const tutorial = read("src/components/GuidedTutorial.jsx");
  const currentScreens = [
    read("src/components/CoachDashboard.jsx"),
    read("src/components/ProgramsPage.jsx"),
    read("src/components/Clientdashboard.jsx"),
    read("src/pages/MyPrograms.jsx"),
    read("src/pages/ClientNutritionPage.jsx"),
    read("src/components/ClientNutritionSharedSection.jsx"),
    read("src/components/ClientNutritionDailyJournal.jsx"),
    read("src/pages/StatisticsPageCoach.jsx"),
    read("src/pages/StatisticsPageClient.jsx"),
    read("src/pages/ProfilePageCoach.jsx"),
    read("src/pages/ProfilePageClient.jsx"),
    read("src/pages/SettingsPageCoach.jsx"),
    read("src/pages/SettingsPageClient.jsx"),
    read("src/components/TutorialSettingsPanel.jsx"),
  ].join("\n");
  [
    "coach-today",
    "coach-upcoming-summary",
    "coach-copilot",
    "coach-radar",
    "programs-search",
    "client-programs-card",
    "client-premium-card",
    "client-upcoming-card",
    "client-calendar",
    "client-programs-summary",
    "client-programs-empty",
    "client-programs-list",
    "client-nutrition-journal",
    "client-nutrition-summary",
    "client-nutrition-tabs",
    "client-nutrition-empty",
    "client-stats-kpis",
    "client-stats-comparison",
    "client-stats-measures",
    "client-profile-summary",
    "client-profile-form",
    "settings-summary",
    "tutorial-settings",
    "settings-security",
  ].forEach((target) => {
    assert.ok(
      tutorial.includes(`[data-tour='${target}']`) &&
        (currentScreens.includes(`data-tour="${target}"`) ||
          (target === "coach-today" &&
            /return renderPriorityCard\(\{\s*"data-tour": "coach-today"/.test(currentScreens) &&
            /const renderPriorityCard = \(\{[^}]*\.\.\.props\s*\}\) => \(\s*<Box\s+\{\.\.\.props\}/.test(currentScreens))),
      `Tutorial target ${target} must exist on its current screen`
    );
  });
  assert.ok(
    !tutorial.includes("[data-tour='coach-shortcuts']") &&
      !tutorial.includes("[data-tour='coach-upcoming']") &&
      tutorial.includes("Math.min(window.innerHeight - 12, rect.bottom)") &&
      tutorial.includes('bg="transparent"') &&
      tutorial.includes("attempts < 12") &&
      tutorial.includes("setMissingSelectors"),
    "Tutorial spotlights must retry lazy targets, fit the viewport and leave the selected area unobscured"
  );
});

check("action loading preserves write confirmation and client synchronization", () => {
  const builder = read("src/components/ProgramBuilder.jsx");
  const dashboard = read("src/components/CoachDashboard.jsx");
  const nutrition = read("src/components/NutritionQuickCreateModal.jsx");
  assert.match(builder, /if \(savingRef.current\) return;/);
  assert.match(builder, /if \(localEditTimeRef.current !== savedEditTime\) return;/);
  assert.equal((builder.match(/localEditTimeRef.current !== savedEditTime/g) || []).length, 2);
  assert.match(builder, /localEditTimeRef.current !== created.editVersion/);
  assert.match(builder, /createProgramCreationOperation/);
  assert.equal((builder.match(/await syncSavedProgram\(programId\)/g) || []).length, 2, 'only explicit publication synchronizes assigned programs');
  assert.ok(!builder.includes('}, 1200)') && !builder.includes('}, 500)'), 'no artificial navigation delay after confirmed save');
  assert.match(dashboard, /source\.purge\(clientId\)/);
  assert.match(dashboard, /return fetchData\(\{silent:true\}\)/);
  assert.match(dashboard, /mergeConfirmedCalendarEvents\(previous, results.map/);
  assert.match(nutrition, /if \(!hasEmail && !await ensureClientCapacity\(\)\)/);
  assert.match(nutrition, /error\?\.data\?\.error === 'client-limit-reached'/);
  for (const file of ['ProgramView', 'AutoProgramPreview']) {
    const source = read(`src/components/${file}.jsx`);
    assert.match(source, /useProgrammeDocument\(\{/);
    assert.ok(!source.includes('await readProgramme('));
    assert.match(source, /const canEdit = Boolean\(progRef\)/);
  }
});

let passed = 0;
for (const item of checks) {
  try {
    item.fn();
    passed += 1;
    console.log(`ok - ${item.name}`);
  } catch (error) {
    console.error(`not ok - ${item.name}`);
    console.error(error?.message || error);
    process.exitCode = 1;
    break;
  }
}

if (!process.exitCode) {
  console.log(`Smoke tests OK: ${passed} critical checks passed.`);
}
