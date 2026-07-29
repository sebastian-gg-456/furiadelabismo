import { DE, EN, ES, PT } from "../enums/languages.js";

const PROJECT_ID = "55c0d661-e336-4afb-82f9-fbe78381e1ab";

let translations = null;

let language = ES;

export function getCurrentLanguage() {
  return language;
}

export function getSupportedLanguages() {
  return [ES, EN, PT, DE];
}

export async function getTranslations(lang, callback) {
  localStorage.clear();

  translations = null;

  language = lang;

  if (language === ES) {
    return callback ? callback() : false;
  }

  return await fetch(
    `https://traducila.vercel.app/api/translations/${PROJECT_ID}/${language}`
  )
    .then((response) => response.json())
    .then((data) => {
      localStorage.setItem("translations", JSON.stringify(data));

      translations = data;

      if (callback) callback();
    });
}

export function getPhrase(key) {
  if (!translations) {
    const locals = localStorage.getItem("translations");

    translations = locals ? JSON.parse(locals) : null;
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
