import { DE, EN, ES, PT } from "../enums/languages.js";

const PROJECT_ID = "55c0d661-e336-4afb-82f9-fbe78381e1ab";
const LANGUAGE_STORAGE_KEY = "gameLanguage";
const TRANSLATIONS_STORAGE_KEY = "translations";

let translations = null;

let language = ES;

function normalizeLanguage(lang) {
  if (!lang || typeof lang !== "string") return ES;
  return lang.trim().toLowerCase() || ES;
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
      `https://traducila.vercel.app/api/translations/${PROJECT_ID}/${language}`
    );

    if (!response.ok) {
      throw new Error(`Traducila responded with status ${response.status}`);
    }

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

  let phrase = key;

  const keys = translations?.data?.words;

  if (keys && Array.isArray(keys)) {
    const translation = keys.find((item) => item.key === key);

    if (translation && translation.translate) {
      phrase = translation.translate;
    }
  }

  return phrase;
}

export function translateText(text) {
  if (text === null || text === undefined) return "";

  const source = String(text);
  const exact = getPhrase(source);
  if (exact !== source) return exact;

  return source
    .split(/(\s+|[^\p{L}\p{N}ÁÉÍÓÚáéíóúÑñüÜ]+)/u)
    .map((part) => {
      if (!part || /^\s+$/.test(part)) return part;
      if (/^[^\p{L}\p{N}ÁÉÍÓÚáéíóúÑñüÜ]+$/u.test(part)) return part;
      return getPhrase(part);
    })
    .join("");
}
