import Select from "./nutrition/NutritionSelect";
import AppLoading from "./ui/AppLoading";
import { nutritionVigilanceItems, nutritionDecimalDraft } from "../utils/nutritionInputPresentation";
import { canonicalSharedClientFields, overlaySharedClientForm, sharedClientFieldsFromNutritionForm, NUTRITION_SHARED_PATHS } from "../utils/sharedClientFields";
import { saveSharedClientFields } from "../utils/saveSharedClientFields";
import { sharedClientMessage } from "../i18n/sharedClientFields";
import { hydrationReference } from "../utils/nutritionHydration";
import { useNavigationSave } from "../hooks/useNavigationSave";
// src/components/NutritionAssessmentEditor.jsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Heading,
  Text,
  SimpleGrid,
  FormControl,
  FormLabel,
  Input,
  HStack,
  Stack,
  Textarea,
  Button,
  useToast,
  Tag,
  TagLabel,
  TagCloseButton,
  Wrap,
  WrapItem,
  Badge,
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverBody,
  List,
  ListItem,
  InputGroup,
  InputRightElement,
  IconButton,
  useOutsideClick,
  useColorModeValue,
  usePrefersReducedMotion,
} from "@chakra-ui/react";
import { ChevronDownIcon } from "@chakra-ui/icons";
import { useParams, useNavigate } from "react-router-dom";
import {
  doc,
  onSnapshot,
  writeBatch,
  serverTimestamp,
  getDocs,
  collection,
  query,
  orderBy,
  limit,
} from "firebase/firestore";
import { db } from "../firebaseConfig";
import { apiFetch } from "../utils/api";
import { computeBMI, toNumber } from "../utils/nutritionPrefill";
import { useAuth } from "../AuthContext.jsx";
import { useNutritionTheme } from "../styles/nutritionTheme";
import NutritionWorkflowBar from "./nutrition/NutritionWorkflowBar.jsx";
import PageBackButton from "./ui/PageBackButton.jsx";
import i18n from "../i18n/index";
import { navigateWithDomFallback } from "../utils/navigationFallback";
import { hasPlanModule } from "../utils/proPlanAccess";

/* ------------------------ Units helpers ------------------------ */
const round1 = (n) => (Number.isFinite(n) ? Math.round(n * 10) / 10 : n);
const round2 = (n) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : n);

const KG_PER_LB = 0.45359237;
const CM_PER_FT = 30.48;
const IN_PER_FT = 12;

const kgToLbs = (kg) => (Number.isFinite(kg) ? kg / KG_PER_LB : null);
const lbsToKg = (lbs) => (Number.isFinite(lbs) ? lbs * KG_PER_LB : null);

const cmToFt = (cm) => (Number.isFinite(cm) ? cm / CM_PER_FT : null);
const ftToCm = (ft) => (Number.isFinite(ft) ? ft * CM_PER_FT : null);
const decimalFtToParts = (ft) => {
  if (!Number.isFinite(ft)) return { feet: "", inches: "" };
  const totalInches = Math.max(0, Math.round(ft * IN_PER_FT));
  return { feet: Math.floor(totalInches / IN_PER_FT), inches: totalInches % IN_PER_FT };
};
const feetInchesToFt = (feet, inches) => {
  const safeFeet = Number.isFinite(feet) ? feet : 0;
  const safeInches = Number.isFinite(inches) ? inches : 0;
  return safeFeet + safeInches / IN_PER_FT;
};

const heightToCm = (taille) => {
  const v = toNumber(taille?.value);
  const u = taille?.unit || "cm";
  if (!Number.isFinite(v)) return null;
  if (u === "cm") return v;
  if (u === "ft") return ftToCm(v);
  if (u === "in") return v * 2.54;
  return v;
};

const weightToKg = (poids) => {
  const v = toNumber(poids?.value);
  const u = poids?.unit || "kg";
  if (!Number.isFinite(v)) return null;
  if (u === "kg") return v;
  if (u === "lbs") return lbsToKg(v);
  return v;
};





/* ------------------------ Options ------------------------ */
const OBJECTIFS = [
  "Rééquilibrage alimentaire",
  "Perte de poids",
  "Prise de masse",
  "Femme enceinte (1er trimestre)",
  "Femme enceinte (2ème trimestre)",
  "Femme enceinte (3ème trimestre)",
  "Femme allaitante",
];

const OBJECTIF_LABEL_KEYS = {
  "Rééquilibrage alimentaire": "reequilibrage_alimentaire",
  "Perte de poids": "perte_de_poids",
  "Prise de masse": "prise_de_masse",
  "Femme enceinte (1er trimestre)": "femme_enceinte_1er_trimestre",
  "Femme enceinte (2ème trimestre)": "femme_enceinte_2eme_trimestre",
  "Femme enceinte (3ème trimestre)": "femme_enceinte_3eme_trimestre",
  "Femme allaitante": "femme_allaitante",
};

const objectiveDisplayLabel = (objective = "") => {
  const key = OBJECTIF_LABEL_KEYS[objective];
  return key ? i18n.t(`auto.nutritionObjectives.${key}`, objective) : objective;
};

const REGIMES = ["Normal", "Végétarien", "Végan", "Sans gluten", "Sans lactose"];

const REGIME_LABEL_KEYS = {
  Normal: "normal",
  Végétarien: "vegetarien",
  Végan: "vegan",
  "Sans gluten": "sans_gluten",
  "Sans lactose": "sans_lactose",
};

const regimeDisplayLabel = (regime = "") => {
  const key = REGIME_LABEL_KEYS[regime];
  return key ? i18n.t(`auto.nutritionDiets.${key}`, regime) : regime;
};

const FOOD_EXCLUSIONS = [
  "Aucune",
  "Porc",
  "Viande rouge",
  "Volaille",
  "Poisson",
  "Fruits de mer",
  "Oeufs",
  "Lait / lactose",
  "Gluten",
  "Arachides",
  "Fruits à coque",
  "Soja",
  "Boissons sucrées",
  "Alcool",
  "Produits ultra-transformés",
];

const NAP_PRESETS = [
  { label: "Sédentaire", value: 1.2 },
  { label: "Normal", value: 1.4 },
  { label: "Actif", value: 1.6 },
  { label: "Très actif", value: 1.8 },
];

const NAP_LABEL_KEYS = {
  Sédentaire: "sedentaire",
  Normal: "normal",
  Actif: "actif",
  "Très actif": "tres_actif",
};

const napDisplayLabel = (label = "") => {
  const key = NAP_LABEL_KEYS[label];
  return key ? i18n.t(`auto.nutritionNap.${key}`, label) : label;
};

const PATHOLOGIES = [
  "Aucune",
  "Diabète",
  "HTA (Hypertension)",
  "Hypothyroïdie",
  "Hyperthyroïdie",
  "Hypercholestérolémie",
  "Troubles digestifs",
  "TCA (Troubles du comportement alimentaire)",
];

const PATHOLOGY_LABEL_KEYS = {
  Aucune: "aucune",
  Diabète: "diabete",
  "HTA (Hypertension)": "hta_hypertension",
  Hypothyroïdie: "hypothyroidie",
  Hyperthyroïdie: "hyperthyroidie",
  Hypercholestérolémie: "hypercholesterolemie",
  "Troubles digestifs": "troubles_digestifs",
  "TCA (Troubles du comportement alimentaire)": "tca_troubles_du_comportement_alimentaire",
};

const pathologyDisplayLabel = (pathology = "") => {
  const key = PATHOLOGY_LABEL_KEYS[pathology];
  return key ? i18n.t(`auto.NutritionAssessmentEditor.pathology.${key}`, pathology) : pathology;
};

const DIABETE_DETAILS = ["Type 1", "Type 2", "Gestationnel", "Autre"];

const DIGESTIVE_DETAILS = [
  "Reflux / RGO",
  "SII (syndrome de l’intestin irritable)",
  "Maladie de Crohn",
  "RCH (rectocolite hémorragique)",
  "Constipation chronique",
  "Diarrhées fréquentes",
  "Ballonnements",
  "Intolérance FODMAP (suspectée/confirmée)",
  "Autre",
];

const TCA_DETAILS = ["Anorexie", "Boulimie", "Hyperphagie", "Orthorexie", "Autre"];

/* ------------------------ Helpers (normalize) ------------------------ */
const stripDiacritics = (s) =>
  String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const normalize = (s = "") =>
  stripDiacritics(String(s).toLowerCase()).trim().replace(/\s+/g, " ");

/* ------------------------ MultiSelectTags (open by arrow + no free choice) ------------------------ */
// Keep the decimal separator while editing; the form still stores a number.
function DecimalQuantityInput({ value, onChange, ...props }) {
  const [draft, setDraft] = useState(null);
  return <Input {...props} type="text" inputMode="decimal" value={draft ?? value ?? ""}
    onFocus={() => setDraft(String(value ?? ""))}
    onChange={(event) => {
      const raw = event.target.value;
      const parsed = nutritionDecimalDraft(raw);
      if (!parsed.accepted) return;
      setDraft(raw);
      onChange(parsed.value);
    }}
    onBlur={() => setDraft(null)} />;
}

function MultiSelectTags({
  options = [],
  value = [],
  onChange,
  placeholder = "Sélectionner…",
  helperText,
  getOptionLabel = (option) => option,
  exclusiveNoneValue, // ex: "Aucune"
  isDisabled = false,
}) {
  const reduced = usePrefersReducedMotion();
  const safeValue = Array.isArray(value) ? value : [];
  const [queryStr, setQueryStr] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (isOpen) rootRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [isOpen]);

  useOutsideClick({
    ref: rootRef,
    handler: () => setIsOpen(false),
  });

  const normalizedQuery = normalize(queryStr);
  const list = Array.isArray(options) ? options : [];

  const filtered = useMemo(() => {
    if (!normalizedQuery) return list;
    return list.filter((x) => normalize(x).includes(normalizedQuery) || normalize(getOptionLabel(x)).includes(normalizedQuery));
  }, [getOptionLabel, list, normalizedQuery]);

  const noneIsSelected = !!exclusiveNoneValue && safeValue.includes(exclusiveNoneValue);

  const toggleOpt = (opt) => {
    const has = safeValue.includes(opt);

    if (exclusiveNoneValue && opt === exclusiveNoneValue) {
      onChange?.(has ? [] : [exclusiveNoneValue]);
      return;
    }

    let next = has ? safeValue.filter((x) => x !== opt) : [...safeValue, opt];
    if (exclusiveNoneValue) next = next.filter((x) => x !== exclusiveNoneValue);
    onChange?.(next);
  };

  const remove = (opt) => onChange?.(safeValue.filter((x) => x !== opt));

  const onKeyDown = (e) => {
    if (e.key === "Escape") {
      setIsOpen(false);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const first = filtered?.[0];
      if (!first) return;
      if (noneIsSelected && exclusiveNoneValue && first !== exclusiveNoneValue) return;
      toggleOpt(first);
      setQueryStr("");
      setIsOpen(true);
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIsOpen(true);
    }
  };

  return (
    <Box ref={rootRef} scrollMarginBottom="min(45dvh, 280px)">
      <Popover
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        placement="bottom-start"
        flip={false}
        matchWidth
        autoFocus={false}
        closeOnBlur={false}
        closeOnEsc
      >
        <PopoverTrigger>
          <InputGroup>
            <Input
              placeholder={placeholder}
              value={queryStr}
              isDisabled={isDisabled}
              onClick={() => !isDisabled && setIsOpen(true)}
              onFocus={() => !isDisabled && setIsOpen(true)}
              onChange={(e) => {
                setQueryStr(e.target.value);
                setIsOpen(true);
              }}
              onKeyDown={onKeyDown}
            />
            <InputRightElement>
              <IconButton
                size="sm"
                variant="ghost"
                aria-label={isOpen ? i18n.t("auto.NutritionAssessmentEditor.fermer", "Fermer") : i18n.t("auto.NutritionAssessmentEditor.ouvrir", "Ouvrir")}
                icon={<ChevronDownIcon />}
                isDisabled={isDisabled}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setIsOpen((v) => !v)}
              />
            </InputRightElement>
          </InputGroup>
        </PopoverTrigger>

        <PopoverContent w="100%" maxW="100%" pointerEvents={isOpen ? "auto" : "none"}
          motionProps={{ variants: {
            enter: { clipPath: "inset(0 0 0% 0)", opacity: 1, transition: { duration: reduced ? 0 : 0.38 } },
            exit: { clipPath: "inset(0 0 100% 0)", opacity: 0, transition: { duration: reduced ? 0 : 0.26 } },
          } }}>
          <PopoverBody p={2}>
            <List maxH="min(38dvh, 240px)" overflowY="auto" spacing={1}>
              {filtered.length === 0 ? (
                <Text fontSize="sm" opacity={0.7} px={2} py={2}>{i18n.t("auto.NutritionAssessmentEditor.aucun_resultat", "Aucun résultat")}</Text>
              ) : (
                filtered.slice(0, 60).map((opt) => {
                  const selected = safeValue.includes(opt);
                  const disabledItem =
                    isDisabled ||
                    (noneIsSelected && exclusiveNoneValue && opt !== exclusiveNoneValue);

                  return (
                    <ListItem
                      key={opt}
                      px={2}
                      py={2}
                      borderRadius="md"
                      cursor={disabledItem ? "not-allowed" : "pointer"}
                      opacity={disabledItem ? 0.45 : 1}
                      _hover={disabledItem ? {} : { bg: "blackAlpha.50" }}
                      onMouseDown={(e) => e.preventDefault()}
                      onTouchStart={(e) => e.preventDefault()}
                      onClick={() => {
                        if (disabledItem) return;
                        toggleOpt(opt);
                        setQueryStr("");
                        setIsOpen(true);
                      }}
                    >
                      <HStack justify="space-between">
                        <Text noOfLines={1}>{getOptionLabel(opt)}</Text>
                        <Badge
                          colorScheme={selected ? "green" : "gray"}
                          variant={selected ? "solid" : "subtle"}
                          flexShrink={0}
                        >
                          {selected ? "OK" : i18n.t("auto.NutritionAssessmentEditor.ajouter", "Ajouter")}
                        </Badge>
                      </HStack>
                    </ListItem>
                  );
                })
              )}
            </List>
          </PopoverBody>
        </PopoverContent>
      </Popover>

      {helperText ? (
        <Text fontSize="sm" opacity={0.7} mt={1}>
          {helperText}
        </Text>
      ) : null}

      {safeValue.length > 0 ? (
        <Wrap spacing={2} mt={2}>
          {safeValue.map((opt) => (
            <WrapItem key={opt}>
              <Tag size="sm" borderRadius="full">
                <TagLabel>{getOptionLabel(opt)}</TagLabel>
                <TagCloseButton onClick={() => remove(opt)} />
              </Tag>
            </WrapItem>
          ))}
        </Wrap>
      ) : null}
    </Box>
  );
}

export default function NutritionAssessmentEditor() {
  const { clientId, assessmentId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const navigateWithFallback = useCallback(
    (path) => navigateWithDomFallback(navigate, path),
    [navigate]
  );

  const authCtx = useAuth?.() || {};
  const user = authCtx.user || authCtx.userData || null;
  const effectiveRole = authCtx.effectiveRole || user?.effectiveRole || null;

  const canManageNutrition = useMemo(
    () => hasPlanModule({ ...user, role: user?.role || user?.userRole || effectiveRole }, "nutrition"),
    [effectiveRole, user]
  );

  const [loading, setLoading] = useState(true);
  const [docData, setDocData] = useState(null);
  const [rawForm, setRawForm] = useState(null);
  const [profileSource, setProfileSource] = useState(null);
  const [profileError, setProfileError] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [pendingEmailOperation, setPendingEmailOperation] = useState(null);
  const [resumeEmailScope, setResumeEmailScope] = useState(null);
  const sharedDirtyRef = useRef(new Map());
  const editVersionRef = useRef(0);
  const savedVersionRef = useRef(0);
  const measurementVersionRef = useRef(0);
  const savedMeasurementVersionRef = useRef(0);
  const rawSavedRef = useRef(null);
  const pendingSaveRef = useRef(null);
  const saveAssessmentRef = useRef(null);
  const scope = `${user?.uid || ""}:${clientId || ""}:${assessmentId || ""}:${canManageNutrition}`;
  const scopeRef = useRef(scope); scopeRef.current = scope;
  const profileReady = profileSource?.scope === scope && !profileSource.error;
  const form = useMemo(() => rawForm ? overlaySharedClientForm(rawForm, profileReady ? profileSource.data : {}, [...sharedDirtyRef.current.keys()]) : null,
    [rawForm, profileSource, profileReady]);

  useEffect(() => {
    let active = true;
    setPendingEmailOperation(null);
    setResumeEmailScope(null);
    if (!clientId || !canManageNutrition) return;
    apiFetch(`/clubs/clients/${encodeURIComponent(clientId)}/email-operation`).then(result => {
      if (active && result.operation?.status === "pending") setPendingEmailOperation({scope,...result.operation});
    }).catch(() => { /* An explicit save retries recovery and surfaces server errors. */ });
    return () => { active = false; };
  }, [scope, clientId, canManageNutrition]);

  const didPrefillRef = useRef(false);
  const lastSavedHashRef = useRef("");
  const hasForm = Boolean(form);

  useEffect(() => {
    if (!clientId || !assessmentId || !canManageNutrition) return;
    let active = true;
    setLoading(true);
    setRawForm(null);
    setDocData(null);
    sharedDirtyRef.current.clear(); editVersionRef.current = 0; savedVersionRef.current = 0;
    measurementVersionRef.current = 0; savedMeasurementVersionRef.current = 0;
    rawSavedRef.current = null; setProfileError("");
    didPrefillRef.current = false;
    lastSavedHashRef.current = "";
    const ref = doc(db, "clients", clientId, "nutrition_assessments", assessmentId);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!active) return;
        const d = snap.exists() ? snap.data() : null;
        setDocData(d);
        if (!rawSavedRef.current) rawSavedRef.current = d?.inputs || null;
        setRawForm((prev) => prev || d?.inputs || null);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => { active = false; unsub(); };
  }, [clientId, assessmentId, user?.uid, canManageNutrition]);

  useEffect(() => {
    setProfileSource(null);
    if (!clientId || !canManageNutrition) return;
    let active = true;
    const stop = onSnapshot(doc(db, "clients", clientId), snapshot => {
      if (!active) return;
      setProfileSource({scope, data:snapshot.exists() ? snapshot.data() : {}, error:!snapshot.exists()});
    }, () => { if (active) setProfileSource({scope, data:{}, error:true}); });
    return () => { active = false; stop(); };
  }, [clientId, canManageNutrition, scope]);

  useEffect(() => {
    if (!clientId) return;
    if (!hasForm || !profileReady) return;
    if (didPrefillRef.current) return;
    let cancelled = false;

    (async () => {
      try {
        const u = profileSource?.data || {};

        let latestMeasure = null;
        try {
          const mref = collection(db, "clients", clientId, "measurements");
          const qs = query(mref, orderBy("timestamp", "desc"), limit(1));
          const msnap = await getDocs(qs);
          latestMeasure = msnap.docs[0]?.data() || null;
        } catch {}

        if (cancelled) return;
        // Merge into the latest form, not the form captured before network reads.
        // A value typed while loading must always take precedence over prefill.
        setRawForm((currentForm) => {
          if (!currentForm) return currentForm;
          const next = { ...currentForm };

          const patchIfEmpty = (path, v) => {
            if (v === undefined || v === null) return;
            const parts = path.split(".");
            let cur = next;
            for (let i = 0; i < parts.length - 1; i++) {
              cur[parts[i]] = { ...(cur[parts[i]] || {}) };
              cur = cur[parts[i]];
            }
            const k = parts[parts.length - 1];
            const curVal = cur[k];

            const isEmpty =
              curVal === undefined ||
              curVal === null ||
              curVal === "" ||
              (typeof curVal === "object" &&
                curVal &&
                "value" in curVal &&
                (curVal.value === undefined || curVal.value === null || curVal.value === ""));

            if (isEmpty) cur[k] = v;
          };

          patchIfEmpty("telephone", u?.phone || "");

          patchIfEmpty("objectif", u?.objectifs || u?.objectif || "");
          patchIfEmpty("niveauSportif", u?.niveauSportif || u?.sportLevel || "");
          patchIfEmpty("notes", u?.notes || "");
          if (!next?.nap) patchIfEmpty("nap", { label: "Normal", value: 1.4 });

          patchIfEmpty("body.fatMassPct", toNumber(latestMeasure?.fatMass ?? u?.fatMass));
          patchIfEmpty("body.muscleMassKg", toNumber(latestMeasure?.muscleMass ?? u?.muscleMass));
          patchIfEmpty("body.waterMassPct", toNumber(latestMeasure?.waterMass ?? u?.waterMass));
          patchIfEmpty("body.boneMassKg", toNumber(latestMeasure?.boneMass ?? u?.boneMass));
          patchIfEmpty("body.metabolicAge", toNumber(latestMeasure?.metabolicAge ?? u?.metabolicAge));
          patchIfEmpty("body.visceralFatScore", toNumber(latestMeasure?.visceralFatScore ?? u?.visceralFatScore));

          if (!Array.isArray(next.regimes)) next.regimes = [];
          next.medical = { ...(next.medical || {}) };
          if (!Array.isArray(next.medical.pathologies)) next.medical.pathologies = [];
          if (!next.medical.details) next.medical.details = {};

          return next;
        });
        didPrefillRef.current = true;
      } catch {
        if (!cancelled) didPrefillRef.current = true;
      }
    })();
    return () => { cancelled = true; };
  }, [clientId, assessmentId, hasForm, profileReady, profileSource]);

  const markUserEdit = (path) => {
    const version = ++editVersionRef.current;
    const field = NUTRITION_SHARED_PATHS[path.split(".")[0]];
    if (field) {
      const existing = sharedDirtyRef.current.get(field);
      sharedDirtyRef.current.set(field, {version, expected:existing ? existing.expected : canonicalSharedClientFields(profileSource?.data || {})[field]});
    }
    if (path === "taille" || path === "poids" || path.startsWith("body.")) measurementVersionRef.current = version;
    setProfileError("");
  };
  const setField = (path, value) => {
    markUserEdit(path);
    setRawForm((prev) => {
      const next = { ...(prev || {}) };
      const parts = path.split(".");
      let cur = next;
      for (let i = 0; i < parts.length - 1; i++) {
        cur[parts[i]] = { ...(cur[parts[i]] || {}) };
        cur = cur[parts[i]];
      }
      cur[parts[parts.length - 1]] = value;
      return next;
    });
  };

  const onChangeWeightUnit = (nextUnit) => {
    setRawForm((prev) => {
      const p = { ...(prev || {}) };
      const current = p.poids || { unit: "kg", value: "" };
      const curVal = toNumber(current.value);
      const curUnit = current.unit || "kg";

      if (Number.isFinite(curVal) && curVal !== null) {
        let nextVal = curVal;
        if (curUnit === "kg" && nextUnit === "lbs") nextVal = kgToLbs(curVal);
        if (curUnit === "lbs" && nextUnit === "kg") nextVal = lbsToKg(curVal);
        p.poids = { unit: nextUnit, value: round1(nextVal) };
      } else {
        p.poids = { unit: nextUnit, value: current.value ?? "" };
      }
      return p;
    });
  };

  const onChangeHeightUnit = (nextUnit) => {
    setRawForm((prev) => {
      const p = { ...(prev || {}) };
      const t = p.taille || { unit: "cm", value: "" };
      const curVal = toNumber(t.value);
      const curUnit = t.unit || "cm";

      if (Number.isFinite(curVal) && curVal !== null) {
        let nextVal = curVal;
        if (curUnit === "cm" && nextUnit === "ft") nextVal = cmToFt(curVal);
        if (curUnit === "ft" && nextUnit === "cm") nextVal = ftToCm(curVal);
        p.taille = { unit: nextUnit, value: round2(nextVal) };
      } else {
        p.taille = { unit: nextUnit, value: t.value ?? "" };
      }
      return p;
    });
  };

  const onChangeHeightImperialPart = (part, rawValue) => {
    markUserEdit("taille");
    setRawForm((prev) => {
      const p = { ...(prev || {}), taille: form?.taille };
      const current = p.taille || { unit: "ft", value: "" };
      const currentParts = decimalFtToParts(toNumber(current.value));
      const parsed = rawValue === "" ? "" : Math.max(0, toNumber(rawValue));
      const feet = part === "feet" ? parsed : currentParts.feet;
      const inches = part === "inches" ? Math.min(11, parsed) : currentParts.inches;

      if (feet === "" && inches === "") {
        p.taille = { unit: "ft", value: "" };
      } else {
        p.taille = { unit: "ft", value: round2(feetInchesToFt(toNumber(feet), toNumber(inches))) };
      }

      return p;
    });
  };

  const computedBMI = useMemo(() => {
    const kg = weightToKg(form?.poids);
    const cm = heightToCm(form?.taille);

    return computeBMI({
      weight: kg ? { value: kg, unit: "kg" } : null,
      height: cm ? { value: cm, unit: "cm" } : null,
    });
  }, [form?.poids, form?.taille]);

  const targetWeightEstimate = useMemo(() => {
    const currentKg = weightToKg(form?.poids);
    const targetKg = weightToKg(form?.poidsCible);
    if (!Number.isFinite(currentKg) || !Number.isFinite(targetKg) || currentKg <= 0 || targetKg <= 0 || currentKg === targetKg) return null;

    const diff = targetKg - currentKg;
    const magnitude = Math.abs(diff);
    const minWeeks = magnitude / 0.8;
    const maxWeeks = magnitude / 0.5;
    const fmt = (value) => Math.round(value * 10) / 10;

    let duration;
    if (maxWeeks < 1) {
      duration = i18n.t("auto.NutritionAssessmentEditor.less_than_one_week", "moins d'une semaine");
    } else if (Math.abs(maxWeeks - minWeeks) < 0.25) {
      duration = i18n.t("auto.NutritionAssessmentEditor.about_weeks", "environ {{weeks}} semaines", { weeks: fmt(maxWeeks) });
    } else {
      duration = i18n.t("auto.NutritionAssessmentEditor.weeks_range", "{{min}} à {{max}} semaines", {
        min: fmt(minWeeks),
        max: fmt(maxWeeks),
      });
    }

    return {
      diff,
      duration,
      currentKg,
      targetKg,
      magnitude,
    };
  }, [form?.poids, form?.poidsCible]);

  const recommendedWaterIntake = useMemo(() => hydrationReference(form?.poids), [form?.poids]);

  const recommendedWaterText = useMemo(() => {
    if (!recommendedWaterIntake) return "";
    return i18n.t("auto.NutritionAssessmentEditor.water_range_per_day", "{{litersMin}}-{{litersMax}} L/jour ({{gallonsMin}}-{{gallonsMax}} gal/jour)", {
      litersMin: recommendedWaterIntake.liters.min,
      litersMax: recommendedWaterIntake.liters.max,
      gallonsMin: recommendedWaterIntake.gallons.min,
      gallonsMax: recommendedWaterIntake.gallons.max,
    });
  }, [recommendedWaterIntake]);

  /* ------------------------ Auto completion status ------------------------ */
  const isBlank = (v) => String(v ?? "").trim() === "";

  const getMissingFields = (f) => {
    const missing = [];
    if (!f) return [i18n.t("auto.NutritionAssessmentEditor.missing_bilan", "Bilan")];

    if (isBlank(f.prenom)) missing.push(i18n.t("auto.NutritionAssessmentEditor.missing_prenom", "Prénom"));
    if (isBlank(f.nom)) missing.push(i18n.t("auto.NutritionAssessmentEditor.missing_nom", "Nom"));
    if (isBlank(f.sexe)) missing.push(i18n.t("auto.NutritionAssessmentEditor.missing_sexe", "Sexe"));
    if (isBlank(f.dateNaissance)) missing.push(i18n.t("auto.NutritionAssessmentEditor.missing_date_naissance", "Date de naissance"));
    if (isBlank(f.objectif)) missing.push(i18n.t("auto.NutritionAssessmentEditor.missing_objectif", "Objectif"));

    const taille = toNumber(f?.taille?.value);
    const poids = toNumber(f?.poids?.value);

    if (!Number.isFinite(taille) || taille <= 0) missing.push(i18n.t("auto.NutritionAssessmentEditor.missing_taille", "Taille"));
    if (!Number.isFinite(poids) || poids <= 0) missing.push(i18n.t("auto.NutritionAssessmentEditor.missing_poids", "Poids"));

    const nap = toNumber(f?.nap?.value);
    if (!Number.isFinite(nap) || nap <= 0) missing.push(i18n.t("auto.NutritionAssessmentEditor.missing_nap", "NAP"));

    return missing;
  };

  const missingFields = getMissingFields(form);
  const isComplete = missingFields.length === 0;

  const isValidated = isComplete;

  const regimes = Array.isArray(form?.regimes) ? form.regimes : [];
  const pathologies = Array.isArray(form?.medical?.pathologies) ? form.medical.pathologies : [];
  const foodExclusions = Array.isArray(form?.medical?.foodExclusions) ? form.medical.foodExclusions : [];
  const pathologiesKey = useMemo(() => pathologies.join("|"), [pathologies]);
  const medicalDetails = form?.medical?.details || {};

  useEffect(() => {}, [pathologiesKey]);

  const saveAssessment = useCallback(
    async ({ silent = false, explicitProfileSave = false, navigation = false } = {}) => {
      if (!canManageNutrition || !clientId || !assessmentId || !rawForm || !profileReady) {
        throw new Error(i18n.t("common.loading", "Chargement…"));
      }
      if (pendingSaveRef.current) {
        await pendingSaveRef.current;
        return saveAssessmentRef.current({silent, explicitProfileSave, navigation});
      }
      const saveScope = scope;
      const version = editVersionRef.current;
      const measureVersion = measurementVersionRef.current;
      const dirty = new Map(sharedDirtyRef.current);
      if (version === savedVersionRef.current && !dirty.size) return true;
      const values = sharedClientFieldsFromNutritionForm(form);
      const baseline = canonicalSharedClientFields(profileSource.data);
      for (const [field, entry] of dirty) baseline[field] = entry.expected;
      const draft = Object.fromEntries([...dirty.keys()].map(field => [field, values[field]]));
      const inputs = {...rawForm};
      // A pending email is deliberately absent from automatic assessment saves.
      if (!explicitProfileSave && dirty.has("email")) {
        if (Object.hasOwn(rawSavedRef.current || {}, "email")) inputs.email = rawSavedRef.current.email;
        else delete inputs.email;
      }
      const ensureScope = () => { if (scopeRef.current !== saveScope) throw new Error("client-context-changed"); };
      const acknowledge = profile => {
        if (scopeRef.current !== saveScope) return;
        const canonical = canonicalSharedClientFields(profile);
        for (const [field, sent] of dirty) {
          if (!Object.is(canonical[field], values[field])) continue;
          const current = sharedDirtyRef.current.get(field);
          if (!current) continue;
          if (current.version === sent.version) sharedDirtyRef.current.delete(field);
          else sharedDirtyRef.current.set(field, {...current, expected:canonical[field]});
        }
        setProfileSource(previous => previous?.scope === saveScope ? {...previous, data:{...previous.data,...profile}} : previous);
      };
      const run = async () => {
        setProfileSaving(true);
        try {
          ensureScope();
          await saveSharedClientFields({clientId, baseline, draft, explicitEmail:explicitProfileSave, onProfileSaved:acknowledge});
          ensureScope();
          // Reverted edits need no request but are no longer dirty.
          for (const [field,sent] of dirty) {
            if (Object.is(values[field],baseline[field]) && sharedDirtyRef.current.get(field)?.version === sent.version) sharedDirtyRef.current.delete(field);
          }
          const batch = writeBatch(db);
          batch.update(doc(db, "clients", clientId, "nutrition_assessments", assessmentId), {
            inputs,
            validated:getMissingFields(inputs).length === 0,
            validatedAt:getMissingFields(inputs).length === 0 ? serverTimestamp() : null,
            computed:{...(docData?.computed || {}), imc:computeBMI({
              weight:{value:weightToKg(inputs.poids),unit:"kg"},
              height:{value:heightToCm(inputs.taille),unit:"cm"},
            })},
            "clientShare.noNotify":true,
            updatedAt:serverTimestamp(),
          });
          if (measureVersion > savedMeasurementVersionRef.current) {
            const heightCm=heightToCm(form?.taille), weightKg=weightToKg(form?.poids), body=form?.body || {};
            batch.set(doc(db,"clients",clientId,"measurements",`nutrition_${assessmentId}`), {
              date:new Date().toISOString().split("T")[0],
              taille:Number.isFinite(heightCm)?round1(heightCm):null,
              poids:Number.isFinite(weightKg)?round1(weightKg):null,
              bmi:computedBMI || null,
              fatMass:toNumber(body.fatMassPct),muscleMass:toNumber(body.muscleMassKg),waterMass:toNumber(body.waterMassPct),
              boneMass:toNumber(body.boneMassKg),metabolicAge:toNumber(body.metabolicAge),visceralFatScore:toNumber(body.visceralFatScore),
              source:"nutrition_assessment",assessmentId,timestamp:serverTimestamp(),
            },{merge:true});
          }
          await batch.commit();
          ensureScope();
          rawSavedRef.current=inputs;
          savedVersionRef.current=version;
          savedMeasurementVersionRef.current=measureVersion;
          setProfileError("");
          if (navigation && sharedDirtyRef.current.has("email")) {
            throw Object.assign(new Error(sharedClientMessage(i18n.language,"explicitEmail")),{code:"pending-email"});
          }
          if (!silent) toast({title:i18n.t("auto.NutritionAssessmentEditor.enregistre","Enregistré"),status:"success",duration:1500,isClosable:true});
          return true;
        } catch (error) {
          if (scopeRef.current === saveScope) {
            const code=error?.data?.error || error?.code || error?.message;
            const message=code==="client-profile-conflict" ? sharedClientMessage(i18n.language,"conflict")
              : code?.includes?.("email") ? sharedClientMessage(i18n.language,"pendingEmail") : error.message;
            setProfileError(message);
            if (!silent) toast({title:i18n.t("contact.toast.error.title","Erreur"),description:message,status:"error",duration:4000,isClosable:true});
          }
          throw error;
        } finally { if (scopeRef.current === saveScope) setProfileSaving(false); }
      };
      const pending=run(); pendingSaveRef.current=pending;
      try { return await pending; } finally { if (pendingSaveRef.current===pending) pendingSaveRef.current=null; }
    },
    [assessmentId,canManageNutrition,clientId,computedBMI,docData?.computed,form,rawForm,isComplete,profileReady,profileSource,scope,toast]
  );
  saveAssessmentRef.current=saveAssessment;
  useEffect(() => {
    if (resumeEmailScope !== scope || !profileReady || !rawForm) return;
    setResumeEmailScope(null);
    saveAssessment({explicitProfileSave:true}).then(() => {
      if (scopeRef.current === scope) setPendingEmailOperation(null);
    }).catch(() => {});
  }, [resumeEmailScope,scope,profileReady,rawForm,saveAssessment]);

  useEffect(() => {
    if (!canManageNutrition || !form || loading || !profileReady || editVersionRef.current === savedVersionRef.current) return undefined;
    const hash = JSON.stringify({ form, computedBMI, isComplete });
    if (lastSavedHashRef.current === hash) return undefined;

    const timer = window.setTimeout(async () => {
      try {
        await saveAssessment({ silent: true });
        lastSavedHashRef.current = hash;
      } catch (e) {
        console.error("[NutritionAssessmentEditor] autosave failed", e);
      }
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [canManageNutrition, computedBMI, form, isComplete, loading, profileReady, saveAssessment]);

  useNavigationSave(() => saveAssessment({ silent: true, navigation: true }), canManageNutrition && !!form && !loading);

  const discardSharedEdits = () => {
    const fields = new Set(sharedDirtyRef.current.keys());
    sharedDirtyRef.current.clear();
    setRawForm(previous => {
      const next = {...previous};
      for (const [path,field] of Object.entries(NUTRITION_SHARED_PATHS)) {
        if (!fields.has(field)) continue;
        if (Object.hasOwn(rawSavedRef.current || {},path)) next[path]=rawSavedRef.current[path];
        else delete next[path];
      }
      return next;
    });
    setProfileError("");
  };
  const onSaveAndNext = async () => {
    if (!canManageNutrition) return;
    try {
      await saveAssessment({ silent: true, explicitProfileSave: true });
      navigate(`/clients/${clientId}/nutrition/${assessmentId}/food-survey`);
    } catch (e) {
      toast({
        title: i18n.t("contact.toast.error.title", "Erreur"),
        description: e?.message || "Sauvegarde impossible",
        status: "error",
        duration: 4000,
        isClosable: true,
      });
    }
  };

  // ✅ Barre d’actions sticky en bas
  const actionBg = useColorModeValue("white", "gray.900");
  const actionBorder = useColorModeValue("blackAlpha.200", "whiteAlpha.200");

  const nutritionTheme = useNutritionTheme();
  const pageBg = nutritionTheme.pageBg;
  const panelBg = nutritionTheme.surfaceBgStrong;
  const subtleBg = nutritionTheme.surfaceSoft;
  const borderColor = nutritionTheme.borderColor;
  const mutedText = nutritionTheme.mutedText;
  const accentBlue = useColorModeValue("#2563EB", "#7CB7FF");
  const accentTeal = useColorModeValue("#0F766E", "#5EEAD4");
  const accentAmber = useColorModeValue("#B45309", "#FBBF24");
  const visualBlueBg = nutritionTheme.surfaceSoft;
  const visualTealBg = nutritionTheme.surfaceSoft;
  const visualAmberBg = nutritionTheme.surfaceSoft;
  const sectionBlueBg = nutritionTheme.surfaceBgStrong;
  const sectionTealBg = nutritionTheme.surfaceBgStrong;
  const sectionAmberBg = nutritionTheme.surfaceBgStrong;
  const sectionBlueBorder = borderColor;
  const sectionTealBorder = borderColor;
  const sectionAmberBorder = borderColor;
  const heroBg = nutritionTheme.surfaceBgStrong;
  const sectionCardProps = {
    borderWidth: "1px",
    borderColor,
    borderRadius: "22px",
    bg: panelBg,
    boxShadow: "0 14px 34px rgba(15, 23, 42, 0.06)",
  };

  if (!canManageNutrition) {
    return (
      <Box p={6}>
        <Heading size="md">{i18n.t("auto.NutritionAssessmentEditor.acces_refuse", "Accès refusé")}</Heading>
        <Text mt={2} opacity={0.7}>{i18n.t("auto.NutritionAssessmentEditor.cet_espace_est_reserve_aux_professionnels_nutritio", "Cet espace est réservé aux professionnels nutrition autorisés.")}</Text>
      </Box>
    );
  }

  if (loading) {
    return <AppLoading />;
  }

  if (!docData || !form) {
    return (
      <Box p={6}>
        <Heading size="md">{i18n.t("auto.NutritionAssessmentEditor.bilan_introuvable", "Bilan introuvable")}</Heading>
        <PageBackButton mt={4} label={i18n.t("programView.back", "Retour")} onClick={() => navigate(-1)} />
      </Box>
    );
  }

  const setRegimes = (arr) => setField("regimes", Array.isArray(arr) ? arr : []);

  const setPathologies = (arr) => {
    const nextArr = Array.isArray(arr) ? arr : [];
    setField("medical", {
      ...(form.medical || {}),
      pathologies: nextArr,
      details: form.medical?.details || {},
    });
  };

  const setMedicalDetail = (key, value) => {
    const cur = form.medical || {};
    const details = { ...(cur.details || {}) };
    details[key] = value;
    setField("medical", { ...cur, details });
  };

  const isPathoSelected = (name) => pathologies.includes(name);
  const clientName = [form.prenom, form.nom].filter(Boolean).join(" ") || i18n.t("auto.NutritionAssessmentEditor.nom_a_completer", "Nom à compléter");
  const clientAge = form.dateNaissance ? Math.max(0, new Date().getFullYear() - new Date(form.dateNaissance).getFullYear()) : null;
  const clientAgeText = clientAge !== null
    ? i18n.t("auto.NutritionAssessmentEditor.age_years", "{{age}} ans", { age: clientAge })
    : i18n.t("auto.NutritionAssessmentEditor.age_non_renseigne", "Âge non renseigné");
  const clientSexText =
    form?.sexe === "Homme"
      ? i18n.t("clientCreation.genderMale", "Homme")
      : form?.sexe === "Femme"
      ? i18n.t("clientCreation.genderFemale", "Femme")
      : form?.sexe || "";
  const measureMain = form?.poids?.value ? `${form.poids.value}` : "—";
  const measureUnit = form?.poids?.value ? form?.poids?.unit || "kg" : i18n.t("programBuilder.units.weight", "Poids");
  const heightUnit = form?.taille?.unit || "cm";
  const heightParts = decimalFtToParts(toNumber(form?.taille?.value));
  const heightDisplay = form?.taille?.value
    ? heightUnit === "ft"
      ? `${heightParts.feet} ft ${heightParts.inches} in`
      : `${form.taille.value} ${heightUnit}`
    : i18n.t("auto.NutritionAssessmentEditor.taille_a_renseigner", "Taille à renseigner");
  const targetWeightDirection = targetWeightEstimate?.diff > 0
    ? i18n.t("auto.NutritionAssessmentEditor.weight_direction_gain", "à gagner")
    : i18n.t("auto.NutritionAssessmentEditor.weight_direction_loss", "à perdre");
  const vigilance = nutritionVigilanceItems({pathologies, foodExclusions, allergies:form?.medical?.allergies});
  const vigilanceCount = vigilance.count;

  return (
    <Box key={scope} minH="100vh" p={{ base: 3, md: 6 }} pb={{ base: 40, md: 24 }} bg={pageBg} color={nutritionTheme.textColor}>
      <Stack spacing={{ base: 3, md: 4 }} maxW="7xl" mx="auto">
        <NutritionWorkflowBar
          activeStep="bilan"
          clientId={clientId}
          assessmentId={assessmentId}
          navigate={navigateWithFallback}
          onBack={() => navigate(-1)}
        />

        {pendingEmailOperation?.scope === scope && <Box role="status" borderWidth="1px" borderRadius="md" p={3}>
          <Text>{sharedClientMessage(i18n.language,"pendingEmail")} {pendingEmailOperation.email}</Text>
          <Button variant="secondary" isDisabled={!profileReady || profileSaving} onClick={() => {
            setField("email",pendingEmailOperation.email);
            sharedDirtyRef.current.set("email",{version:editVersionRef.current,expected:pendingEmailOperation.expectedEmail});
            setResumeEmailScope(scope);
          }}>{i18n.t("common.save","Enregistrer")}</Button>
        </Box>}
        {(profileError || sharedDirtyRef.current.has("email") || profileSource?.error) && <Box role={profileError || profileSource?.error ? "alert" : "status"} borderWidth="1px" borderRadius="md" p={3}>
          <Text>{profileError || (profileSource?.error ? i18n.t("common.error","Erreur") : sharedClientMessage(i18n.language,"explicitEmail"))}</Text>
          {profileError && <Button variant="ghost" onClick={discardSharedEdits} isDisabled={profileSaving}>{i18n.t("common.cancel","Annuler")}</Button>}
        </Box>}
        <Box {...sectionCardProps} overflow="hidden" bg={heroBg} borderRadius="22px">
          <Box display="grid" gridTemplateColumns={{ base: "1fr", lg: "minmax(0, 1fr) 320px" }}>
            <Box px={{ base: 4, md: 6 }} py={{ base: 4, md: 6 }}>
              <HStack spacing={3} flexWrap="wrap">
                <Badge colorScheme={isValidated ? "green" : "yellow"} variant="subtle">
                  {isValidated
                    ? i18n.t("auto.NutritionAssessmentEditor.valide", "VALIDÉ")
                    : i18n.t("auto.NutritionAssessmentEditor.bilan_incomplet", "BILAN INCOMPLET")}
                </Badge>
              </HStack>
              <Heading size={{ base: "lg", md: "xl" }} mt={{ base: 3, md: 4 }} letterSpacing="0">
                {i18n.t("nutritionCoach.defaultObjective", "Bilan nutrition")}
              </Heading>
              <Text mt={2} fontSize="sm" color={mutedText} maxW="760px" noOfLines={{ base: 2, md: undefined }}>
                {i18n.t("auto.NutritionAssessmentEditor.on_construit_ici_la_base_du_suivi_identite_objecti", "On construit ici la base du suivi : identité, objectif, mesures, activité et contexte médical.")}
              </Text>
              <HStack mt={{ base: 4, md: 5 }} spacing={2} flexWrap="wrap">
                <Badge px={3} py={1.5} borderRadius="full" bg={visualBlueBg} color={accentBlue}>
                  {clientName}
                </Badge>
                <Badge px={3} py={1.5} borderRadius="full" bg={visualTealBg} color={accentTeal}>
                  {form?.objectif ? objectiveDisplayLabel(form.objectif) : i18n.t("auto.NutritionAssessmentEditor.a_definir", "À définir")}
                </Badge>
              </HStack>
              <Box display={{ base: "block", lg: "none" }} mt={4} p={3} borderRadius="xl" bg={subtleBg} borderWidth="1px" borderColor={borderColor}>
                <HStack justify="space-between" gap={3} align="center">
                  <HStack spacing={2}>
                    <Box w="10px" h="10px" borderRadius="full" bg={isComplete ? accentTeal : accentAmber} boxShadow={`0 0 0 5px ${isComplete ? visualTealBg : visualAmberBg}`} />
                    <Text fontSize="xs" fontWeight="600" color={mutedText} textTransform="uppercase">
                      {i18n.t("auto.NutritionAssessmentEditor.statut_du_bilan", "Statut du bilan")}
                    </Text>
                  </HStack>
                  <Badge colorScheme={isComplete ? "green" : "yellow"} variant="subtle" borderRadius="full">
                    {isComplete
                      ? i18n.t("auto.NutritionAssessmentEditor.complet", "COMPLET")
                      : i18n.t("auto.NutritionAssessmentEditor.incomplet", "INCOMPLET")}
                  </Badge>
                </HStack>
                <Text mt={2} fontSize="sm" color={mutedText} noOfLines={1}>
                  {isComplete
                    ? i18n.t("auto.NutritionAssessmentEditor.ready_for_next_step", "Prêt pour les habitudes.")
                    : i18n.t("auto.NutritionAssessmentEditor.complete_before_next_step", "Compléter les champs clés.")}
                </Text>
              </Box>
            </Box>

            <Box display={{ base: "none", lg: "block" }} bg={subtleBg} borderLeftWidth="1px" borderColor={borderColor} px={{ base: 4, md: 5 }} py={{ base: 4, md: 5 }}>
              <Text fontSize="xs" fontWeight="600" letterSpacing="0.08em" color={mutedText} textTransform="uppercase">
                {i18n.t("auto.NutritionAssessmentEditor.statut_du_bilan", "Statut du bilan")}
              </Text>
              <HStack mt={2} spacing={3} align="center">
                <Box w="12px" h="12px" borderRadius="full" bg={isComplete ? accentTeal : accentAmber} boxShadow={`0 0 0 6px ${isComplete ? visualTealBg : visualAmberBg}`} />
                <Badge colorScheme={isComplete ? "green" : "yellow"} variant="subtle" px={3} py={1} borderRadius="full">
                  {isComplete
                    ? i18n.t("auto.NutritionAssessmentEditor.complet", "COMPLET")
                    : i18n.t("auto.NutritionAssessmentEditor.incomplet", "INCOMPLET")}
                </Badge>
              </HStack>
              <Text mt={2} fontSize="sm" color={mutedText}>
                {isComplete
                  ? i18n.t("auto.NutritionAssessmentEditor.ready_for_next_step", "Prêt pour les habitudes.")
                  : i18n.t("auto.NutritionAssessmentEditor.complete_before_next_step", "Compléter les champs clés.")}
              </Text>
              <Box mt={4} p={3} borderRadius="lg" bg={visualBlueBg} border="1px solid" borderColor="rgba(37,99,235,0.14)">
                <Text fontSize="xs" fontWeight="600" letterSpacing="0.08em" color={accentBlue} textTransform="uppercase">
                  {i18n.t("auto.NutritionAssessmentEditor.prochaine_action", "Prochaine action")}
                </Text>
                <Text fontSize="sm" color={mutedText}>
                  {i18n.t("auto.NutritionAssessmentEditor.continuer_vers_habitudes", "Continuer vers les habitudes alimentaires")}
                </Text>
              </Box>
            </Box>
          </Box>
        </Box>

        <Box {...sectionCardProps} p={{ base: 3, md: 5 }} bg={sectionBlueBg} borderColor={sectionBlueBorder} borderRadius="22px">
          <HStack justify="space-between" align="start" gap={3} flexWrap="wrap" mb={{ base: 3, md: 4 }}>
            <Box>
              <Text fontSize="xs" fontWeight="600" letterSpacing="0.08em" color={mutedText} textTransform="uppercase">
                {i18n.t("auto.NutritionAssessmentEditor.synthese_rapide", "Synthèse rapide")}
              </Text>
              <Heading size="sm" mt={1}>{i18n.t("auto.NutritionAssessmentEditor.essentiel_du_bilan", "Essentiel du bilan")}</Heading>
            </Box>
            <Text display={{ base: "none", md: "block" }} fontSize="sm" color={mutedText} maxW="520px">
              {i18n.t("auto.NutritionAssessmentEditor.summary_help", "Les repères utiles restent visibles ici, le détail se modifie dans les sections ci-dessous.")}
            </Text>
          </HStack>

          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3}>
            <Box p={{ base: 3, md: 4 }} borderWidth="1px" borderColor="rgba(37,99,235,0.18)" borderRadius={{ base: "xl", md: "lg" }} bg={visualBlueBg} position="relative" overflow="hidden">
              <Box position="absolute" top={0} left={0} right={0} h="4px" bg={accentBlue} />
              <Text fontSize="xs" fontWeight="600" letterSpacing="0.08em" color={accentBlue} textTransform="uppercase">
                {i18n.t("auto.NutritionAssessmentEditor.client_et_objectif", "Client & objectif")}
              </Text>
              <HStack mt={3} spacing={3} align="center">
                <Box w={{ base: "42px", md: "46px" }} h={{ base: "42px", md: "46px" }} borderRadius="full" display="grid" placeItems="center" bg={panelBg} border="1px solid" borderColor={borderColor} color={accentBlue} fontWeight="600">
                  {(form.prenom?.[0] || "?").toUpperCase()}{(form.nom?.[0] || "").toUpperCase()}
                </Box>
                <Box minW={0}>
                  <Text fontSize="lg" fontWeight="600" noOfLines={1}>
                    {clientName}
                  </Text>
                  <Text fontSize="sm" color={mutedText}>
                    {clientAgeText}
                    {clientSexText ? ` • ${clientSexText}` : ""}
                  </Text>
                </Box>
              </HStack>
              <Text mt={3} fontSize="sm" fontWeight="600" noOfLines={1}>
                {form?.objectif ? objectiveDisplayLabel(form.objectif) : i18n.t("auto.NutritionAssessmentEditor.a_definir", "À définir")}
              </Text>
              <Text fontSize="sm" color={mutedText} noOfLines={1}>
                {regimes.length
                  ? regimes.map(regimeDisplayLabel).join(", ")
                  : i18n.t("auto.NutritionAssessmentEditor.aucun_regime_specifique", "Aucun régime spécifique")}
              </Text>
            </Box>

            <Box p={{ base: 3, md: 4 }} borderWidth="1px" borderColor="rgba(15,118,110,0.18)" borderRadius={{ base: "xl", md: "lg" }} bg={visualTealBg} position="relative" overflow="hidden">
              <Box position="absolute" top={0} left={0} right={0} h="4px" bg={accentTeal} />
              <Text fontSize="xs" fontWeight="600" letterSpacing="0.08em" color={accentTeal} textTransform="uppercase">
                {i18n.t("auto.NutritionAssessmentEditor.reperes_mesures", "Repères mesures")}
              </Text>
              <HStack mt={2} spacing={2} align="end">
                <Text fontSize="4xl" fontWeight="600" lineHeight="1">
                  {measureMain}
                </Text>
                <Text pb={1} fontSize="sm" fontWeight="600" color={mutedText}>
                  {measureUnit}
                </Text>
              </HStack>
              <Text fontSize="sm" color={mutedText}>
                {heightDisplay}
                {computedBMI ? ` • IMC ${computedBMI}` : ""}
              </Text>
              {form?.nap?.label ? (
                <Text fontSize="sm" color={mutedText} mt={2}>
                  {i18n.t("auto.NutritionAssessmentEditor.activity_value", "Activité : {{label}} ({{value}})", {
                    label: napDisplayLabel(form.nap.label),
                    value: form.nap.value,
                  })}
                </Text>
              ) : null}
              {recommendedWaterText ? (
                <Text fontSize="sm" color={mutedText} noOfLines={1}>
                  {i18n.t("auto.NutritionAssessmentEditor.hydration_reference_value", "Repère hydratation : {{value}}", { value: recommendedWaterText })}
                </Text>
              ) : null}
              {targetWeightEstimate ? (
                <Text fontSize="sm" color={mutedText} noOfLines={1}>
                  {i18n.t("auto.NutritionAssessmentEditor.weight_goal_reference_value", "Objectif poids : {{value}} kg {{direction}} • {{duration}}", {
                    value: Math.abs(Math.round(targetWeightEstimate.diff * 10) / 10),
                    direction: targetWeightDirection,
                    duration: targetWeightEstimate.duration,
                  })}
                </Text>
              ) : null}
            </Box>

            <Box p={{ base: 3, md: 4 }} borderWidth="1px" borderColor="rgba(180,83,9,0.18)" borderRadius={{ base: "xl", md: "lg" }} bg={visualAmberBg} position="relative" overflow="hidden">
              <Box position="absolute" top={0} left={0} right={0} h="4px" bg={accentAmber} />
              <Text fontSize="xs" fontWeight="600" letterSpacing="0.08em" color={accentAmber} textTransform="uppercase">
                {i18n.t("auto.NutritionAssessmentEditor.points_de_vigilance", "Points de vigilance")}
              </Text>
              <HStack mt={2} spacing={2} align="end">
                <Text fontSize="4xl" fontWeight="600" lineHeight="1">
                  {vigilanceCount}
                </Text>
                <Text pb={1} fontSize="sm" fontWeight="600" color={mutedText}>
                  {i18n.t("auto.NutritionAssessmentEditor.element_s", "élément(s)")}
                </Text>
              </HStack>
              <Text fontSize="sm" color={mutedText} overflowWrap="anywhere">
                {vigilance.conditions.length
                  ? vigilance.conditions.map(pathologyDisplayLabel).join(", ")
                  : i18n.t("auto.NutritionAssessmentEditor.aucune_pathologie_selectionnee", "Aucune pathologie sélectionnée")}
              </Text>
              {vigilance.allergy ? (
                <Text fontSize="sm" color={mutedText} mt={2} overflowWrap="anywhere">
                  {i18n.t("auto.NutritionAssessmentEditor.allergies_value", "Allergies : {{value}}", { value: vigilance.allergy })}
                </Text>
              ) : null}
              {vigilance.exclusions.length ? (
                <Text fontSize="sm" color={mutedText} overflowWrap="anywhere">
                  {vigilance.exclusions.join(", ")}
                </Text>
              ) : null}
            </Box>
          </SimpleGrid>
        </Box>

        <SimpleGrid columns={{ base: 1, xl: 2 }} spacing={4} alignItems="start">
        <Box {...sectionCardProps} p={{ base: 3, md: 5 }} bg={sectionBlueBg} borderColor={sectionBlueBorder} borderRadius="22px" position="relative" overflow="hidden">
          <Box position="absolute" insetY={0} left={0} w="4px" bg={accentBlue} opacity={0.85} />
          <HStack justify="space-between" align="start" gap={3} flexWrap="wrap" mb={{ base: 3, md: 4 }}>
            <HStack align="start" spacing={3}>
              <Box w={{ base: "36px", md: "42px" }} h={{ base: "36px", md: "42px" }} borderRadius="14px" display="grid" placeItems="center" bg={visualBlueBg} color={accentBlue} fontWeight="600" flexShrink={0}>
                01
              </Box>
              <Box>
                <Text fontSize="xs" fontWeight="600" letterSpacing="0.08em" color={accentBlue} textTransform="uppercase">{i18n.t("auto.NutritionAssessmentEditor.etape_1", "ÉTAPE 1")}</Text>
                <Heading size="sm" mt={1}>{i18n.t("auto.NutritionAssessmentEditor.identite_et_objectif", "Identité et objectif")}</Heading>
                <Text display={{ base: "none", md: "block" }} fontSize="sm" color={mutedText} mt={1}>{i18n.t("auto.NutritionAssessmentEditor.les_informations_essentielles_pour_contextualiser_", "Les informations essentielles pour contextualiser le bilan dès le début.")}</Text>
              </Box>
            </HStack>
            <Badge display={{ base: "none", md: "inline-flex" }} colorScheme="blue" variant="subtle" px={3} py={1} borderRadius="full">{i18n.t("auto.NutritionAssessmentEditor.base_du_dossier", "Base du dossier")}</Badge>
          </HStack>

          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <FormControl>
              <FormLabel>{i18n.t("clientCreation.firstName", "Prénom")}</FormLabel>
              <Input isDisabled={!profileReady} value={form.prenom || ""} onChange={(e) => setField("prenom", e.target.value)} bg={subtleBg} />
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("contact.fields.name.label", "Nom")}</FormLabel>
              <Input isDisabled={!profileReady} value={form.nom || ""} onChange={(e) => setField("nom", e.target.value)} bg={subtleBg} />
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("clientCreation.gender", "Sexe")}</FormLabel>
              <Select isDisabled={!profileReady} value={form.sexe || ""} onChange={(e) => setField("sexe", e.target.value)} bg={subtleBg}>
                <option value="">—</option>
                <option value="Homme">{i18n.t("clientCreation.genderMale", "Homme")}</option>
                <option value="Femme">{i18n.t("clientCreation.genderFemale", "Femme")}</option>
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("clientCreation.birthDate", "Date de naissance")}</FormLabel>
              <Input isDisabled={!profileReady} type="date" value={form.dateNaissance || ""} onChange={(e) => setField("dateNaissance", e.target.value)} bg={subtleBg} />
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("clientCreation.phone", "Téléphone")}</FormLabel>
              <Input value={form.telephone || ""} onChange={(e) => setField("telephone", e.target.value)} bg={subtleBg} />
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("clientCreation.email", "Email")}</FormLabel>
              <Input isDisabled={!profileReady} value={form.email || ""} onChange={(e) => setField("email", e.target.value)} bg={subtleBg} />
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("clientCreation.language", "Langue")}</FormLabel>
              <Select isDisabled={!profileReady} value={form.langue || ""} onChange={event => setField("langue",event.target.value)} bg={subtleBg}>
                <option value="">—</option>
                {!["fr","en","de","it","es","ru","ar",""].includes(form.langue || "") && <option value={form.langue}>{form.langue}</option>}
                {["fr","en","de","it","es","ru","ar"].map(language => <option key={language} value={language}>{i18n.t(`clientCreation.languages.${language}`,language)}</option>)}
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("nutritionCoach.table.objective", "Objectif")}</FormLabel>
              <Select value={form.objectif || ""} onChange={(e) => setField("objectif", e.target.value)} bg={subtleBg}>
                <option value="">—</option>
                {OBJECTIFS.map((o) => (
                  <option key={o} value={o}>
                    {objectiveDisplayLabel(o)}
                  </option>
                ))}
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.niveau_sportif", "Niveau sportif")}</FormLabel>
              <Select value={form.niveauSportif || ""} onChange={(e) => setField("niveauSportif", e.target.value)} bg={subtleBg}>
                <option value="">—</option>
                <option value="Débutant">{i18n.t("clientCreation.levels.beginner", "Débutant")}</option>
                <option value="Intermédiaire">{i18n.t("clientCreation.levels.intermediate", "Intermédiaire")}</option>
                <option value="Confirmé">{i18n.t("clientCreation.levels.advanced", "Confirmé")}</option>
              </Select>
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.regimes_multi_choix", "Régimes (multi-choix)")}</FormLabel>
              <MultiSelectTags
                options={REGIMES}
                value={regimes}
                onChange={setRegimes}
                placeholder={i18n.t("auto.NutritionAssessmentEditor.selectionner_un_regime", "Sélectionner un régime…")}
                helperText={i18n.t("auto.NutritionAssessmentEditor.exemple_regimes", "Exemple : Végan + Sans gluten")}
                getOptionLabel={regimeDisplayLabel}
                isDisabled={false}
              />
            </FormControl>
            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.notes_du_dossier", "Notes du dossier")}</FormLabel>
              <Textarea
                value={form.notes || ""}
                onChange={(e) => setField("notes", e.target.value)}
                bg={subtleBg}
                minH="92px"
              />
            </FormControl>
            <FormControl gridColumn={{ base: "auto", md: "1 / span 2" }}>
              <FormLabel>NAP</FormLabel>
              <HStack align="flex-start">
                <Select
                  value={form?.nap?.label || "Normal"}
                  onChange={(e) => {
                    const sel = NAP_PRESETS.find((x) => x.label === e.target.value) || NAP_PRESETS[1];
                    setField("nap", { label: sel.label, value: sel.value });
                  }}
                  bg={subtleBg}
                >
                  {NAP_PRESETS.map((x) => (
                    <option key={x.label} value={x.label}>
                      {napDisplayLabel(x.label)}
                    </option>
                  ))}
                </Select>
                <DecimalQuantityInput
                  w={{ base: "120px", md: "140px" }}
                  value={form?.nap?.value ?? ""}
                  onChange={(value) => setField("nap", { ...(form.nap || {}), value })}
                  bg={subtleBg}
                />
              </HStack>
              <Text fontSize="sm" color={mutedText} mt={1}>
                {i18n.t("auto.NutritionAssessmentEditor.nap_reference_values", "{{sedentary}} 1.2 • {{normal}} 1.4 • {{active}} 1.6 • {{veryActive}} 1.8", {
                  sedentary: napDisplayLabel("Sédentaire"),
                  normal: napDisplayLabel("Normal"),
                  active: napDisplayLabel("Actif"),
                  veryActive: napDisplayLabel("Très actif"),
                })}
              </Text>
            </FormControl>
          </SimpleGrid>
        </Box>

        <Box {...sectionCardProps} p={{ base: 3, md: 5 }} bg={sectionTealBg} borderColor={sectionTealBorder} borderRadius="22px" position="relative" overflow="hidden">
          <Box position="absolute" insetY={0} left={0} w="4px" bg={accentTeal} opacity={0.85} />
          <HStack justify="space-between" align="start" gap={3} flexWrap="wrap" mb={{ base: 3, md: 4 }}>
            <HStack align="start" spacing={3}>
              <Box w={{ base: "36px", md: "42px" }} h={{ base: "36px", md: "42px" }} borderRadius="14px" display="grid" placeItems="center" bg={visualTealBg} color={accentTeal} fontWeight="600" flexShrink={0}>
                02
              </Box>
              <Box>
                <Text fontSize="xs" fontWeight="600" letterSpacing="0.08em" color={accentTeal} textTransform="uppercase">{i18n.t("auto.NutritionAssessmentEditor.etape_2", "ÉTAPE 2")}</Text>
                <Heading size="sm" mt={1}>{i18n.t("auto.NutritionAssessmentEditor.mesures_et_activite", "Mesures et activité")}</Heading>
                <Text display={{ base: "none", md: "block" }} fontSize="sm" color={mutedText} mt={1}>{i18n.t("auto.NutritionAssessmentEditor.les_donnees_de_base_qui_servent_de_fondation_au_pl", "Les données de base qui servent de fondation au plan nutritionnel.")}</Text>
              </Box>
            </HStack>
            <Badge display={{ base: "none", md: "inline-flex" }} colorScheme="green" variant="subtle" px={3} py={1} borderRadius="full">{i18n.t("auto.NutritionAssessmentEditor.mesures", "Mesures")}</Badge>
          </HStack>

          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <FormControl isDisabled={!profileReady}>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.taille", "Taille")}</FormLabel>
              <HStack>
                {heightUnit === "ft" ? (
                  <>
                    <DecimalQuantityInput
                      minW={0}
                      value={heightParts.feet}
                      onChange={(value) => onChangeHeightImperialPart("feet", value ?? "")}
                      bg={subtleBg}
                      placeholder="ft"
                    />
                    <DecimalQuantityInput
                      minW={0}
                      value={heightParts.inches}
                      onChange={(value) => onChangeHeightImperialPart("inches", value ?? "")}
                      bg={subtleBg}
                      placeholder="in"
                    />
                  </>
                ) : (
                  <DecimalQuantityInput
                    value={form?.taille?.value ?? ""}
                    onChange={(value) => setField("taille", { ...(form.taille || {}), value })}
                    bg={subtleBg}
                  />
                )}
                <Select w={{ base: "104px", md: "130px" }} value={heightUnit} onChange={(e) => onChangeHeightUnit(e.target.value)} bg={subtleBg}>
                  <option value="cm">{i18n.t("units.cm", "cm")}</option>
                  <option value="ft">{i18n.t("auto.NutritionAssessmentEditor.ft_in", "ft + in")}</option>
                </Select>
              </HStack>
              <Text fontSize="sm" color={mutedText} mt={1}>{i18n.t("auto.NutritionAssessmentEditor.conversion_auto_cm_ft", "Conversion auto cm ↔ ft/in.")}</Text>
            </FormControl>

            <FormControl isDisabled={!profileReady}>
              <FormLabel>{i18n.t("programBuilder.units.weight", "Poids")}</FormLabel>
              <HStack>
                <DecimalQuantityInput
                  key={form?.poids?.unit || "kg"}
                  value={form?.poids?.value ?? ""}
                  onChange={(value) => setField("poids", { ...(form.poids || {}), value })}
                  bg={subtleBg}
                />
                <Select w={{ base: "104px", md: "130px" }} value={form?.poids?.unit || "kg"} onChange={(e) => onChangeWeightUnit(e.target.value)} bg={subtleBg}>
                  <option value="kg">{i18n.t("units.kg", "kg")}</option>
                  <option value="lbs">{i18n.t("units.lbs", "lbs")}</option>
                </Select>
              </HStack>
              <Text fontSize="sm" color={mutedText} mt={1}>{i18n.t("auto.NutritionAssessmentEditor.conversion_auto_kg_lbs", "Conversion auto kg ↔ lbs.")}</Text>
            </FormControl>

            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.objectif_de_poids", "Objectif de poids")}</FormLabel>
              <HStack>
                <DecimalQuantityInput
                  key={form?.poidsCible?.unit || "kg"}
                  value={form?.poidsCible?.value ?? ""}
                  onChange={(value) => setField("poidsCible", { ...(form.poidsCible || {}), value })}
                  bg={subtleBg}
                />
                <Select w={{ base: "104px", md: "130px" }} value={form?.poidsCible?.unit || "kg"} onChange={(e) => setField("poidsCible", { ...(form.poidsCible || {}), unit: e.target.value })} bg={subtleBg}>
                  <option value="kg">{i18n.t("units.kg", "kg")}</option>
                  <option value="lbs">{i18n.t("units.lbs", "lbs")}</option>
                </Select>
              </HStack>
              <Text fontSize="sm" color={mutedText} mt={1}>{i18n.t("auto.NutritionAssessmentEditor.optionnel_pour_estimer_un_delai_d_atteinte_selon_l", "Optionnel, pour estimer un délai d’atteinte selon le poids actuel.")}</Text>
              {targetWeightEstimate && (
                <Box mt={2} p={3} borderWidth="1px" borderRadius="lg" borderColor={sectionTealBorder} bg={visualTealBg}>
                  <Text fontSize="sm" color={mutedText}>
                    {i18n.t("auto.NutritionAssessmentEditor.achievement_estimate_value", "Estimation d’atteinte : {{value}} kg {{direction}} en {{duration}}.", {
                      value: Math.abs(Math.round(targetWeightEstimate.diff * 10) / 10),
                      direction: targetWeightDirection,
                      duration: targetWeightEstimate.duration,
                    })}
                  </Text>
                </Box>
              )}
            </FormControl>

            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.eau_par_jour", "Eau par jour")}</FormLabel>
              <HStack>
                <DecimalQuantityInput
                  key={form?.eauParJour?.unit || "L"}
                  value={form?.eauParJour?.value ?? ""}
                  onChange={(value) => setField("eauParJour", { ...(form.eauParJour || {}), value })}
                  bg={subtleBg}
                />
                <Select w={{ base: "104px", md: "130px" }} value={form?.eauParJour?.unit || "L"} onChange={(e) => setField("eauParJour", { ...(form.eauParJour || {}), unit: e.target.value })} bg={subtleBg}>
                  <option value="L">L</option>
                  <option value="gal">{i18n.t("auto.NutritionAssessmentEditor.gal", "gal")}</option>
                </Select>
              </HStack>
              <Text fontSize="sm" color={mutedText} mt={1}>{i18n.t("auto.NutritionAssessmentEditor.quantite_d_eau_journaliere_avec_conversion_automat", "Quantité d’eau journalière avec conversion automatique L ⇄ gal.")}</Text>
              {recommendedWaterText ? (
                <Box mt={2} p={3} borderWidth="1px" borderColor={borderColor} borderRadius="lg" bg={panelBg}>
              <Text fontSize="sm" color={mutedText}>
                {i18n.t("auto.NutritionAssessmentEditor.recommended_water_value", "Repère recommandé selon le poids actuel : {{value}}.", { value: recommendedWaterText })}
                  </Text>
                </Box>
              ) : null}
            </FormControl>
          </SimpleGrid>

          <Box
            as="details"
            mt={5}
            borderWidth="1px"
            borderColor={borderColor}
            borderRadius="md"
            bg={subtleBg}
            sx={{
              "& summary": { cursor: "pointer", listStyle: "none" },
              "& summary::-webkit-details-marker": { display: "none" },
            }}
          >
            <HStack as="summary" justify="space-between" align="start" gap={3} flexWrap="nowrap" p={{ base: 3, md: 4 }}>
              <Box>
                <Heading size="sm">{i18n.t("auto.NutritionAssessmentEditor.composition_corporelle", "Composition corporelle")}</Heading>
                <Text display={{ base: "none", md: "block" }} fontSize="sm" color={mutedText} mt={1}>{i18n.t("auto.NutritionAssessmentEditor.donnees_issues_de_la_derniere_mesure_ou_a_complete", "Données issues de la dernière mesure ou à compléter manuellement.")}</Text>
              </Box>
              <HStack spacing={2}>
                <ChevronDownIcon boxSize={6} aria-hidden="true" />
              </HStack>
            </HStack>
            <Box px={4} pb={4}>
            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
              <FormControl>
                <FormLabel>{i18n.t("stats.fields.fat", "Masse grasse (%)")}</FormLabel>
                <DecimalQuantityInput
                  value={form?.body?.fatMassPct ?? ""}
                  onChange={(value) => setField("body.fatMassPct", value)}
                  bg={panelBg}
                />
              </FormControl>
              <FormControl>
                <FormLabel>{i18n.t("stats.fields.muscle", "Masse musculaire (kg)")}</FormLabel>
                <DecimalQuantityInput
                  value={form?.body?.muscleMassKg ?? ""}
                  onChange={(value) => setField("body.muscleMassKg", value)}
                  bg={panelBg}
                />
              </FormControl>
              <FormControl>
                <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.masse_hydrique", "Masse hydrique (%)")}</FormLabel>
                <DecimalQuantityInput
                  value={form?.body?.waterMassPct ?? ""}
                  onChange={(value) => setField("body.waterMassPct", value)}
                  bg={panelBg}
                />
              </FormControl>
              <FormControl>
                <FormLabel>{i18n.t("stats.fields.bone", "Masse osseuse (kg)")}</FormLabel>
                <DecimalQuantityInput
                  value={form?.body?.boneMassKg ?? ""}
                  onChange={(value) => setField("body.boneMassKg", value)}
                  bg={panelBg}
                />
              </FormControl>
              <FormControl>
                <FormLabel>{i18n.t("stats.fields.metabolicAge", "Âge métabolique")}</FormLabel>
                <DecimalQuantityInput
                  value={form?.body?.metabolicAge ?? ""}
                  onChange={(value) => setField("body.metabolicAge", value)}
                  bg={panelBg}
                />
              </FormControl>
              <FormControl>
                <FormLabel>{i18n.t("stats.fields.visceralFat", "Graisse viscérale")}</FormLabel>
                <DecimalQuantityInput
                  value={form?.body?.visceralFatScore ?? ""}
                  onChange={(value) => setField("body.visceralFatScore", value)}
                  bg={panelBg}
                />
              </FormControl>
            </SimpleGrid>
            </Box>
          </Box>
        </Box>

        <Box {...sectionCardProps} p={{ base: 3, md: 5 }} bg={sectionAmberBg} borderColor={sectionAmberBorder} borderRadius="22px" position="relative" overflow="hidden" gridColumn={{ base: "auto", xl: "1 / span 2" }}>
          <Box position="absolute" insetY={0} left={0} w="4px" bg={accentAmber} opacity={0.85} />
          <HStack justify="space-between" align="start" gap={3} flexWrap="wrap" mb={{ base: 3, md: 4 }}>
            <HStack align="start" spacing={3}>
              <Box w={{ base: "36px", md: "42px" }} h={{ base: "36px", md: "42px" }} borderRadius="14px" display="grid" placeItems="center" bg={visualAmberBg} color={accentAmber} fontWeight="600" flexShrink={0}>
                03
              </Box>
              <Box>
                <Text fontSize="xs" fontWeight="600" letterSpacing="0.08em" color={accentAmber} textTransform="uppercase">{i18n.t("auto.NutritionAssessmentEditor.etape_3", "ÉTAPE 3")}</Text>
                <Heading size="sm" mt={1}>{i18n.t("auto.NutritionAssessmentEditor.contexte_medical_2", "Contexte médical")}</Heading>
                <Text display={{ base: "none", md: "block" }} fontSize="sm" color={mutedText} mt={1}>{i18n.t("auto.NutritionAssessmentEditor.les_antecedents_et_pathologies_affinent_ensuite_l_", "Les antécédents et pathologies affinent ensuite l’interprétation du dossier.")}</Text>
              </Box>
            </HStack>
            <Badge display={{ base: "none", md: "inline-flex" }} colorScheme="orange" variant="subtle" px={3} py={1} borderRadius="full">{i18n.t("auto.NutritionAssessmentEditor.contexte_clinique", "Contexte clinique")}</Badge>
          </HStack>

          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.antecedents_medicaux", "Antécédents médicaux")}</FormLabel>
              <Input
                value={form?.medical?.antecedentsMedicaux || ""}
                onChange={(e) => setField("medical", { ...(form.medical || {}), antecedentsMedicaux: e.target.value })}
                bg={subtleBg}
              />
            </FormControl>

            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.antecedents_nutritionnels", "Antécédents nutritionnels")}</FormLabel>
              <Input
                value={form?.medical?.antecedentsNutritionnels || ""}
                onChange={(e) => setField("medical", { ...(form.medical || {}), antecedentsNutritionnels: e.target.value })}
                bg={subtleBg}
              />
            </FormControl>

            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.pathologies_multi_choix", "Pathologies (multi-choix)")}</FormLabel>
              <MultiSelectTags
                options={PATHOLOGIES}
                value={pathologies}
                onChange={setPathologies}
                placeholder={i18n.t("auto.NutritionAssessmentEditor.selectionner_une_pathologie", "Sélectionner une pathologie…")}
                exclusiveNoneValue="Aucune"
                helperText={i18n.t("auto.NutritionAssessmentEditor.si_aucune_selectionnee_les_autres_choix_sont_desactives", "Si “Aucune” est sélectionné, les autres choix sont désactivés.")}
              />

              {isPathoSelected("Diabète") && (
                <Box mt={3}>
                  <FormLabel fontSize="sm">{i18n.t("auto.NutritionAssessmentEditor.diabete_precision", "Diabète — précision")}</FormLabel>
                  <Select
                    value={medicalDetails.diabeteType || ""}
                    onChange={(e) => setMedicalDetail("diabeteType", e.target.value)}
                    bg={subtleBg}
                  >
                    <option value="">—</option>
                    {DIABETE_DETAILS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </Select>

                  {medicalDetails.diabeteType === "Autre" && (
                    <Input
                      mt={2}
                      placeholder={i18n.t("auto.NutritionAssessmentEditor.precisez", "Précisez…")}
                      value={medicalDetails.diabeteAutre || ""}
                      onChange={(e) => setMedicalDetail("diabeteAutre", e.target.value)}
                      bg={subtleBg}
                    />
                  )}
                </Box>
              )}

              {isPathoSelected("Troubles digestifs") && (
                <Box mt={3}>
                  <FormLabel fontSize="sm">{i18n.t("auto.NutritionAssessmentEditor.troubles_digestifs_precision", "Troubles digestifs — précision")}</FormLabel>
                  <Select
                    value={medicalDetails.digestifType || ""}
                    onChange={(e) => setMedicalDetail("digestifType", e.target.value)}
                    bg={subtleBg}
                  >
                    <option value="">—</option>
                    {DIGESTIVE_DETAILS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </Select>

                  {medicalDetails.digestifType === "Autre" && (
                    <Input
                      mt={2}
                      placeholder={i18n.t("auto.NutritionAssessmentEditor.precisez", "Précisez…")}
                      value={medicalDetails.digestifAutre || ""}
                      onChange={(e) => setMedicalDetail("digestifAutre", e.target.value)}
                      bg={subtleBg}
                    />
                  )}
                </Box>
              )}

              {isPathoSelected("TCA (Troubles du comportement alimentaire)") && (
                <Box mt={3}>
                  <FormLabel fontSize="sm">{i18n.t("auto.NutritionAssessmentEditor.tca_precision", "TCA — précision")}</FormLabel>
                  <Select
                    value={medicalDetails.tcaType || ""}
                    onChange={(e) => setMedicalDetail("tcaType", e.target.value)}
                    bg={subtleBg}
                  >
                    <option value="">—</option>
                    {TCA_DETAILS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </Select>

                  {medicalDetails.tcaType === "Autre" && (
                    <Input
                      mt={2}
                      placeholder={i18n.t("auto.NutritionAssessmentEditor.precisez", "Précisez…")}
                      value={medicalDetails.tcaAutre || ""}
                      onChange={(e) => setMedicalDetail("tcaAutre", e.target.value)}
                      bg={subtleBg}
                    />
                  )}
                </Box>
              )}
            </FormControl>

            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.tabac_nb_jour", "Tabac (nb/jour)")}</FormLabel>
              <Input
                inputMode="numeric"
                value={form?.medical?.tabacParJour ?? ""}
                onChange={(e) => setField("medical", { ...(form.medical || {}), tabacParJour: toNumber(e.target.value) })}
                bg={subtleBg}
              />
            </FormControl>

            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.allergies_intolerances", "Allergies / intolérances")}</FormLabel>
              <Input
                value={form?.medical?.allergies || ""}
                onChange={(e) => setField("medical", { ...(form.medical || {}), allergies: e.target.value })}
                bg={subtleBg}
              />
            </FormControl>

            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.aliments_interdits_a_eviter", "Aliments interdits / à éviter")}</FormLabel>
              <MultiSelectTags
                options={FOOD_EXCLUSIONS}
                value={foodExclusions}
                onChange={(next) =>
                  setField("medical", {
                    ...(form.medical || {}),
                    foodExclusions: Array.isArray(next) ? next : [],
                  })
                }
                placeholder={i18n.t("auto.NutritionAssessmentEditor.selectionner_les_exclusions", "Sélectionner les exclusions…")}
                exclusiveNoneValue="Aucune"
                helperText={i18n.t("auto.NutritionAssessmentEditor.choix_repris_par_ration_auto_menu", "Ces choix sont repris ensuite par la ration auto et le menu.")}
              />
            </FormControl>

            <FormControl gridColumn={{ base: "auto", md: "1 / span 2" }}>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.precisions_alimentaires_preferences_patient", "Précisions alimentaires / préférences patient")}</FormLabel>
              <Textarea
                value={form?.medical?.foodNotes || ""}
                onChange={(e) =>
                  setField("medical", {
                    ...(form.medical || {}),
                    foodNotes: e.target.value,
                  })
                }
                bg={subtleBg}
                minH="92px"
                placeholder={i18n.t("auto.NutritionAssessmentEditor.exemple_n_aime_pas_le_poisson_evite_les_plats_epic", "Exemple : n’aime pas le poisson, évite les plats épicés, préfère petit-déjeuner salé, contraintes religieuses, aliments déclencheurs digestifs…")}
              />
              <Text fontSize="sm" color={mutedText} mt={1}>{i18n.t("auto.NutritionAssessmentEditor.sert_de_rappel_clinique_pour_eviter_les_informatio", "Sert de rappel clinique pour éviter les informations parasites et garder les choix alimentaires cohérents.")}</Text>
            </FormControl>

            <Box
              as="details"
              gridColumn={{ base: "auto", md: "1 / span 2" }}
              borderWidth="1px"
              borderColor={borderColor}
              borderRadius="md"
              bg={panelBg}
              sx={{
                "& summary": { cursor: "pointer", listStyle: "none" },
                "& summary::-webkit-details-marker": { display: "none" },
              }}
            >
              <HStack as="summary" justify="space-between" align="start" gap={3} flexWrap="nowrap" p={{ base: 3, md: 4 }}>
                <Box>
                  <Heading size="sm">{i18n.t("auto.NutritionAssessmentEditor.micronutrition", "Micronutrition")}</Heading>
                  <Text display={{ base: "none", md: "block" }} fontSize="sm" color={mutedText} mt={1}>{i18n.t("auto.NutritionAssessmentEditor.reperes_rapides_pour_orienter_les_priorites_de_fib", "Repères rapides pour orienter les priorités de fibres, minéraux, vitamines et hydratation.")}</Text>
                </Box>
                <ChevronDownIcon boxSize={6} aria-hidden="true" />
              </HStack>
              <Box px={4} pb={4}>
              <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                <FormControl>
                  <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.fatigue_energie", "Fatigue / énergie")}</FormLabel>
                  <Select
                    value={form?.medical?.microFatigue || ""}
                    onChange={(e) => setField("medical", { ...(form.medical || {}), microFatigue: e.target.value })}
                    bg={subtleBg}
                  >
                    <option value="">—</option>
                    <option value="Non">{i18n.t("common.no", "Non")}</option>
                    <option value="Occasionnelle">{i18n.t("auto.NutritionAssessmentEditor.occasionnelle", "Occasionnelle")}</option>
                    <option value="Fréquente">{i18n.t("auto.NutritionAssessmentEditor.frequente", "Fréquente")}</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.sommeil_recuperation", "Sommeil / récupération")}</FormLabel>
                  <Select
                    value={form?.medical?.microSleep || ""}
                    onChange={(e) => setField("medical", { ...(form.medical || {}), microSleep: e.target.value })}
                    bg={subtleBg}
                  >
                    <option value="">—</option>
                    <option value="Bon">{i18n.t("auto.NutritionAssessmentEditor.bon", "Bon")}</option>
                    <option value="Irrégulier">{i18n.t("auto.NutritionAssessmentEditor.irregulier", "Irrégulier")}</option>
                    <option value="Difficile">{i18n.t("auto.NutritionAssessmentEditor.difficile", "Difficile")}</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.digestion_transit", "Digestion / transit")}</FormLabel>
                  <Select
                    value={form?.medical?.microDigestion || ""}
                    onChange={(e) => setField("medical", { ...(form.medical || {}), microDigestion: e.target.value })}
                    bg={subtleBg}
                  >
                    <option value="">—</option>
                    <option value="RAS">RAS</option>
                    <option value="Ballonnements">{i18n.t("auto.NutritionAssessmentEditor.ballonnements", "Ballonnements")}</option>
                    <option value="Transit ralenti">{i18n.t("auto.NutritionAssessmentEditor.transit_ralenti", "Transit ralenti")}</option>
                    <option value="Transit accéléré">{i18n.t("auto.NutritionAssessmentEditor.transit_accelere", "Transit accéléré")}</option>
                  </Select>
                </FormControl>

                <FormControl>
                  <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.crampes_douleurs_musculaires", "Crampes / douleurs musculaires")}</FormLabel>
                  <Select
                    value={form?.medical?.microCramps || ""}
                    onChange={(e) => setField("medical", { ...(form.medical || {}), microCramps: e.target.value })}
                    bg={subtleBg}
                  >
                    <option value="">—</option>
                    <option value="Non">{i18n.t("common.no", "Non")}</option>
                    <option value="Parfois">{i18n.t("auto.NutritionAssessmentEditor.parfois", "Parfois")}</option>
                    <option value="Souvent">{i18n.t("auto.NutritionAssessmentEditor.souvent", "Souvent")}</option>
                  </Select>
                </FormControl>

                <FormControl gridColumn={{ base: "auto", md: "1 / span 2" }}>
                  <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.notes_micronutrition", "Notes micronutrition")}</FormLabel>
                  <Textarea
                    value={form?.medical?.microNotes || ""}
                    onChange={(e) => setField("medical", { ...(form.medical || {}), microNotes: e.target.value })}
                    bg={subtleBg}
                    minH="80px"
                    placeholder={i18n.t("auto.NutritionAssessmentEditor.exemple_chute_de_cheveux_ongles_fragiles_envies_su", "Exemple : chute de cheveux, ongles fragiles, envies sucrées, exposition solaire faible, hydratation faible…")}
                  />
                </FormControl>
              </SimpleGrid>
              </Box>
            </Box>

            <FormControl>
              <FormLabel>{i18n.t("auto.NutritionAssessmentEditor.etes_vous_reglee", "Avez-vous des menstruations ?")}</FormLabel>
              <Select
                value={form?.medical?.reglee || ""}
                onChange={(e) => setField("medical", { ...(form.medical || {}), reglee: e.target.value })}
                bg={subtleBg}
              >
                <option value="">—</option>
                <option value="Oui">{i18n.t("common.yes", "Oui")}</option>
                <option value="Non">{i18n.t("common.no", "Non")}</option>
                <option value="N/A">{i18n.t("auto.NutritionAssessmentEditor.n_a", "N/A")}</option>
              </Select>
            </FormControl>
          </SimpleGrid>
        </Box>
        </SimpleGrid>

        <Box
          position={{ base: "static", md: "sticky" }}
          bottom="0"
          bg={actionBg}
          borderTopWidth="1px"
          borderColor={actionBorder}
          borderRadius={0}
          boxShadow="none"
          zIndex={10}
          px={0}
          py={3}
        >
          <HStack justify="flex-end" gap={3} flexWrap="nowrap">
            <HStack spacing={3} flexWrap="nowrap" justify="flex-end">
              <Button
                colorScheme="blue"
                onClick={onSaveAndNext}
                isLoading={profileSaving}
                isDisabled={!profileReady}
              >
                {i18n.t("auto.NutritionAssessmentEditor.etape_suivante", "Étape suivante")}
              </Button>
            </HStack>
          </HStack>
        </Box>
      </Stack>
    </Box>
  );
}
