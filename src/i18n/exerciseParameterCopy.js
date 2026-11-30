import { EXERCISE_PARAMETER_LABELS } from '../utils/exerciseParameterOrder.js';
const rows = {
fr: EXERCISE_PARAMETER_LABELS,
en: ['Sets','Repetitions','Load (kg)','Duration (min:sec)','Distance','Speed','Pace','Heart rate','Cadence (rpm)','Incline (%)','Resistance','Watts','Calorie target','Tempo','Intensity','Rest (min:sec)'],
es: ['Series','Repeticiones','Carga (kg)','Duración (min:seg)','Distancia','Velocidad','Ritmo','Frecuencia cardíaca','Cadencia (rpm)','Inclinación (%)','Resistencia','Vatios','Objetivo de calorías','Tempo','Intensidad','Descanso (min:seg)'],
it: ['Serie','Ripetizioni','Carico (kg)','Durata (min:sec)','Distanza','Velocità','Passo','Frequenza cardiaca','Cadenza (rpm)','Inclinazione (%)','Resistenza','Watt','Obiettivo calorie','Tempo','Intensità','Recupero (min:sec)'],
de: ['Sätze','Wiederholungen','Gewicht (kg)','Dauer (Min:Sek)','Distanz','Geschwindigkeit','Pace','Herzfrequenz','Trittfrequenz (U/min)','Steigung (%)','Widerstand','Watt','Kalorienziel','Tempo','Intensität','Pause (Min:Sek)'],
ru: ['Подходы','Повторения','Вес (кг)','Длительность (мин:сек)','Расстояние','Скорость','Темп бега','Частота пульса','Каденс (об/мин)','Наклон (%)','Сопротивление','Ватты','Целевые калории','Темп','Интенсивность','Отдых (мин:сек)'],
ar: ['المجموعات','التكرارات','الوزن (كغ)','المدة (دقيقة:ثانية)','المسافة','السرعة','وتيرة الجري','معدل ضربات القلب','الإيقاع (دورة/دقيقة)','الميل (%)','المقاومة','واط','السعرات المستهدفة','إيقاع الحركة','الشدة','الراحة (دقيقة:ثانية)'],
};
export function exerciseParameterLabel(label, language = 'fr') {
  const index = EXERCISE_PARAMETER_LABELS.indexOf(label);
  return index < 0 ? label : (rows[language.split('-')[0]] || rows.fr)[index];
}
