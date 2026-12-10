import i18n from "i18next";
import { initReactI18next } from "react-i18next";

const en = {
  home: "Home", catalogue: "Catalogue", author: "About the author", contact: "Contact on WhatsApp",
  signIn: "Sign in", register: "Create account", account: "Account", language: "Language",
  title: "Find your next read", intro: "Explore the catalogue and read a free sample.",
  browse: "Browse books", search: "Search books", searchButton: "Search", category: "Category", all: "All categories",
  free: "Free", loading: "Loading…", loadError: "This page could not load.", retry: "Try again",
  empty: "No books match your search.", emptyStore: "No books have been published yet.",
  previous: "Previous", next: "Next", page: "Page {{page}}", back: "Back to catalogue",
  share: "Share on WhatsApp", read: "Read free sample", sample: "Free sample",
  sampleText: "Read page text", sampleDownload: "Download free sample",
  readerPage: "Page {{page}} of {{total}}", pageImage: "Sample page {{page}}",
  sampleError: "The sample could not be opened.", missing: "This book is unavailable.",
};
const sw: typeof en = {
  home: "Mwanzo", catalogue: "Orodha ya vitabu", author: "Kuhusu mwandishi", contact: "Wasiliana nasi kupitia WhatsApp",
  signIn: "Ingia", register: "Fungua akaunti", account: "Akaunti", language: "Lugha",
  title: "Pata kitabu chako kijacho", intro: "Chunguza orodha ya vitabu na usome sampuli ya bure.",
  browse: "Tazama vitabu", search: "Tafuta vitabu", searchButton: "Tafuta", category: "Aina ya kitabu", all: "Aina zote",
  free: "Bure", loading: "Inapakia…", loadError: "Ukurasa huu haukuweza kupakiwa.", retry: "Jaribu tena",
  empty: "Hakuna vitabu vinavyolingana na utafutaji wako.", emptyStore: "Hakuna vitabu vilivyochapishwa bado.",
  previous: "Iliyotangulia", next: "Inayofuata", page: "Ukurasa wa {{page}}", back: "Rudi kwenye orodha ya vitabu",
  share: "Shiriki kupitia WhatsApp", read: "Soma sampuli ya bure", sample: "Sampuli ya bure",
  sampleText: "Soma maandishi ya ukurasa", sampleDownload: "Pakua sampuli ya bure",
  readerPage: "Ukurasa wa {{page}} kati ya {{total}}", pageImage: "Ukurasa wa sampuli {{page}}",
  sampleError: "Sampuli haikuweza kufunguliwa.", missing: "Kitabu hiki hakipatikani.",
};
function initialLanguage() {
  try { return localStorage.getItem("kurasa-language") === "sw" ? "sw" : "en"; }
  catch { return "en"; }
}
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, sw: { translation: sw } },
  lng: initialLanguage(), fallbackLng: "en", interpolation: { escapeValue: false },
});
export default i18n;
