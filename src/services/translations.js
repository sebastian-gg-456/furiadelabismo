import { DE, EN, ES, PT } from "../enums/languages.js";

// Traducila: cliente central para cargar y resolver frases del juego.
const PROJECT_ID = "55c0d661-e336-4afb-82f9-fbe78381e1ab";
const LANGUAGE_STORAGE_KEY = "gameLanguage";
const TRANSLATIONS_STORAGE_KEY = "translations";

let translations = null;

let language = ES;

function normalizeLanguage(lang) {
  if (!lang || typeof lang !== "string") return ES;
  return lang.trim().toLowerCase() || ES;
}

function normalizeKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2000-\u206f\u2e00-\u2e7f\u3000-\u303f¡¿!?,.;:()[\]{}<>"'`´~^|\\/\-]/g, "")
    .replace(/\s+/g, " ");
}

function findTranslation(words, key) {
  if (!Array.isArray(words)) return null;

  const exact = words.find((item) => item.key === key);
  if (exact && exact.translate) return exact.translate;

  const normalizedKey = normalizeKey(key);
  const normalized = words.find((item) => normalizeKey(item.key) === normalizedKey);
  return normalized && normalized.translate ? normalized.translate : null;
}

function readCachedTranslations() {
  try {
    const locals = localStorage.getItem(TRANSLATIONS_STORAGE_KEY);
    return locals ? JSON.parse(locals) : null;
  } catch (e) {
    return null;
  }
}

function persistTranslations(data) {
  try {
    localStorage.setItem(TRANSLATIONS_STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    // ignore storage errors
  }
}

function persistLanguage(lang) {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch (e) {
    // ignore storage errors
  }
}

export function getCurrentLanguage() {
  return language;
}

export function getSupportedLanguages() {
  return [ES, EN, PT, DE];
}

export async function getTranslations(lang, callback) {
  language = normalizeLanguage(lang);
  persistLanguage(language);
  translations = null;

  if (language === ES) {
    try {
      localStorage.removeItem(TRANSLATIONS_STORAGE_KEY);
    } catch (e) {
      // ignore storage errors
    }
    return callback ? callback() : false;
  }

  try {
    const response = await fetch(
      `https://traducila.vercel.app/api/translations/${PROJECT_ID}/${language}`,
      { cache: "no-store" }
    );

    if (!response.ok) {
      throw new Error(`Traducila responded with status ${response.status}`);
    }

    // FIREBASE Y TRADUCILA: aquí llega el JSON esperado con data.words, key y translate.
    const data = await response.json();

    if (!data || typeof data !== "object") {
      throw new Error("Traducila returned an invalid payload");
    }

    translations = data;
    persistTranslations(data);

    if (callback) callback();
    return data;
  } catch (error) {
    console.warn("Failed to load translations from Traducila", error);
    translations = readCachedTranslations();

    if (callback) callback();
    return translations;
  }
}

export function getPhrase(key) {
  if (!translations) {
    translations = readCachedTranslations();
  }

  // FIREBASE Y TRADUCILA: de aquí sale la búsqueda dentro de data.words.
  const keys = translations?.data?.words;
  const phrase = findTranslation(keys, key);
  return phrase || key;
}

export function translateText(text) {
  if (text === null || text === undefined) return "";

  return getPhrase(String(text));
}
