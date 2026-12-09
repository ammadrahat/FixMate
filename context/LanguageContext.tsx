import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type AppLanguage = 'en' | 'ur';

const LANG_STORAGE_KEY = '@fixmate_language';

const TRANSLATIONS: Record<AppLanguage, Record<string, string>> = {
  en: {
    findAndBook: 'Find & Book Services',
    aiDiagnose: 'AI Snap & Price',
    urgentTitle: 'Need an Emergency Fix?',
    urgentSubtitle:
      'Get a verified technician within 45 minutes in Rawalpindi, Islamabad, Lahore & Karachi — with 15-Day Warranty.',
    bookFastFix: 'Book Fast Fix',
    serviceCategories: 'Service Categories',
    viewCatalog: 'View Catalog',
    guaranteeTitle: 'The FixMate Guarantee',
    myOrders: 'My Orders',
    availableForJobs: 'Available for New Jobs',
    currentlyOffline: 'Currently Offline (Busy)',
  },
  ur: {
    findAndBook: 'سروسز تلاش اور بُک کریں',
    aiDiagnose: 'AI تشخیص و قیمت',
    urgentTitle: 'فوری مرمت کی ضرورت ہے؟',
    urgentSubtitle:
      'راولپنڈی، اسلام آباد، لاہور اور کراچی میں 45 منٹ میں تصدیق شدہ استاد بلائیں — 15 دن کی وارنٹی کے ساتھ۔',
    bookFastFix: 'فوری بُکنگ کریں',
    serviceCategories: 'سروس کی اقسام',
    viewCatalog: 'مکمل فہرست',
    guaranteeTitle: 'فکس میٹ کی گارنٹی',
    myOrders: 'میرے آرڈرز',
    availableForJobs: 'نئے کام کے لیے دستیاب',
    currentlyOffline: 'فی الحال آف لائن',
  },
};

interface LanguageContextType {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  toggleLanguage: () => Promise<void>;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType>({
  language: 'en',
  setLanguage: async () => {},
  toggleLanguage: async () => {},
  t: (key) => TRANSLATIONS.en[key] || key,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLangState] = useState<AppLanguage>('en');

  useEffect(() => {
    AsyncStorage.getItem(LANG_STORAGE_KEY)
      .then((val) => {
        if (val === 'en' || val === 'ur') setLangState(val);
      })
      .catch(() => {});
  }, []);

  const setLanguage = async (lang: AppLanguage) => {
    setLangState(lang);
    await AsyncStorage.setItem(LANG_STORAGE_KEY, lang).catch(() => {});
  };

  const toggleLanguage = async () => {
    await setLanguage(language === 'en' ? 'ur' : 'en');
  };

  const t = (key: string) => TRANSLATIONS[language][key] || TRANSLATIONS.en[key] || key;

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
