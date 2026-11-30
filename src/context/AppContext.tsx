import React, { createContext, useContext, useEffect, useState, useMemo, useRef } from 'react';
import {
  AttendanceRecord,
  CashMovement,
  CLASSROOM_LABELS,
  ClassroomInfo,
  ClassroomKey,
  DEFAULT_AVAILABLE_ROLES,
  DEFAULT_CLASSROOMS,
  doLessonsOverlap,
  ExpenseCategory,
  generateInitialAttendance,
  INITIAL_CASH_MOVEMENTS,
  INITIAL_EXPENSE_CATEGORIES,
  INITIAL_LESSONS,
  INITIAL_PROFILES,
  INITIAL_SUBJECT_NOTES,
  INITIAL_VIDEO_NOTICES,
  INITIAL_LIBRARY_BOOKS,
  isProtectedSegreteriaMember,
  isProtectedSuperAdmin,
  isProtectedAmministrativo7726,
  isProtectedPresidenzaCinus,
  isCdMemberProfile,
  isValidCdPassword,
  CD_MASTER_PASSWORD,
  Lesson,
  Profile,
  sanitizeSimultaneousAttendance,
  SubjectDidacticNote,
  getSubjectMeta,
  VideoNotice,
  LibraryBook,
} from '../data/initialData';

export type CassaRecord = CashMovement;
import { playSuccessSound } from '../utils/soundAndPdf';
import {
  PermissionLevel,
  RolePermissionsMap,
  DEFAULT_ROLE_PERMISSIONS,
  computeUserSectionPermission,
  isAmministrativoOrAdmin,
  canAccessPiccolaCassa,
  isPiccolaCassaFullAdmin,
  isPiccolaCassaAmministrativoViewer,
} from '../data/permissionsData';
import {
  Excursion,
  ExcursionPayment,
  ExcursionAdjustment,
  INITIAL_EXCURSIONS,
  INITIAL_EXCURSION_PAYMENTS,
  INITIAL_EXCURSION_ADJUSTMENTS,
} from '../data/lezioniCampoData';
import {
  ElectricBill,
  INITIAL_ELECTRIC_BILLS,
} from '../data/bolletteData';
import {
  BilancioEsercizio,
  BilancioConto,
  BilancioPreventivoRow,
  LiquiditaSetting,
  LiquiditaRiga,
  INITIAL_BILANCI,
  INITIAL_BILANCIO_CONTI,
  INITIAL_BILANCIO_PREVENTIVO,
  INITIAL_LIQUIDITA_SETTINGS,
  INITIAL_LIQUIDITA_RIGHE,
} from '../data/bilancioData';
import {
  TipoAttivitaEvento,
  Evento,
  PrenotazioneEvento,
  INITIAL_TIPI_ATTIVITA,
  INITIAL_EVENTI,
  INITIAL_PRENOTAZIONI,
  calcolaPostiOccupatiConfermati,
  calcolaPostiResiduiOnline,
  calcolaPostiInAttesa,
  calcolaStatoLiveEvento,
} from '../data/eventiData';

export type FontScale = 'normal' | 'large' | 'xlarge';
export type AppSection =
  | 'menu'
  | 'presenze'
  | 'piccola_cassa'
  | 'admin_dashboard'
  | 'anagrafica_soci'
  | 'biblioteca'
  | 'avvisi_video'
  | 'eliminacode'
  | 'autorizzazioni'
  | 'lezioni_campo'
  | 'bollette'
  | 'bilancio'
  | 'prenotazione_eventi'
  | 'report';

export interface QueueItem {
  number: number;
  name: string;
  cardNumber?: string;
  notes?: string;
}

export interface QueueState {
  title: string;
  currentNumber: number;
  items: QueueItem[];
  callPulse: number;
  updatedAt: number;
  pdfFileName?: string;
  standbyMode?: 'none' | 'waiting' | 'paused' | 'closed';
  standbyMessage?: string;
}

export interface ImportedMemberRow {
  member_number: string;
  first_name: string;
  last_name: string;
  sede: 'Quartu' | 'Soleminis';
  roleName: string;
  email?: string;
  phone?: string;
}

export interface LiveFeedEvent {
  id: string;
  timestamp: string;
  memberNumber: string;
  memberName: string;
  classroom: ClassroomKey;
  subject: string;
  action: 'stamp' | 'cancel' | 'assisted';
}

interface CloudDbSnapshot {
  profiles: Profile[];
  availableRoles?: string[];
  profilesUpdatedAt?: number;
  expenseCategories?: ExpenseCategory[];
  deletedExpenseCategoryIds?: string[];
  expenseCategoriesUpdatedAt?: number;
  cashMovements?: CashMovement[];
  deletedCashMovementIds?: string[];
  cashOpeningBalance?: number;
  cashUpdatedAt?: number;
  lessons: Lesson[];
  lessonsUpdatedAt?: number;
  videoNotices?: VideoNotice[];
  videoNoticesUpdatedAt?: number;
  libraryBooks?: LibraryBook[];
  libraryBooksUpdatedAt?: number;
  rolePermissions?: RolePermissionsMap;
  rolePermissionsUpdatedAt?: number;
  excursions?: Excursion[];
  excursionPayments?: ExcursionPayment[];
  excursionAdjustments?: ExcursionAdjustment[];
  excursionsUpdatedAt?: number;
  electricBills?: ElectricBill[];
  electricBillsUpdatedAt?: number;
  bilanci?: BilancioEsercizio[];
  bilancioConti?: BilancioConto[];
  bilancioPreventivo?: BilancioPreventivoRow[];
  liquiditaSettings?: LiquiditaSetting[];
  liquiditaRighe?: LiquiditaRiga[];
  bilancioUpdatedAt?: number;
  eventiTipologie?: TipoAttivitaEvento[];
  eventi?: Evento[];
  eventiPrenotazioni?: PrenotazioneEvento[];
  eventiUpdatedAt?: number;
  attendance: AttendanceRecord[];
  subjectNotes: SubjectDidacticNote[];
  visualHeadcounts: Record<ClassroomKey, number>;
  liveFeed: LiveFeedEvent[];
  queueState?: QueueState;
  updatedAt: string;
}

interface AppContextType {
  currentUser: Profile | null;
  isSuperAdmin: boolean;
  isCDMember: boolean;
  isDidatticaMember: boolean;
  isSegreteriaMember: boolean;
  isAmministrativoMember: boolean;
  activeSection: AppSection;
  setActiveSection: (sec: AppSection) => void;
  profiles: Profile[];
  availableRoles: string[];
  addCustomRole: (roleName: string) => { ok: boolean; message?: string };
  toggleMemberCD: (userId: string, isCd: boolean) => void;
  toggleMemberRole: (userId: string, roleName: string) => void;
  importMembersBatch: (rows: ImportedMemberRow[]) => { added: number; updated: number };
  expenseCategories: ExpenseCategory[];
  addExpenseCategory: (name: string, description?: string) => void;
  updateExpenseCategory: (id: string, data: Partial<ExpenseCategory>) => void;
  deleteExpenseCategory: (id: string) => void;
  cashMovements: CashMovement[];
  cashOpeningBalance: number;
  setCashOpeningBalance: (amount: number) => void;
  addCashMovement: (movement: Omit<CashMovement, 'id' | 'created_at'>) => CashMovement;
  updateCashMovement: (id: string, data: Partial<CashMovement>) => void;
  deleteCashMovement: (id: string) => void;
  importCashMovements: (movements: CashMovement[], replaceAll?: boolean) => void;
  lessons: Lesson[];
  classrooms: ClassroomInfo[];
  addClassroom: (room: Omit<ClassroomInfo, 'key'> & { key?: string }) => ClassroomInfo;
  updateClassroom: (key: string, data: Partial<ClassroomInfo>) => void;
  deleteClassroom: (key: string) => void;
  getClassroomLabel: (key: string) => string;
  attendance: AttendanceRecord[];
  subjectNotes: SubjectDidacticNote[];
  visualHeadcounts: Record<ClassroomKey, number>;
  liveFeed: LiveFeedEvent[];
  queueState: QueueState;
  updateQueueState: (updater: (prev: QueueState) => QueueState) => void;
  cloudConnected: boolean;
  connectedDevices: number;
  lastCloudSync: string | null;
  publicUrl: string | null;
  fontScale: FontScale;
  setFontScale: (scale: FontScale) => void;
  lightTheme: boolean;
  setLightTheme: (val: boolean) => void;
  voiceEnabled: boolean;
  setVoiceEnabled: (val: boolean) => void;
  // Time simulator for testing any day/time
  isSimulatingTime: boolean;
  setIsSimulatingTime: (val: boolean) => void;
  effectiveDay: number;
  setSimulatedDay: (day: number) => void;
  effectiveTime: string;
  setSimulatedTime: (time: string) => void;
  // Active lessons right now
  activeLessons: Lesson[];
  getActiveLessonForRoom: (room: ClassroomKey) => Lesson | null;
  getTodayAttendanceCountForLesson: (lessonId: string) => number;
  getTodayAttendancesForRoom: (room: ClassroomKey) => AttendanceRecord[];
  myTodayAttendance: AttendanceRecord[];
  // Auth
  signInMember: (
    memberCardNumber: string,
    password?: string
  ) => {
    error: string | null;
    requiresPassword?: boolean;
    targetProfile?: Profile;
    isCdDirectAccess?: boolean;
  };
  signInAdmin: (secretCode: string) => { error: string | null };
  signOut: () => void;
  rememberedMember: RememberedMemberInfo | null;
  quickLoginRemembered: () => { ok: boolean; error?: string };
  forgetRememberedMember: () => void;
  updateMyPassword: (newPin: string | null) => { ok: boolean; message?: string };
  adminSetMemberPassword: (userId: string, newPin: string | null) => { ok: boolean; message?: string };
  // Member actions
  registerAttendance: (room: ClassroomKey) => { ok: boolean; message: string; attendanceId?: string; lesson?: Lesson };
  registerAssistedAttendance: (room: ClassroomKey, memberCardNumber: string) => { ok: boolean; message: string };
  cancelAttendance: (attendanceId: string) => void;
  rateAttendance: (attendanceId: string, rating: 1 | 2 | 3) => void;
  // Live Classroom Headcount
  setRoomVisualHeadcount: (room: ClassroomKey, count: number) => void;
  // Admin actions
  addMember: (member_number: string, full_name: string, sede: 'Quartu' | 'Soleminis', phone?: string, is_cd?: boolean, roles?: string[], email?: string) => { ok: boolean; message?: string };
  updateMember: (id: string, data: Partial<Profile>) => void;
  deleteMember: (id: string) => void;
  deleteMembersBatch: (ids: string[]) => void;
  addLesson: (lesson: Omit<Lesson, 'id'>) => void;
  updateLesson: (id: string, data: Partial<Lesson>) => void;
  deleteLesson: (id: string) => void;
  importLessonsBatch: (newLessons: Omit<Lesson, 'id'>[], mode: 'replace' | 'append') => { count: number };
  // Avvisi Video (Proiezione Monitor, Ticker, Slide)
  videoNotices: VideoNotice[];
  videoNoticesUpdatedAt: number;
  addVideoNotice: (notice: Omit<VideoNotice, 'id' | 'createdAt'>) => Promise<boolean>;
  updateVideoNotice: (id: string, data: Partial<VideoNotice>) => void;
  deleteVideoNotice: (id: string) => void;
  reorderVideoNotices: (reordered: VideoNotice[]) => void;
  // Biblioteca (Catalogo Libri per tutti i soci)
  libraryBooks: LibraryBook[];
  libraryBooksUpdatedAt: number;
  addLibraryBook: (book: Omit<LibraryBook, 'id'>) => void;
  updateLibraryBook: (id: string, data: Partial<LibraryBook>) => void;
  deleteLibraryBook: (id: string) => void;
  importLibraryBooksBatch: (newBooks: Omit<LibraryBook, 'id'>[], mode: 'replace' | 'append') => { count: number };
  saveSubjectNote: (note: SubjectDidacticNote) => void;
  rolePermissions: RolePermissionsMap;
  rolePermissionsUpdatedAt: number;
  updateRolePermission: (sectionKey: string, roleName: string, level: PermissionLevel) => void;
  resetRolePermissions: () => void;
  getUserSectionPermission: (sectionKey: string) => PermissionLevel;
  // Lezioni sul Campo (Escursioni, Pagamenti, Rettifiche)
  excursions: Excursion[];
  excursionPayments: ExcursionPayment[];
  excursionAdjustments: ExcursionAdjustment[];
  excursionsUpdatedAt: number;
  saveExcursion: (excursion: Partial<Excursion>, payments: ExcursionPayment[]) => Promise<void>;
  deleteExcursion: (id: string) => Promise<void>;
  saveAdjustments: (adjustments: ExcursionAdjustment[]) => Promise<void>;
  // Aliases retrocompatibilità e ReportView
  cassaRecords: CashMovement[];
  lezioniCampo: Excursion[];
  lezioniCampoPayments: ExcursionPayment[];
  // Bollette & Consumi Elettrici
  electricBills: ElectricBill[];
  electricBillsUpdatedAt: number;
  saveElectricBill: (bill: Partial<ElectricBill>) => Promise<void>;
  deleteElectricBill: (id: string) => Promise<void>;
  // Bilancio ETS & Rendiconto Gestionale
  bilanci: BilancioEsercizio[];
  bilancioConti: BilancioConto[];
  bilancioPreventivo: BilancioPreventivoRow[];
  liquiditaSettings: LiquiditaSetting[];
  liquiditaRighe: LiquiditaRiga[];
  bilancioUpdatedAt: number;
  saveBilancioConto: (conto: Partial<BilancioConto>) => Promise<void>;
  saveBilancioContiBatch: (conti: BilancioConto[]) => Promise<void>;
  createBilancioEsercizio: (es: Partial<BilancioEsercizio>) => Promise<void>;
  saveLiquiditaSetting: (setting: Partial<LiquiditaSetting>) => Promise<void>;
  saveLiquiditaRiga: (riga: Partial<LiquiditaRiga>) => Promise<void>;
  deleteLiquiditaRiga: (id: string) => Promise<void>;
  saveBilancioPreventivoRow: (row: Partial<BilancioPreventivoRow>) => Promise<void>;
  // Prenotazione Eventi (Cinema, Gite, Conferenze, ecc.)
  eventiTipologie: TipoAttivitaEvento[];
  eventi: Evento[];
  eventiPrenotazioni: PrenotazioneEvento[];
  eventiUpdatedAt: number;
  saveEvento: (evento: Partial<Evento>) => Promise<void>;
  deleteEvento: (id: string) => Promise<void>;
  saveTipoAttivita: (tipo: Partial<TipoAttivitaEvento>) => Promise<void>;
  deleteTipoAttivita: (id: string) => Promise<void>;
  prenotaEvento: (prenotazione: {
    evento_id: string;
    socio_id: string;
    socio_tessera: string;
    socio_nominativo: string;
    socio_email?: string;
    socio_telefono?: string;
    num_posti: 1 | 2;
    ospite_tessera?: string;
    ospite_nominativo?: string;
    note_staff?: string;
  }) => Promise<{ ok: boolean; stato: 'confermata' | 'lista_attesa'; posizioneAttesa?: number; message?: string }>;
  annullaPrenotazione: (prenotazioneId: string) => Promise<void>;
  modificaPrenotazione: (
    prenotazioneId: string,
    updates: {
      num_posti: 1 | 2;
      ospite_tessera?: string;
      ospite_nominativo?: string;
      socio_email?: string;
      socio_telefono?: string;
      note_staff?: string;
    }
  ) => Promise<{ ok: boolean; message?: string }>;
  aggiornaStatoPagamentoPrenotazione: (prenotazioneId: string, statoPagamento: 'gratuito' | 'da_pagare_in_sede' | 'pagato') => Promise<void>;
  promuoviDaListaAttesa: (prenotazioneId: string) => Promise<void>;
  resetDemoData: () => void;
}

export interface RememberedMemberInfo {
  memberNumber: string;
  fullName: string;
  autoLogin: boolean;
  timestamp: number;
}

const STORAGE_KEYS = {
  USER: 'quartimbra_current_user_v4',
  REMEMBERED_MEMBER: 'quartimbra_remembered_member_v1',
  PROFILES: 'quartimbra_profiles_v4',
  ROLES: 'quartimbra_available_roles_v4',
  PROFILES_TS: 'quartimbra_profiles_updated_at_v4',
  PROTECTED_ANAGRAFICA: 'quartimbra_protected_anagrafica_backup_v1',
  ADMIN_DELETED_SEGRETERIA: 'quartimbra_admin_deleted_segreteria_v1',
  CATEGORIES: 'quartimbra_expense_categories_v4',
  DELETED_CATEGORY_IDS: 'quartimbra_deleted_category_ids_v1',
  CATEGORIES_TS: 'quartimbra_categories_ts_v1',
  CASH_MOVEMENTS: 'quartimbra_cash_movements_v4',
  DELETED_CASH_IDS: 'quartimbra_deleted_cash_ids_v1',
  CASH_BALANCE: 'quartimbra_cash_opening_balance_v4',
  CASH_TS: 'quartimbra_cash_updated_at_v4',
  LESSONS: 'quartimbra_lessons_v3',
  LESSONS_TS: 'quartimbra_lessons_updated_at_v4',
  CLASSROOMS: 'quartimbra_classrooms_v2',
  VIDEO_NOTICES: 'quartimbra_video_notices_v1',
  VIDEO_NOTICES_TS: 'quartimbra_video_notices_ts_v1',
  LIBRARY_BOOKS: 'quartimbra_library_books_v1',
  LIBRARY_BOOKS_TS: 'quartimbra_library_books_ts_v1',
  ROLE_PERMISSIONS: 'quartimbra_role_permissions_v1',
  ROLE_PERMISSIONS_TS: 'quartimbra_role_permissions_ts_v1',
  EXCURSIONS: 'quartimbra_excursions_v1',
  EXCURSIONS_PAYMENTS: 'quartimbra_excursions_payments_v1',
  EXCURSIONS_ADJUSTMENTS: 'quartimbra_excursions_adjustments_v1',
  EXCURSIONS_TS: 'quartimbra_excursions_ts_v1',
  ELECTRIC_BILLS: 'quartimbra_electric_bills_v1',
  ELECTRIC_BILLS_TS: 'quartimbra_electric_bills_ts_v1',
  BILANCI: 'quartimbra_bilanci_v1',
  BILANCIO_CONTI: 'quartimbra_bilancio_conti_v1',
  BILANCIO_PREVENTIVO: 'quartimbra_bilancio_preventivo_v1',
  LIQUIDITA_SETTINGS: 'quartimbra_liquidita_settings_v1',
  LIQUIDITA_RIGHE: 'quartimbra_liquidita_righe_v1',
  BILANCIO_TS: 'quartimbra_bilancio_ts_v1',
  EVENTI_TIPI: 'quartimbra_eventi_tipi_v1',
  EVENTI: 'quartimbra_eventi_v1',
  EVENTI_PRENOTAZIONI: 'quartimbra_eventi_prenotazioni_v1',
  EVENTI_TS: 'quartimbra_eventi_ts_v1',
  ATTENDANCE: 'quartimbra_attendance_v3',
  NOTES: 'quartimbra_subject_notes_v3',
  HEADCOUNTS: 'quartimbra_headcounts_v3',
  LIVE_FEED: 'quartimbra_live_feed_v3',
  QUEUE_STATE: 'quartimbra_eliminacode_v1',
  FONT_SCALE: 'quartimbra_font_scale_v3',
  LIGHT_THEME: 'quartimbra_light_theme_v3',
  VOICE: 'quartimbra_voice_v3',
};

const DEFAULT_QUEUE_STATE: QueueState = {
  title: "Università della Terza Età — Quartu Sant'Elena",
  currentNumber: 0,
  items: [],
  callPulse: 0,
  updatedAt: 0,
  pdfFileName: '',
  standbyMode: 'waiting',
  standbyMessage: 'IN ATTESA DI PRIMA CHIAMATA',
};

const DEFAULT_HEADCOUNTS: Record<ClassroomKey, number> = {
  verde: 45,
  gialla: 30,
  rossa: 95,
  rocchitta: 25,
  san_benedetto: 40,
  biblioteca: 20,
  ferrini: 30,
  porcu: 25,
  teatro_sinnai: 60,
  polifunzionale: 35,
};

// Salvataggio sicuro in localStorage (non lancia mai QuotaExceededError bloccando il cloud sync)
function safeSetLocalStorage(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    try {
      // Se localStorage è pieno, libera le chiavi ridondanti/temporanee per dare priorità assoluta all'Anagrafica Soci
      if (key === STORAGE_KEYS.PROFILES) {
        localStorage.removeItem(STORAGE_KEYS.PROTECTED_ANAGRAFICA);
        localStorage.removeItem(STORAGE_KEYS.LIVE_FEED);
        localStorage.setItem(key, value);
        return true;
      }
    } catch {
      // Ignore
    }
    return false;
  }
}

function getAdminDeletedSegreteriaNumbers(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ADMIN_DELETED_SEGRETERIA);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveAdminDeletedSegreteriaNumbers(nums: Set<string>): void {
  safeSetLocalStorage(STORAGE_KEYS.ADMIN_DELETED_SEGRETERIA, JSON.stringify(Array.from(nums)));
}

function getAdminDeleted7726(): boolean {
  try {
    return localStorage.getItem('quartimbra_admin_deleted_7726') === 'true';
  } catch {
    return false;
  }
}

function saveAdminDeleted7726(val: boolean): void {
  safeSetLocalStorage('quartimbra_admin_deleted_7726', val ? 'true' : 'false');
}

const KNOWN_PURGED_CASH_IDS = new Set(['cash-1794605410732', 'cash-1794605318018', 'cash-1795592704682']);

function getDeletedCashIds(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DELETED_CASH_IDS);
    const parsed = new Set<string>(raw ? JSON.parse(raw) : []);
    for (const id of KNOWN_PURGED_CASH_IDS) {
      parsed.add(id);
    }
    return parsed;
  } catch {
    return new Set(KNOWN_PURGED_CASH_IDS);
  }
}

function saveDeletedCashIds(ids: Set<string>): void {
  safeSetLocalStorage(STORAGE_KEYS.DELETED_CASH_IDS, JSON.stringify(Array.from(ids)));
}

function getDeletedCategoryIds(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DELETED_CATEGORY_IDS);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set<string>(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set<string>();
  }
}

function saveDeletedCategoryIds(ids: Set<string>): void {
  safeSetLocalStorage(STORAGE_KEYS.DELETED_CATEGORY_IDS, JSON.stringify(Array.from(ids)));
}

function sanitizeClientExpenseCategories(
  categories: ExpenseCategory[],
  deletedIds?: Set<string>
): ExpenseCategory[] {
  const del = deletedIds || getDeletedCategoryIds();
  const byId = new Map<string, ExpenseCategory>();
  for (const cat of categories || []) {
    if (cat && cat.id && !del.has(cat.id) && typeof cat.name === 'string' && cat.name.trim()) {
      byId.set(cat.id, {
        ...cat,
        name: cat.name.trim(),
        description: typeof cat.description === 'string' ? cat.description.trim() : '',
        is_active: cat.is_active !== false,
      });
    }
  }
  return Array.from(byId.values()).sort((a, b) =>
    (a.name || '').localeCompare(b.name || '', 'it', { sensitivity: 'base' })
  );
}

function ensureDefaultRolesList(roles?: string[]): string[] {
  const base = Array.isArray(roles) && roles.length > 0 ? roles : DEFAULT_AVAILABLE_ROLES;
  return Array.from(new Set([...DEFAULT_AVAILABLE_ROLES, ...base])).filter((r) => r !== 'CD');
}

// Database IndexedDB ad alta capacità (fino a 500MB+) per garantire che l'Anagrafica Soci non vada MAI persa alla riapertura
const IDB_NAME = 'quartimbra_anagrafica_db_v1';
const IDB_STORE = 'anagrafica_store';
const IDB_KEY = 'main_anagrafica';

function openAnagraficaIdb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveAnagraficaToIndexedDB(
  profiles: Profile[],
  availableRoles: string[],
  updatedAt: number
): Promise<void> {
  const db = await openAnagraficaIdb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(
      {
        profiles,
        availableRoles,
        updatedAt: updatedAt || Date.now(),
      },
      IDB_KEY
    );
  } catch {
    // Ignore IDB errors
  }
}

async function loadAnagraficaFromIndexedDB(): Promise<{
  profiles: Profile[];
  availableRoles?: string[];
  updatedAt?: number;
} | null> {
  const db = await openAnagraficaIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const IDB_BOOKS_KEY = 'protected_library_books_v1';
const IDB_CASH_KEY = 'protected_cash_data_v1';

async function saveLibraryBooksToIndexedDB(
  books: LibraryBook[],
  updatedAt: number
): Promise<void> {
  const db = await openAnagraficaIdb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(
      {
        books,
        updatedAt: updatedAt || Date.now(),
      },
      IDB_BOOKS_KEY
    );
  } catch {
    // Ignore IDB errors
  }
}

async function loadLibraryBooksFromIndexedDB(): Promise<{
  books: LibraryBook[];
  updatedAt?: number;
} | null> {
  const db = await openAnagraficaIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_BOOKS_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveCashDataToIndexedDB(data: {
  movements: CashMovement[];
  openingBalance: number;
  categories: ExpenseCategory[];
  categoriesUpdatedAt?: number;
  updatedAt: number;
}): Promise<void> {
  const db = await openAnagraficaIdb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(
      {
        ...data,
        updatedAt: data.updatedAt || Date.now(),
      },
      IDB_CASH_KEY
    );
  } catch {
    // Ignore IDB errors
  }
}

async function loadCashDataFromIndexedDB(): Promise<{
  movements?: CashMovement[];
  openingBalance?: number;
  categories?: ExpenseCategory[];
  categoriesUpdatedAt?: number;
  updatedAt?: number;
} | null> {
  const db = await openAnagraficaIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_CASH_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const IDB_VIDEO_NOTICES_KEY = 'protected_video_notices_v1';

async function saveVideoNoticesToIndexedDB(
  notices: VideoNotice[],
  updatedAt: number
): Promise<void> {
  const db = await openAnagraficaIdb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(
      {
        notices,
        updatedAt: updatedAt || Date.now(),
      },
      IDB_VIDEO_NOTICES_KEY
    );
  } catch {
    // Ignore IDB errors
  }
}

async function loadVideoNoticesFromIndexedDB(): Promise<{
  notices: VideoNotice[];
  updatedAt?: number;
} | null> {
  const db = await openAnagraficaIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_VIDEO_NOTICES_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const IDB_PERMISSIONS_KEY = 'protected_role_permissions_v1';

async function saveRolePermissionsToIndexedDB(
  permissions: RolePermissionsMap,
  updatedAt: number
): Promise<void> {
  const db = await openAnagraficaIdb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(
      {
        permissions,
        updatedAt: updatedAt || Date.now(),
      },
      IDB_PERMISSIONS_KEY
    );
  } catch {
    // Ignore IDB errors
  }
}

async function loadRolePermissionsFromIndexedDB(): Promise<{
  permissions: RolePermissionsMap;
  updatedAt?: number;
} | null> {
  const db = await openAnagraficaIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_PERMISSIONS_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const IDB_LEZIONI_KEY = 'protected_lezioni_campo_v1';

async function saveLezioniCampoToIndexedDB(data: {
  excursions: Excursion[];
  payments: ExcursionPayment[];
  adjustments: ExcursionAdjustment[];
  updatedAt: number;
}): Promise<void> {
  const db = await openAnagraficaIdb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(
      {
        ...data,
        updatedAt: data.updatedAt || Date.now(),
      },
      IDB_LEZIONI_KEY
    );
  } catch {
    // Ignore IDB errors
  }
}

async function loadLezioniCampoFromIndexedDB(): Promise<{
  excursions?: Excursion[];
  payments?: ExcursionPayment[];
  adjustments?: ExcursionAdjustment[];
  updatedAt?: number;
} | null> {
  const db = await openAnagraficaIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_LEZIONI_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const IDB_BOLLETTE_KEY = 'protected_electric_bills_v1';

async function saveBolletteToIndexedDB(data: {
  electricBills: ElectricBill[];
  updatedAt: number;
}): Promise<void> {
  const db = await openAnagraficaIdb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(
      {
        ...data,
        updatedAt: data.updatedAt || Date.now(),
      },
      IDB_BOLLETTE_KEY
    );
  } catch {
    // Ignore IDB errors
  }
}

async function loadBolletteFromIndexedDB(): Promise<{
  electricBills?: ElectricBill[];
  updatedAt?: number;
} | null> {
  const db = await openAnagraficaIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_BOLLETTE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const IDB_BILANCIO_KEY = 'protected_bilancio_v1';

async function saveBilancioToIndexedDB(data: {
  bilanci: BilancioEsercizio[];
  bilancioConti: BilancioConto[];
  bilancioPreventivo: BilancioPreventivoRow[];
  liquiditaSettings: LiquiditaSetting[];
  liquiditaRighe: LiquiditaRiga[];
  updatedAt: number;
}): Promise<void> {
  const db = await openAnagraficaIdb();
  if (!db) return;
  try {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(
      {
        ...data,
        updatedAt: data.updatedAt || Date.now(),
      },
      IDB_BILANCIO_KEY
    );
  } catch {
    // Ignore IDB errors
  }
}

async function loadBilancioFromIndexedDB(): Promise<{
  bilanci?: BilancioEsercizio[];
  bilancioConti?: BilancioConto[];
  bilancioPreventivo?: BilancioPreventivoRow[];
  liquiditaSettings?: LiquiditaSetting[];
  liquiditaRighe?: LiquiditaRiga[];
  updatedAt?: number;
} | null> {
  const db = await openAnagraficaIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_BILANCIO_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const IDB_EVENTI_KEY = 'protected_eventi_v1';

async function saveEventiToIndexedDB(
  dataOrEventi: any,
  maybeTipi?: TipoAttivitaEvento[],
  maybePren?: PrenotazioneEvento[],
  maybeTs?: number
): Promise<void> {
  const db = await openAnagraficaIdb();
  if (!db) return;
  try {
    let payload: {
      eventi: Evento[];
      eventiTipologie: TipoAttivitaEvento[];
      eventiPrenotazioni: PrenotazioneEvento[];
      updatedAt: number;
    };
    if (Array.isArray(dataOrEventi)) {
      payload = {
        eventi: dataOrEventi,
        eventiTipologie: maybeTipi || [],
        eventiPrenotazioni: maybePren || [],
        updatedAt: maybeTs || Date.now(),
      };
    } else {
      payload = {
        eventi: dataOrEventi?.eventi || [],
        eventiTipologie: dataOrEventi?.eventiTipologie || [],
        eventiPrenotazioni: dataOrEventi?.eventiPrenotazioni || [],
        updatedAt: dataOrEventi?.updatedAt || Date.now(),
      };
    }
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(payload, IDB_EVENTI_KEY);
  } catch {
    // Ignore IDB errors
  }
}

async function loadEventiFromIndexedDB(): Promise<{
  eventiTipologie?: TipoAttivitaEvento[];
  eventi?: Evento[];
  eventiPrenotazioni?: PrenotazioneEvento[];
  updatedAt?: number;
} | null> {
  const db = await openAnagraficaIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_EVENTI_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

// Verifica se un elenco di soci contiene modifiche/importazioni rispetto ai dati demo iniziali
function isCustomizedProfiles(list: Profile[]): boolean {
  if (!Array.isArray(list) || list.length === 0) return false;
  if (list.length !== INITIAL_PROFILES.length) return true;
  for (const p of list) {
    if (!p) continue;
    if (String(p.id || '').startsWith('u-imp-') || String(p.id || '').startsWith('u-17')) return true;
    const init = INITIAL_PROFILES.find((ip) => ip.member_number === p.member_number);
    if (!init) return true;
    if (p.full_name !== init.full_name || Boolean(p.is_cd) !== Boolean(init.is_cd)) return true;
    const r1 = (p.roles || ['Socio']).join(',');
    const r2 = (init.roles || ['Socio']).join(',');
    if (r1 !== r2) return true;
  }
  return false;
}

// Verifica se un catalogo libri contiene libri inseriti o modificati dall'utente rispetto agli 8 demo
function isCustomizedLibraryBooks(books: LibraryBook[]): boolean {
  if (!Array.isArray(books) || books.length === 0) return false;
  if (books.length !== 8) return true;
  const seedIds = new Set(['book-1', 'book-2', 'book-3', 'book-4', 'book-5', 'book-6', 'book-7', 'book-8']);
  return books.some((b) => !seedIds.has(b.id));
}

// Verifica se gli avvisi video contengono avvisi con immagini caricate dall'utente o diversi dai demo
function isCustomizedVideoNotices(notices: VideoNotice[]): boolean {
  if (!Array.isArray(notices) || notices.length === 0) return false;
  if (notices.length !== 2) return true;
  const seedIds = new Set(['vn-1', 'vn-2']);
  return notices.some((n) => !seedIds.has(n.id) || (n.imageUrl && !n.imageUrl.startsWith('/assets/')));
}

// Riconciliazione movimenti di cassa: unione additiva che preserva sia i movimenti remoti che quelli locali non ancora sincronizzati, e protegge i pagamenti dal regredire ad "in attesa"
function reconcileCashMovements(
  localList: CashMovement[],
  remoteList: CashMovement[],
  deletedIds?: Set<string>
): CashMovement[] {
  const del = deletedIds || getDeletedCashIds();
  if (!Array.isArray(remoteList) || remoteList.length === 0) {
    return (localList || []).filter((m) => m && m.id && !del.has(m.id));
  }
  if (!Array.isArray(localList) || localList.length === 0) {
    return (remoteList || []).filter((m) => m && m.id && !del.has(m.id));
  }

  const mergedMap = new Map<string, CashMovement>();
  // 1. Inserisci tutti i movimenti remoti (tranne quelli eliminati esplicitamente)
  for (const rm of remoteList) {
    if (rm && rm.id && !del.has(rm.id)) {
      mergedMap.set(rm.id, rm);
    }
  }
  // 2. Unisci i movimenti locali preservando quelli non ancora presenti sul server e proteggendo lo stato "pagato"
  for (const lm of localList) {
    if (lm && lm.id && !del.has(lm.id)) {
      const existing = mergedMap.get(lm.id);
      if (!existing) {
        mergedMap.set(lm.id, lm);
      } else if (lm.status === 'pagato' && existing.status !== 'pagato') {
        mergedMap.set(lm.id, { ...existing, ...lm, status: 'pagato' });
      }
    }
  }
  return Array.from(mergedMap.values());
}

// 2406 corrisponde SEMPRE ed ESCLUSIVAMENTE al Super Admin (Amministratore)
function normalizeSuperAdminProfile(p?: Partial<Profile> | null): Profile {
  const base = INITIAL_PROFILES[0]; // 2406 Giampiero Pilia
  const existingRoles = Array.isArray(p?.roles)
    ? p!.roles!.filter((r) => r !== 'Socio' && r !== 'CD')
    : [];
  const mergedRoles = Array.from(new Set(['Amministratore', ...existingRoles]));

  return {
    ...base,
    ...(p || {}),
    id: 'admin-2406',
    member_number: '2406',
    first_name: 'Giampiero',
    last_name: 'Pilia',
    full_name: 'Giampiero Pilia',
    sede: p?.sede === 'Soleminis' ? 'Soleminis' : 'Quartu',
    role: 'admin',
    is_super_admin: true,
    is_cd: typeof p?.is_cd === 'boolean' ? p.is_cd : true,
    roles: mergedRoles,
  };
}

// 7726 e 2406 corrispondono entrambi a Giampiero Pilia con pieni poteri di Super Admin (possono fare tutto)
function normalizeProfile7726(p?: Partial<Profile> | null): Profile {
  const base = INITIAL_PROFILES[1]; // 7726 Giampiero Pilia
  const existingRoles = Array.isArray(p?.roles)
    ? p!.roles!.filter((r) => r !== 'Socio' && r !== 'CD')
    : [];
  const mergedRoles = Array.from(new Set(['Amministratore', ...existingRoles]));

  return {
    ...base,
    ...(p || {}),
    id: 'admin-7726',
    member_number: '7726',
    first_name: 'Giampiero',
    last_name: 'Pilia',
    full_name: 'Giampiero Pilia',
    sede: p?.sede === 'Soleminis' ? 'Soleminis' : 'Quartu',
    role: 'admin',
    is_super_admin: true,
    is_cd: true,
    roles: mergedRoles,
    phone: p?.phone || '070 881234',
    email: p?.email || 'giampiero.lia@gmail.com',
  };
}

function normalizeProtectedSegreteriaProfile(
  cardNum: '9999' | '9998',
  existing?: Partial<Profile> | null
): Profile {
  const is9999 = cardNum === '9999';
  const existingRoles = Array.isArray(existing?.roles)
    ? existing!.roles!.filter((r) => r !== 'Socio' && r !== 'Segreteria')
    : [];
  const mergedRoles = ['Segreteria', ...existingRoles];
  return {
    ...(existing || {}),
    id: is9999 ? 'segreteria-9999' : 'segreteria-9998',
    member_number: cardNum,
    first_name: is9999 ? 'Nives' : 'Josh Ronald',
    last_name: 'Cocco',
    full_name: is9999 ? 'Nives Cocco' : 'Josh Ronald Cocco',
    sede: existing?.sede === 'Soleminis' ? 'Soleminis' : 'Quartu',
    role: 'member',
    is_super_admin: false,
    is_cd: false,
    roles: mergedRoles,
    joined_year: existing?.joined_year || 2024,
  };
}

function cleanPersonNameField(raw?: string): string {
  if (!raw) return '';
  return String(raw)
    .replace(/\b\d{3,}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function ensureSuperAdminAndRoles(rawProfiles: Profile[]): Profile[] {
  const list = Array.isArray(rawProfiles)
    ? rawProfiles
        .filter(Boolean)
        .filter((p) => !(p.id === 'admin-1' || p.member_number === '000' || /ufficio\s+presenze/i.test(p.full_name || '')))
        .map((p) => ({ ...p }))
    : [];
  // 1. Super Admin 2406 (indistruttibile)
  const superIndices: number[] = [];
  list.forEach((p, idx) => {
    if (isProtectedSuperAdmin(p)) {
      superIndices.push(idx);
    }
  });

  if (superIndices.length === 0) {
    list.unshift(normalizeSuperAdminProfile(INITIAL_PROFILES[0]));
  } else {
    const preferredIdx =
      superIndices.find((idx) => String(list[idx].member_number).trim() === '2406') ?? superIndices[0];
    const mergedSuper = normalizeSuperAdminProfile(list[preferredIdx]);
    list[preferredIdx] = mergedSuper;
    for (let i = superIndices.length - 1; i >= 0; i--) {
      const idx = superIndices[i];
      if (idx !== preferredIdx) {
        list.splice(idx, 1);
      }
    }
  }

  // 2. Profilo 7726 (Giampiero Pilia - Amministrativo e CD)
  // Non deve MAI essere cancellato se non dall'Amministratore (2406) e deve esistere in UNA SOLA copia
  const indices7726: number[] = [];
  list.forEach((p, idx) => {
    if (isProtectedAmministrativo7726(p)) {
      indices7726.push(idx);
    }
  });

  if (!getAdminDeleted7726()) {
    if (indices7726.length === 0) {
      list.push(normalizeProfile7726());
    } else {
      const preferredIdx = indices7726[0];
      list[preferredIdx] = normalizeProfile7726(list[preferredIdx]);
      // Rimuovi tutte le copie duplicate di 7726
      for (let i = indices7726.length - 1; i > 0; i--) {
        list.splice(indices7726[i], 1);
      }
    }
  } else {
    for (let i = indices7726.length - 1; i >= 0; i--) {
      list.splice(indices7726[i], 1);
    }
  }

  // 3. Garantisce che Nives Cocco (9999) e Josh Ronald Cocco (9998) con ruolo Segreteria siano sempre presenti
  // a meno che non siano stati cancellati esplicitamente dall'Amministratore (2406)
  const adminDeletedSegreteria = getAdminDeletedSegreteriaNumbers();

  if (!adminDeletedSegreteria.has('9999')) {
    const idx9999 = list.findIndex(
      (p) =>
        String(p.member_number).trim() === '9999' ||
        p.id === 'segreteria-9999' ||
        Boolean(
          p.full_name &&
            p.full_name.toLowerCase().includes('nives') &&
            p.full_name.toLowerCase().includes('cocco')
        )
    );
    if (idx9999 >= 0) {
      list[idx9999] = normalizeProtectedSegreteriaProfile('9999', list[idx9999]);
    } else {
      list.push(normalizeProtectedSegreteriaProfile('9999'));
    }
  }

  if (!adminDeletedSegreteria.has('9998')) {
    const idx9998 = list.findIndex(
      (p) =>
        String(p.member_number).trim() === '9998' ||
        p.id === 'segreteria-9998' ||
        Boolean(
          p.full_name &&
            p.full_name.toLowerCase().includes('josh') &&
            p.full_name.toLowerCase().includes('cocco')
        )
    );
    if (idx9998 >= 0) {
      list[idx9998] = normalizeProtectedSegreteriaProfile('9998', list[idx9998]);
    } else {
      list.push(normalizeProtectedSegreteriaProfile('9998'));
    }
  }

  // 4. Garantisce che Aldo Cinus (0000) sia presente, con ruolo Presidenza e componente CD
  const idxCinus = list.findIndex(
    (p) =>
      String(p.member_number).trim() === '0000' ||
      p.id === 'u-cinus-0000' ||
      p.id === 'u-imp-1794587049200-0' ||
      isProtectedPresidenzaCinus(p)
  );
  if (idxCinus >= 0) {
    const existingRoles = list[idxCinus].roles || [];
    const rolesWithPresidenza = existingRoles.includes('Presidenza')
      ? existingRoles
      : ['Presidenza', ...existingRoles.filter((r) => r !== 'Presidenza')];
    list[idxCinus] = {
      ...list[idxCinus],
      id: list[idxCinus].id || 'u-cinus-0000',
      member_number: '0000',
      first_name: 'Aldo',
      last_name: 'Cinus',
      full_name: 'Aldo Cinus',
      sede: 'Quartu',
      role: 'member',
      is_super_admin: false,
      is_cd: true,
      roles: rolesWithPresidenza,
      email: list[idxCinus].email || 'presidenza@univerquartu.it',
    };
  } else {
    list.push({
      id: 'u-cinus-0000',
      member_number: '0000',
      first_name: 'Aldo',
      last_name: 'Cinus',
      full_name: 'Aldo Cinus',
      sede: 'Quartu',
      role: 'member',
      is_super_admin: false,
      is_cd: true,
      roles: ['Presidenza'],
      phone: '',
      email: 'presidenza@univerquartu.it',
      joined_year: 2026,
    });
  }

  // 5. Normalizzazione e deduplica assoluta per numero di tessera
  const seenMemberNumbers = new Set<string>();
  const finalUniqueList: Profile[] = [];

  for (const raw of list) {
    if (!raw) continue;
    let p = raw;
    if (isProtectedSuperAdmin(p)) {
      p = normalizeSuperAdminProfile(p);
    } else if (isProtectedAmministrativo7726(p)) {
      p = normalizeProfile7726(p);
    } else if (isProtectedPresidenzaCinus(p)) {
      const existingRoles = p.roles || [];
      const rolesWithPresidenza = existingRoles.includes('Presidenza')
        ? existingRoles
        : ['Presidenza', ...existingRoles.filter((r) => r !== 'Presidenza')];
      p = {
        ...p,
        member_number: '0000',
        first_name: 'Aldo',
        last_name: 'Cinus',
        full_name: 'Aldo Cinus',
        is_cd: true,
        roles: rolesWithPresidenza,
      };
    } else {
      const numTrim = String(p.member_number || '').trim();
      const isNives =
        numTrim === '9999' ||
        p.id === 'segreteria-9999' ||
        Boolean(
          p.full_name &&
            p.full_name.toLowerCase().includes('nives') &&
            p.full_name.toLowerCase().includes('cocco')
        );
      if (isNives) {
        p = normalizeProtectedSegreteriaProfile('9999', p);
      } else {
        const isJosh =
          numTrim === '9998' ||
          p.id === 'segreteria-9998' ||
          Boolean(
            p.full_name &&
              p.full_name.toLowerCase().includes('josh') &&
              p.full_name.toLowerCase().includes('cocco')
          );
        if (isJosh) {
          p = normalizeProtectedSegreteriaProfile('9998', p);
        } else {
          const initialMatch = INITIAL_PROFILES.find((ip) => ip.member_number === p.member_number);
          const roles = p.roles && p.roles.length > 0 ? p.roles : initialMatch?.roles || ['Socio'];
          const is_cd = typeof p.is_cd === 'boolean' ? p.is_cd : roles.includes('CD') || Boolean(initialMatch?.is_cd);
          const cleanRoles = roles.filter((r) => r !== 'CD');
          const finalRoles = cleanRoles.length > 0 ? cleanRoles : ['Socio'];

          const cleanedFirst = cleanPersonNameField(p.first_name) || initialMatch?.first_name || '';
          const cleanedLast = cleanPersonNameField(p.last_name) || initialMatch?.last_name || '';
          const isPlaceholderFull = /^socio\s+(tessera\s+)?n?[°.]?\s*\d+/i.test((p.full_name || '').trim());
          const cleanedFull = isPlaceholderFull
            ? p.full_name
            : cleanPersonNameField(p.full_name) || `${cleanedFirst} ${cleanedLast}`.trim() || p.full_name;

          p = {
            ...p,
            first_name: cleanedFirst,
            last_name: cleanedLast,
            full_name: cleanedFull,
            is_cd,
            roles: finalRoles,
          };
        }
      }
    }

    const numKey = String(p.member_number || '').trim().toLowerCase();
    if (numKey) {
      if (seenMemberNumbers.has(numKey)) {
        continue; // Elimina rigorosamente qualsiasi duplicato dello stesso numero di tessera
      }
      seenMemberNumbers.add(numKey);
    }
    finalUniqueList.push(p);
  }

  return finalUniqueList;
}

function sanitizeQueueState(q: QueueState, knownProfiles?: Profile[]): QueueState {
  if (!q || !Array.isArray(q.items)) return q;
  const cleanedItems = q.items.map((it) => {
    if (!it) return it;
    let name = String(it.name || '').trim();
    const cardNum = String(it.cardNumber || '').trim();
    // Ripara immediatamente l'errore "0801021400 Galleri" o tessera 7726/7796 -> Giampiero Pilia
    if (
      cardNum === '7726' ||
      cardNum === '7796' ||
      name.includes('0801021400') ||
      /^0801021400\b/i.test(name)
    ) {
      name = 'Giampiero Pilia';
    } else if (
      cardNum === '0000' ||
      cardNum === '000' ||
      cardNum === '00' ||
      cardNum === '0' ||
      name.toLowerCase().includes('aldo cinus') ||
      name.toLowerCase().includes('ufficio presenze')
    ) {
      name = 'Aldo Cinus';
    } else if (
      cardNum &&
      (!name || name.toLowerCase() === 'socio sconosciuto') &&
      Array.isArray(knownProfiles) &&
      knownProfiles.length > 0
    ) {
      const matched = knownProfiles.find(
        (p) =>
          p &&
          p.member_number &&
          (p.member_number.trim().toLowerCase() === cardNum.toLowerCase() ||
            (/^\d+$/.test(cardNum) &&
              /^\d+$/.test(p.member_number.trim()) &&
              parseInt(cardNum, 10) > 0 &&
              parseInt(p.member_number.trim(), 10) === parseInt(cardNum, 10)))
      );
      if (matched && matched.full_name && !/^socio\s+tessera/i.test(matched.full_name)) {
        name = matched.full_name;
      }
    }
    return {
      ...it,
      name,
    };
  });
  return {
    ...q,
    items: cleanedItems,
  };
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profiles, setProfiles] = useState<Profile[]>(() => {
    try {
      const protectedRaw = localStorage.getItem(STORAGE_KEYS.PROTECTED_ANAGRAFICA);
      const savedRaw = localStorage.getItem(STORAGE_KEYS.PROFILES);
      const savedList: Profile[] | null = savedRaw ? JSON.parse(savedRaw) : null;
      const parsedBackup = protectedRaw ? JSON.parse(protectedRaw) : null;
      const backupList: Profile[] | null =
        parsedBackup && Array.isArray(parsedBackup.profiles) ? parsedBackup.profiles : null;

      const savedCustom = savedList ? isCustomizedProfiles(savedList) : false;
      const backupCustom = backupList ? isCustomizedProfiles(backupList) : false;

      if (backupCustom && !savedCustom && backupList) {
        return ensureSuperAdminAndRoles(backupList);
      }
      if (savedCustom && !backupCustom && savedList) {
        return ensureSuperAdminAndRoles(savedList);
      }
      if (backupCustom && savedCustom && backupList && savedList) {
        // Prende l'elenco personalizzato più completo o più recente
        if (backupList.length > savedList.length) {
          return ensureSuperAdminAndRoles(backupList);
        }
        return ensureSuperAdminAndRoles(savedList);
      }
      if (backupList && backupList.length > (savedList?.length || 0)) {
        return ensureSuperAdminAndRoles(backupList);
      }
      return savedList ? ensureSuperAdminAndRoles(savedList) : ensureSuperAdminAndRoles(INITIAL_PROFILES);
    } catch {
      return ensureSuperAdminAndRoles(INITIAL_PROFILES);
    }
  });

  const [availableRoles, setAvailableRoles] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ROLES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return ensureDefaultRolesList(parsed);
      }
      const protectedRaw = localStorage.getItem(STORAGE_KEYS.PROTECTED_ANAGRAFICA);
      if (protectedRaw) {
        const parsedBackup = JSON.parse(protectedRaw);
        if (parsedBackup && Array.isArray(parsedBackup.availableRoles) && parsedBackup.availableRoles.length > 0) {
          return ensureDefaultRolesList(parsedBackup.availableRoles);
        }
      }
      return DEFAULT_AVAILABLE_ROLES;
    } catch {
      return DEFAULT_AVAILABLE_ROLES;
    }
  });

  const [profilesUpdatedAt, setProfilesUpdatedAt] = useState<number>(() => {
    try {
      const savedTs = Number(localStorage.getItem(STORAGE_KEYS.PROFILES_TS) || 0);
      const protectedRaw = localStorage.getItem(STORAGE_KEYS.PROTECTED_ANAGRAFICA);
      const backupTs = protectedRaw ? Number(JSON.parse(protectedRaw)?.updatedAt || 0) : 0;
      const bestTs = Math.max(savedTs, backupTs);
      if (bestTs > 0) return bestTs;

      const savedRaw = localStorage.getItem(STORAGE_KEYS.PROFILES);
      if (savedRaw) {
        const savedList = JSON.parse(savedRaw);
        if (isCustomizedProfiles(savedList)) return Date.now();
      }
      return 0;
    } catch {
      return 0;
    }
  });

  const [cashUpdatedAt, setCashUpdatedAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.CASH_TS) || 0);
    } catch {
      return 0;
    }
  });

  const [lessonsUpdatedAt, setLessonsUpdatedAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.LESSONS_TS) || 0);
    } catch {
      return 0;
    }
  });

  const [videoNoticesUpdatedAt, setVideoNoticesUpdatedAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.VIDEO_NOTICES_TS) || 0);
    } catch {
      return 0;
    }
  });

  const [videoNotices, setVideoNotices] = useState<VideoNotice[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.VIDEO_NOTICES);
      return saved ? JSON.parse(saved) : INITIAL_VIDEO_NOTICES;
    } catch {
      return INITIAL_VIDEO_NOTICES;
    }
  });

  const [libraryBooksUpdatedAt, setLibraryBooksUpdatedAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.LIBRARY_BOOKS_TS) || 0);
    } catch {
      return 0;
    }
  });

  const [libraryBooks, setLibraryBooks] = useState<LibraryBook[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LIBRARY_BOOKS);
      return saved ? JSON.parse(saved) : INITIAL_LIBRARY_BOOKS;
    } catch {
      return INITIAL_LIBRARY_BOOKS;
    }
  });

  const [rolePermissionsUpdatedAt, setRolePermissionsUpdatedAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.ROLE_PERMISSIONS_TS) || 0);
    } catch {
      return 0;
    }
  });

  const [rolePermissions, setRolePermissions] = useState<RolePermissionsMap>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ROLE_PERMISSIONS);
      return saved ? JSON.parse(saved) : DEFAULT_ROLE_PERMISSIONS;
    } catch {
      return DEFAULT_ROLE_PERMISSIONS;
    }
  });

  const [excursionsUpdatedAt, setExcursionsUpdatedAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.EXCURSIONS_TS) || 0);
    } catch {
      return 0;
    }
  });

  const [excursions, setExcursions] = useState<Excursion[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EXCURSIONS);
      return saved ? JSON.parse(saved) : INITIAL_EXCURSIONS;
    } catch {
      return INITIAL_EXCURSIONS;
    }
  });

  const [excursionPayments, setExcursionPayments] = useState<ExcursionPayment[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EXCURSIONS_PAYMENTS);
      return saved ? JSON.parse(saved) : INITIAL_EXCURSION_PAYMENTS;
    } catch {
      return INITIAL_EXCURSION_PAYMENTS;
    }
  });

  const [excursionAdjustments, setExcursionAdjustments] = useState<ExcursionAdjustment[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EXCURSIONS_ADJUSTMENTS);
      return saved ? JSON.parse(saved) : INITIAL_EXCURSION_ADJUSTMENTS;
    } catch {
      return INITIAL_EXCURSION_ADJUSTMENTS;
    }
  });

  const [electricBillsUpdatedAt, setElectricBillsUpdatedAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.ELECTRIC_BILLS_TS) || 0);
    } catch {
      return 0;
    }
  });

  const [electricBills, setElectricBills] = useState<ElectricBill[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ELECTRIC_BILLS);
      return saved ? JSON.parse(saved) : INITIAL_ELECTRIC_BILLS;
    } catch {
      return INITIAL_ELECTRIC_BILLS;
    }
  });

  const [bilancioUpdatedAt, setBilancioUpdatedAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.BILANCIO_TS) || 0);
    } catch {
      return 0;
    }
  });

  const [bilanci, setBilanci] = useState<BilancioEsercizio[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BILANCI);
      return saved ? JSON.parse(saved) : INITIAL_BILANCI;
    } catch {
      return INITIAL_BILANCI;
    }
  });

  const [bilancioConti, setBilancioConti] = useState<BilancioConto[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BILANCIO_CONTI);
      return saved ? JSON.parse(saved) : INITIAL_BILANCIO_CONTI;
    } catch {
      return INITIAL_BILANCIO_CONTI;
    }
  });

  const [bilancioPreventivo, setBilancioPreventivo] = useState<BilancioPreventivoRow[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.BILANCIO_PREVENTIVO);
      return saved ? JSON.parse(saved) : INITIAL_BILANCIO_PREVENTIVO;
    } catch {
      return INITIAL_BILANCIO_PREVENTIVO;
    }
  });

  const [liquiditaSettings, setLiquiditaSettings] = useState<LiquiditaSetting[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LIQUIDITA_SETTINGS);
      return saved ? JSON.parse(saved) : INITIAL_LIQUIDITA_SETTINGS;
    } catch {
      return INITIAL_LIQUIDITA_SETTINGS;
    }
  });

  const [liquiditaRighe, setLiquiditaRighe] = useState<LiquiditaRiga[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LIQUIDITA_RIGHE);
      return saved ? JSON.parse(saved) : INITIAL_LIQUIDITA_RIGHE;
    } catch {
      return INITIAL_LIQUIDITA_RIGHE;
    }
  });

  const [eventiUpdatedAt, setEventiUpdatedAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.EVENTI_TS) || 0);
    } catch {
      return 0;
    }
  });

  const [eventiTipologie, setEventiTipologie] = useState<TipoAttivitaEvento[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EVENTI_TIPI);
      return saved ? JSON.parse(saved) : INITIAL_TIPI_ATTIVITA;
    } catch {
      return INITIAL_TIPI_ATTIVITA;
    }
  });

  const [eventi, setEventi] = useState<Evento[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EVENTI);
      return saved ? JSON.parse(saved) : INITIAL_EVENTI;
    } catch {
      return INITIAL_EVENTI;
    }
  });

  const [eventiPrenotazioni, setEventiPrenotazioni] = useState<PrenotazioneEvento[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.EVENTI_PRENOTAZIONI);
      return saved ? JSON.parse(saved) : INITIAL_PRENOTAZIONI;
    } catch {
      return INITIAL_PRENOTAZIONI;
    }
  });

  const [expenseCategoriesUpdatedAt, setExpenseCategoriesUpdatedAt] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(STORAGE_KEYS.CATEGORIES_TS) || 0);
    } catch {
      return 0;
    }
  });

  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategory[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
      const parsed = saved ? JSON.parse(saved) : INITIAL_EXPENSE_CATEGORIES;
      return sanitizeClientExpenseCategories(
        Array.isArray(parsed) ? parsed : INITIAL_EXPENSE_CATEGORIES
      );
    } catch {
      return sanitizeClientExpenseCategories(INITIAL_EXPENSE_CATEGORIES);
    }
  });

  const [cashMovements, setCashMovements] = useState<CashMovement[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CASH_MOVEMENTS);
      const list: CashMovement[] = saved ? JSON.parse(saved) : INITIAL_CASH_MOVEMENTS;
      const del = getDeletedCashIds();
      return (Array.isArray(list) ? list : INITIAL_CASH_MOVEMENTS).filter((m) => m && m.id && !del.has(m.id));
    } catch {
      return INITIAL_CASH_MOVEMENTS;
    }
  });

  const [cashOpeningBalance, setCashOpeningBalanceState] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CASH_BALANCE);
      return saved !== null ? Number(saved) : 500;
    } catch {
      return 500;
    }
  });

  const [lessons, setLessons] = useState<Lesson[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LESSONS);
      return saved ? JSON.parse(saved) : INITIAL_LESSONS;
    } catch {
      return INITIAL_LESSONS;
    }
  });

  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.ATTENDANCE);
      const raw: AttendanceRecord[] = saved ? JSON.parse(saved) : generateInitialAttendance();
      return sanitizeSimultaneousAttendance(raw, INITIAL_LESSONS);
    } catch {
      return generateInitialAttendance();
    }
  });

  const [classrooms, setClassrooms] = useState<ClassroomInfo[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CLASSROOMS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {}
    return DEFAULT_CLASSROOMS;
  });

  const [subjectNotes, setSubjectNotes] = useState<SubjectDidacticNote[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.NOTES);
      return saved ? JSON.parse(saved) : INITIAL_SUBJECT_NOTES;
    } catch {
      return INITIAL_SUBJECT_NOTES;
    }
  });

  const [visualHeadcounts, setVisualHeadcounts] = useState<Record<ClassroomKey, number>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.HEADCOUNTS);
      return saved ? JSON.parse(saved) : DEFAULT_HEADCOUNTS;
    } catch {
      return DEFAULT_HEADCOUNTS;
    }
  });

  const [liveFeed, setLiveFeed] = useState<LiveFeedEvent[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.LIVE_FEED);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [queueState, setQueueState] = useState<QueueState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.QUEUE_STATE);
      return saved
        ? sanitizeQueueState({ ...DEFAULT_QUEUE_STATE, ...JSON.parse(saved) })
        : DEFAULT_QUEUE_STATE;
    } catch {
      return DEFAULT_QUEUE_STATE;
    }
  });

  // Socio precedentemente autenticato e memorizzato su questo smartphone
  const [rememberedMember, setRememberedMember] = useState<RememberedMemberInfo | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.REMEMBERED_MEMBER);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [currentUser, setCurrentUser] = useState<Profile | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.USER);
      if (saved) {
        const parsed: Profile = JSON.parse(saved);
        if (isProtectedSuperAdmin(parsed)) return normalizeSuperAdminProfile(parsed);
        if (isProtectedAmministrativo7726(parsed)) return normalizeProfile7726(parsed);
        if (isProtectedSegreteriaMember(parsed) || parsed.member_number === '9999' || parsed.member_number === '9998') {
          return normalizeProtectedSegreteriaProfile(parsed.member_number === '9998' ? '9998' : '9999', parsed);
        }
        return parsed;
      }

      // Se non c'è currentUser esplicito in sessione, verifica se il telefono ricorda il socio con auto-login
      const remRaw = localStorage.getItem(STORAGE_KEYS.REMEMBERED_MEMBER);
      if (remRaw) {
        const rem: RememberedMemberInfo = JSON.parse(remRaw);
        if (rem && rem.autoLogin && rem.memberNumber) {
          const cleanNum = String(rem.memberNumber).trim();
          const matched = profiles.find((p) => String(p.member_number).trim() === cleanNum);
          if (matched) {
            if (isProtectedSuperAdmin(matched)) return normalizeSuperAdminProfile(matched);
            if (isProtectedAmministrativo7726(matched)) return normalizeProfile7726(matched);
            if (isProtectedSegreteriaMember(matched)) {
              return normalizeProtectedSegreteriaProfile(cleanNum === '9998' ? '9998' : '9999', matched);
            }
            return matched;
          }
        }
      }
      return null;
    } catch {
      return null;
    }
  });

  const [activeSection, setActiveSection] = useState<AppSection>(() => {
    try {
      let targetUser: Profile | null = null;
      const saved = localStorage.getItem(STORAGE_KEYS.USER);
      if (saved) {
        targetUser = JSON.parse(saved);
      } else {
        const remRaw = localStorage.getItem(STORAGE_KEYS.REMEMBERED_MEMBER);
        if (remRaw) {
          const rem: RememberedMemberInfo = JSON.parse(remRaw);
          if (rem && rem.autoLogin && rem.memberNumber) {
            const cleanNum = String(rem.memberNumber).trim();
            targetUser = profiles.find((p) => String(p.member_number).trim() === cleanNum) || null;
          }
        }
      }
      if (targetUser) {
        if (isProtectedSegreteriaMember(targetUser) || targetUser.member_number === '9999' || targetUser.member_number === '9998') {
          return 'eliminacode';
        }
        if (isProtectedSuperAdmin(targetUser) || targetUser.role === 'admin') {
          return 'admin_dashboard';
        }
      }
    } catch {}
    return 'menu';
  });

  // Keep currentUser synchronized with updated roles/CD status in profiles and auto-login if remembered
  useEffect(() => {
    if (!currentUser) {
      try {
        const remRaw = localStorage.getItem(STORAGE_KEYS.REMEMBERED_MEMBER);
        if (remRaw) {
          const rem: RememberedMemberInfo = JSON.parse(remRaw);
          if (rem && rem.autoLogin && rem.memberNumber) {
            const cleanNum = String(rem.memberNumber).trim();
            const matched = profiles.find((p) => String(p.member_number).trim() === cleanNum);
            if (matched) {
              if (isProtectedSuperAdmin(matched)) {
                setCurrentUser(normalizeSuperAdminProfile(matched));
                setActiveSection('admin_dashboard');
              } else if (isProtectedAmministrativo7726(matched)) {
                setCurrentUser(normalizeProfile7726(matched));
                setActiveSection('menu');
              } else if (isProtectedSegreteriaMember(matched)) {
                setCurrentUser(normalizeProtectedSegreteriaProfile(cleanNum === '9998' ? '9998' : '9999', matched));
                setActiveSection('eliminacode');
              } else {
                const isCd = Boolean(matched.is_cd || (matched.roles && matched.roles.includes('CD')));
                setCurrentUser(matched);
                setActiveSection(isCd ? 'menu' : matched.role === 'admin' ? 'admin_dashboard' : 'presenze');
              }
            }
          }
        }
      } catch {}
      return;
    }
    if (isProtectedSuperAdmin(currentUser)) {
      const superProfile =
        profiles.find((p) => isProtectedSuperAdmin(p)) || normalizeSuperAdminProfile(currentUser);
      if (JSON.stringify(superProfile) !== JSON.stringify(currentUser)) {
        setCurrentUser(superProfile);
      }
      return;
    }
    if (isProtectedAmministrativo7726(currentUser)) {
      const p7726 =
        profiles.find((p) => isProtectedAmministrativo7726(p)) || normalizeProfile7726(currentUser);
      if (JSON.stringify(p7726) !== JSON.stringify(currentUser)) {
        setCurrentUser(p7726);
      }
      return;
    }
    if (isProtectedSegreteriaMember(currentUser) || currentUser.member_number === '9999' || currentUser.member_number === '9998') {
      const cardNum = currentUser.member_number === '9998' ? '9998' : '9999';
      const segProfile =
        profiles.find((p) => isProtectedSegreteriaMember(p) && String(p.member_number).trim() === cardNum) ||
        normalizeProtectedSegreteriaProfile(cardNum, currentUser);
      if (JSON.stringify(segProfile) !== JSON.stringify(currentUser)) {
        setCurrentUser(segProfile);
      }
      return;
    }
    const updated = profiles.find((p) => p.id === currentUser.id || p.member_number === currentUser.member_number);
    if (updated && JSON.stringify(updated) !== JSON.stringify(currentUser)) {
      setCurrentUser(updated);
    }
  }, [profiles, currentUser]);

  const isSuperAdmin = Boolean(
    currentUser &&
      (isProtectedSuperAdmin(currentUser) ||
        isProtectedAmministrativo7726(currentUser) ||
        currentUser.is_super_admin ||
        currentUser.role === 'admin')
  );

  const isCDMember = Boolean(
    currentUser &&
      (isSuperAdmin ||
        isCdMemberProfile(currentUser) ||
        currentUser.is_cd ||
        (currentUser.roles && currentUser.roles.includes('CD')))
  );

  const isDidatticaMember = Boolean(
    currentUser &&
      (isSuperAdmin ||
        currentUser.role === 'admin' ||
        (currentUser.roles && currentUser.roles.includes('Didattica')))
  );

  const isSegreteriaMember = Boolean(
    currentUser &&
      (isSuperAdmin ||
        isProtectedSegreteriaMember(currentUser) ||
        (currentUser.roles &&
          currentUser.roles.some((r) => r.trim().toLowerCase() === 'segreteria')))
  );

  const isAmministrativoMember = Boolean(
    currentUser &&
      (isSuperAdmin ||
        isAmministrativoOrAdmin(currentUser) ||
        (currentUser.roles &&
          currentUser.roles.some((r) => {
            const clean = String(r).toLowerCase().trim();
            return (
              clean.includes('amministr') ||
              clean === 'admin' ||
              clean.includes('contabil') ||
              clean.includes('tesorier')
            );
          })))
  );

  // Se l'utente autenticato ha il ruolo "Segreteria", rispetta i permessi dinamici configurati in Autorizzazioni
  useEffect(() => {
    if (!currentUser) return;
    const isSegreteriaOnlyUser =
      !isSuperAdmin &&
      (isProtectedSegreteriaMember(currentUser) ||
        Boolean(
          currentUser.roles &&
            currentUser.roles.some((r) => r.trim().toLowerCase() === 'segreteria')
        ));
    if (!isSegreteriaOnlyUser) return;
    if (activeSection === 'menu') return;
    if (activeSection === 'autorizzazioni') {
      setActiveSection('eliminacode');
      return;
    }
    const perm = computeUserSectionPermission(activeSection, currentUser, rolePermissions);
    if (perm === 'none') {
      setActiveSection('eliminacode');
    }
  }, [currentUser, isSuperAdmin, activeSection, rolePermissions]);

  const [fontScale, setFontScale] = useState<FontScale>(() => {
    return (localStorage.getItem(STORAGE_KEYS.FONT_SCALE) as FontScale) || 'large';
  });

  const [lightTheme, setLightTheme] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.LIGHT_THEME);
    return saved !== null ? saved === 'true' : true;
  });

  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.VOICE);
    return saved !== null ? saved === 'true' : true;
  });

  const [cloudConnected, setCloudConnected] = useState<boolean>(false);
  const [connectedDevices, setConnectedDevices] = useState<number>(1);
  const [lastCloudSync, setLastCloudSync] = useState<string | null>(null);
  const [publicUrl, setPublicUrl] = useState<string | null>(null);

  const isApplyingRemoteRef = useRef(false);
  const hasHydratedRef = useRef(false);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const profilesRef = useRef<Profile[]>(profiles);
  profilesRef.current = profiles;
  const availableRolesRef = useRef<string[]>(availableRoles);
  availableRolesRef.current = availableRoles;
  const profilesUpdatedAtRef = useRef(profilesUpdatedAt);
  profilesUpdatedAtRef.current = profilesUpdatedAt;
  const cashUpdatedAtRef = useRef(cashUpdatedAt);
  cashUpdatedAtRef.current = cashUpdatedAt;
  const cashMovementsRef = useRef<CashMovement[]>(cashMovements);
  cashMovementsRef.current = cashMovements;
  const cashOpeningBalanceRef = useRef<number>(cashOpeningBalance);
  cashOpeningBalanceRef.current = cashOpeningBalance;
  const expenseCategoriesRef = useRef<ExpenseCategory[]>(expenseCategories);
  expenseCategoriesRef.current = expenseCategories;
  const expenseCategoriesUpdatedAtRef = useRef(expenseCategoriesUpdatedAt);
  expenseCategoriesUpdatedAtRef.current = expenseCategoriesUpdatedAt;
  const lessonsRef = useRef<Lesson[]>(lessons);
  lessonsRef.current = lessons;
  const lessonsUpdatedAtRef = useRef(lessonsUpdatedAt);
  lessonsUpdatedAtRef.current = lessonsUpdatedAt;
  const classroomsRef = useRef<ClassroomInfo[]>(classrooms);
  classroomsRef.current = classrooms;
  const videoNoticesRef = useRef<VideoNotice[]>(videoNotices);
  videoNoticesRef.current = videoNotices;
  const videoNoticesUpdatedAtRef = useRef(videoNoticesUpdatedAt);
  videoNoticesUpdatedAtRef.current = videoNoticesUpdatedAt;
  const libraryBooksRef = useRef<LibraryBook[]>(libraryBooks);
  libraryBooksRef.current = libraryBooks;
  const libraryBooksUpdatedAtRef = useRef(libraryBooksUpdatedAt);
  libraryBooksUpdatedAtRef.current = libraryBooksUpdatedAt;
  const rolePermissionsRef = useRef<RolePermissionsMap>(rolePermissions);
  rolePermissionsRef.current = rolePermissions;
  const rolePermissionsUpdatedAtRef = useRef(rolePermissionsUpdatedAt);
  rolePermissionsUpdatedAtRef.current = rolePermissionsUpdatedAt;
  const excursionsRef = useRef<Excursion[]>(excursions);
  excursionsRef.current = excursions;
  const excursionPaymentsRef = useRef<ExcursionPayment[]>(excursionPayments);
  excursionPaymentsRef.current = excursionPayments;
  const excursionAdjustmentsRef = useRef<ExcursionAdjustment[]>(excursionAdjustments);
  excursionAdjustmentsRef.current = excursionAdjustments;
  const excursionsUpdatedAtRef = useRef(excursionsUpdatedAt);
  excursionsUpdatedAtRef.current = excursionsUpdatedAt;
  const electricBillsRef = useRef<ElectricBill[]>(electricBills);
  electricBillsRef.current = electricBills;
  const electricBillsUpdatedAtRef = useRef(electricBillsUpdatedAt);
  electricBillsUpdatedAtRef.current = electricBillsUpdatedAt;

  const bilanciRef = useRef<BilancioEsercizio[]>(bilanci);
  bilanciRef.current = bilanci;
  const bilancioContiRef = useRef<BilancioConto[]>(bilancioConti);
  bilancioContiRef.current = bilancioConti;
  const bilancioPreventivoRef = useRef<BilancioPreventivoRow[]>(bilancioPreventivo);
  bilancioPreventivoRef.current = bilancioPreventivo;
  const liquiditaSettingsRef = useRef<LiquiditaSetting[]>(liquiditaSettings);
  liquiditaSettingsRef.current = liquiditaSettings;
  const liquiditaRigheRef = useRef<LiquiditaRiga[]>(liquiditaRighe);
  liquiditaRigheRef.current = liquiditaRighe;
  const bilancioUpdatedAtRef = useRef(bilancioUpdatedAt);
  bilancioUpdatedAtRef.current = bilancioUpdatedAt;

  const eventiTipologieRef = useRef<TipoAttivitaEvento[]>(eventiTipologie);
  eventiTipologieRef.current = eventiTipologie;
  const eventiRef = useRef<Evento[]>(eventi);
  eventiRef.current = eventi;
  const eventiPrenotazioniRef = useRef<PrenotazioneEvento[]>(eventiPrenotazioni);
  eventiPrenotazioniRef.current = eventiPrenotazioni;
  const eventiUpdatedAtRef = useRef(eventiUpdatedAt);
  eventiUpdatedAtRef.current = eventiUpdatedAt;

  const queueUpdatedAtRef = useRef(queueState.updatedAt || 0);
  queueUpdatedAtRef.current = queueState.updatedAt || 0;

  // Real clock vs simulated clock
  const [isSimulatingTime, setIsSimulatingTime] = useState<boolean>(false);
  const [simulatedDay, setSimulatedDay] = useState<number>(() => {
    const d = new Date().getDay();
    return d === 0 ? 1 : d;
  });
  const [simulatedTime, setSimulatedTime] = useState<string>('10:15');
  const [realNow, setRealNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setRealNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  // Quando cambiano i profili in Anagrafica, ripara/aggiorna automaticamente eventuali turni in coda con "0801021400 Galleri" o numero tessera
  useEffect(() => {
    setQueueState((prev) => {
      const sanitized = sanitizeQueueState(prev, profiles);
      if (JSON.stringify(sanitized.items) !== JSON.stringify(prev.items)) {
        safeSetLocalStorage(STORAGE_KEYS.QUEUE_STATE, JSON.stringify(sanitized));
        return sanitized;
      }
      return prev;
    });
  }, [profiles]);

  const pushProfilesToServer = async (
    nextProfiles: Profile[],
    nextRoles: string[],
    updatedAt: number,
    forceReplace = false
  ) => {
    try {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: 'PROFILES_SYNC',
          profiles: nextProfiles,
          availableRoles: nextRoles,
          profilesUpdatedAt: updatedAt,
        });
      }
    } catch {
      // Ignore BroadcastChannel errors
    }

    try {
      const res = await fetch('/api/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profiles: nextProfiles,
          availableRoles: nextRoles,
          profilesUpdatedAt: updatedAt,
          forceReplace,
        }),
      });
      if (res.ok) {
        setCloudConnected(true);
        setLastCloudSync(new Date().toLocaleTimeString('it-IT'));
      }
    } catch {
      // Offline fallback
    }
  };

  // Salva in modo sincrono e triplo (localStorage + IndexedDB + Cloud /api/profiles) ogni modifica all'Anagrafica Soci
  const commitProfilesUpdate = (
    nextProfilesRaw: Profile[],
    nextRolesRaw?: string[],
    forceReplace = false
  ) => {
    const finalProfiles = ensureSuperAdminAndRoles(nextProfilesRaw);
    const finalRoles = ensureDefaultRolesList(
      nextRolesRaw && nextRolesRaw.length > 0 ? nextRolesRaw : availableRolesRef.current
    );
    const nowTs = Date.now();

    profilesRef.current = finalProfiles;
    availableRolesRef.current = finalRoles;
    profilesUpdatedAtRef.current = nowTs;

    setProfiles(finalProfiles);
    setAvailableRoles(finalRoles);
    setProfilesUpdatedAt(nowTs);

    // 1) Salvataggio immediato in localStorage
    safeSetLocalStorage(STORAGE_KEYS.PROFILES, JSON.stringify(finalProfiles));
    safeSetLocalStorage(STORAGE_KEYS.ROLES, JSON.stringify(finalRoles));
    safeSetLocalStorage(STORAGE_KEYS.PROFILES_TS, String(nowTs));
    if (isCustomizedProfiles(finalProfiles)) {
      safeSetLocalStorage(
        STORAGE_KEYS.PROTECTED_ANAGRAFICA,
        JSON.stringify({
          profiles: finalProfiles,
          availableRoles: finalRoles,
          updatedAt: nowTs,
        })
      );
    }

    // 2) Salvataggio immediato in IndexedDB (fino a 500MB, non soggetto al limite di 5MB di localStorage)
    saveAnagraficaToIndexedDB(finalProfiles, finalRoles, nowTs);

    // 3) Invio diretto e immediato al Cloud Server (/api/profiles)
    pushProfilesToServer(finalProfiles, finalRoles, nowTs, forceReplace);
  };

  const pushCloudSnapshot = async (snapshot: CloudDbSnapshot, eventLabel?: string) => {
    const enrichedSnapshot: CloudDbSnapshot = {
      ...snapshot,
      deletedCashMovementIds: Array.from(getDeletedCashIds()),
      deletedExpenseCategoryIds: Array.from(getDeletedCategoryIds()),
      expenseCategoriesUpdatedAt:
        typeof snapshot.expenseCategoriesUpdatedAt === 'number'
          ? snapshot.expenseCategoriesUpdatedAt
          : expenseCategoriesUpdatedAtRef.current,
    };

    try {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({ type: 'STATE_SYNC', db: enrichedSnapshot });
      }
    } catch {
      // Ignore BroadcastChannel errors
    }

    try {
      const res = await fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ db: enrichedSnapshot, eventLabel }),
      });
      if (res.ok) {
        const data = await res.json();
        setCloudConnected(true);
        if (data.publicUrl) setPublicUrl(data.publicUrl);
        if (typeof data.connectedDevices === 'number') {
          setConnectedDevices(Math.max(1, data.connectedDevices));
        }
        setLastCloudSync(new Date().toLocaleTimeString('it-IT'));
      }
    } catch {
      // Offline fallback
    }
  };

  const updateQueueState = (updater: (prev: QueueState) => QueueState) => {
    setQueueState((prev) => {
      const nowTs = Date.now();
      const next = sanitizeQueueState(
        {
          ...updater(prev),
          updatedAt: nowTs,
        },
        profilesRef.current
      );
      queueUpdatedAtRef.current = next.updatedAt || nowTs;
      safeSetLocalStorage(STORAGE_KEYS.QUEUE_STATE, JSON.stringify(next));
      try {
        if (broadcastChannelRef.current) {
          broadcastChannelRef.current.postMessage({ type: 'QUEUE_SYNC', queueState: next });
        }
      } catch {
        // Ignore
      }
      fetch('/api/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queueState: next }),
      }).catch(() => {});
      return next;
    });
  };

  const applyRemoteProfiles = (
    remoteProfiles: Profile[],
    remoteRoles?: string[],
    remoteTs = 0
  ) => {
    if (!Array.isArray(remoteProfiles) || remoteProfiles.length === 0) return false;
    const localProfiles = profilesRef.current;
    const localCustom = isCustomizedProfiles(localProfiles);
    const remoteCustom = isCustomizedProfiles(remoteProfiles);
    const localTs = profilesUpdatedAtRef.current;

    // REGOLA D'ORO: non sovrascrivere MAI un'Anagrafica Soci personalizzata/importata con i 20 profili demo iniziali!
    if (localCustom && !remoteCustom) {
      return false;
    }

    if (
      (remoteCustom && !localCustom) ||
      remoteTs > localTs ||
      (remoteCustom && remoteProfiles.length > localProfiles.length && remoteTs >= localTs)
    ) {
      const normalized = ensureSuperAdminAndRoles(remoteProfiles);
      const finalTs = remoteTs || Date.now();
      const finalRoles = ensureDefaultRolesList(
        Array.isArray(remoteRoles) && remoteRoles.length > 0
          ? remoteRoles
          : availableRolesRef.current
      );

      profilesRef.current = normalized;
      availableRolesRef.current = finalRoles;
      profilesUpdatedAtRef.current = finalTs;

      setProfiles(normalized);
      setAvailableRoles(finalRoles);
      setProfilesUpdatedAt(finalTs);

      safeSetLocalStorage(STORAGE_KEYS.PROFILES, JSON.stringify(normalized));
      safeSetLocalStorage(STORAGE_KEYS.ROLES, JSON.stringify(finalRoles));
      safeSetLocalStorage(STORAGE_KEYS.PROFILES_TS, String(finalTs));
      if (isCustomizedProfiles(normalized)) {
        safeSetLocalStorage(
          STORAGE_KEYS.PROTECTED_ANAGRAFICA,
          JSON.stringify({
            profiles: normalized,
            availableRoles: finalRoles,
            updatedAt: finalTs,
          })
        );
      }
      saveAnagraficaToIndexedDB(normalized, finalRoles, finalTs);
      return true;
    }

    return false;
  };

  const applyRemoteSnapshot = (db: CloudDbSnapshot) => {
    if (!db) return;
    isApplyingRemoteRef.current = true;

    const remoteProfTs = Number(db.profilesUpdatedAt || 0);
    const localProfTs = profilesUpdatedAtRef.current;
    const localCustom = isCustomizedProfiles(profilesRef.current);
    const remoteHasProfiles = Array.isArray(db.profiles) && db.profiles.length > 0;
    const remoteCustom = remoteHasProfiles ? isCustomizedProfiles(db.profiles) : false;
    let shouldPushBackLocalProtected = false;

    if (remoteHasProfiles) {
      const applied = applyRemoteProfiles(db.profiles, db.availableRoles, remoteProfTs);
      if (!applied && (localCustom && (!remoteCustom || localProfTs > remoteProfTs))) {
        shouldPushBackLocalProtected = true;
      }
    } else if (localCustom || profilesRef.current.length > 0) {
      // Il server non ha ancora i profili (es. dopo riavvio o chiamata /api/queue): invia subito l'Anagrafica locale al server!
      shouldPushBackLocalProtected = true;
    }

    // Unisci SEMPRE e immediatamente gli ID eliminati (sia movimenti che causali), indipendentemente dai timestamp
    const delCash = getDeletedCashIds();
    if (Array.isArray(db.deletedCashMovementIds) && db.deletedCashMovementIds.length > 0) {
      let changedDelCash = false;
      for (const id of db.deletedCashMovementIds) {
        if (id && !delCash.has(id)) {
          delCash.add(id);
          changedDelCash = true;
        }
      }
      if (changedDelCash) saveDeletedCashIds(delCash);
    }

    const delCat = getDeletedCategoryIds();
    if (Array.isArray(db.deletedExpenseCategoryIds) && db.deletedExpenseCategoryIds.length > 0) {
      let changedDelCat = false;
      for (const id of db.deletedExpenseCategoryIds) {
        if (id && !delCat.has(id)) {
          delCat.add(id);
          changedDelCat = true;
        }
      }
      if (changedDelCat) saveDeletedCategoryIds(delCat);
    }

    const remoteCatTs = Number(db.expenseCategoriesUpdatedAt || 0);
    const localCatTs = expenseCategoriesUpdatedAtRef.current;
    const remoteCashTs = Number(db.cashUpdatedAt || 0);
    const localCashTs = cashUpdatedAtRef.current;

    if (
      Array.isArray(db.expenseCategories) &&
      (remoteCatTs > localCatTs || (remoteCatTs === 0 && localCatTs === 0 && remoteCashTs > localCashTs))
    ) {
      const sanitizedCats = sanitizeClientExpenseCategories(db.expenseCategories, delCat);
      setExpenseCategories(sanitizedCats);
      expenseCategoriesRef.current = sanitizedCats;
      safeSetLocalStorage(STORAGE_KEYS.CATEGORIES, JSON.stringify(sanitizedCats));
      if (remoteCatTs > 0) {
        setExpenseCategoriesUpdatedAt(remoteCatTs);
        expenseCategoriesUpdatedAtRef.current = remoteCatTs;
        safeSetLocalStorage(STORAGE_KEYS.CATEGORIES_TS, String(remoteCatTs));
      }
    }

    if (remoteCashTs > localCashTs) {
      if (Array.isArray(db.cashMovements)) {
        const mergedMovements = reconcileCashMovements(cashMovementsRef.current, db.cashMovements, delCash);
        setCashMovements(mergedMovements);
        cashMovementsRef.current = mergedMovements;
        safeSetLocalStorage(STORAGE_KEYS.CASH_MOVEMENTS, JSON.stringify(mergedMovements));
      }
      if (typeof db.cashOpeningBalance === 'number') {
        const localBal = cashOpeningBalanceRef.current;
        if (localBal !== 500 && db.cashOpeningBalance === 500 && localCashTs > 0) {
          shouldPushBackLocalProtected = true;
        } else {
          setCashOpeningBalanceState(db.cashOpeningBalance);
          cashOpeningBalanceRef.current = db.cashOpeningBalance;
          safeSetLocalStorage(STORAGE_KEYS.CASH_BALANCE, String(db.cashOpeningBalance));
        }
      }
      if (remoteCashTs > 0) {
        setCashUpdatedAt(remoteCashTs);
        cashUpdatedAtRef.current = remoteCashTs;
        safeSetLocalStorage(STORAGE_KEYS.CASH_TS, String(remoteCashTs));
      }
      saveCashDataToIndexedDB({
        movements: cashMovementsRef.current,
        openingBalance: cashOpeningBalanceRef.current,
        categories: expenseCategoriesRef.current,
        categoriesUpdatedAt: expenseCategoriesUpdatedAtRef.current,
        updatedAt: remoteCashTs || Date.now(),
      });
    } else if (localCashTs > remoteCashTs || localCatTs > remoteCatTs) {
      shouldPushBackLocalProtected = true;
    }

    if (cashMovementsRef.current.some((m) => m && delCash.has(m.id))) {
      const cleaned = cashMovementsRef.current.filter((m) => m && !delCash.has(m.id));
      setCashMovements(cleaned);
      cashMovementsRef.current = cleaned;
      safeSetLocalStorage(STORAGE_KEYS.CASH_MOVEMENTS, JSON.stringify(cleaned));
    }

    if (expenseCategoriesRef.current.some((c) => c && delCat.has(c.id))) {
      const cleanedCats = sanitizeClientExpenseCategories(expenseCategoriesRef.current, delCat);
      setExpenseCategories(cleanedCats);
      expenseCategoriesRef.current = cleanedCats;
      safeSetLocalStorage(STORAGE_KEYS.CATEGORIES, JSON.stringify(cleanedCats));
    }

    const remoteLessonsTs = Number(db.lessonsUpdatedAt || 0);
    const localLessonsTs = lessonsUpdatedAtRef.current;
    if (remoteLessonsTs > localLessonsTs) {
      if (Array.isArray(db.lessons)) {
        lessonsRef.current = db.lessons;
        setLessons(db.lessons);
        safeSetLocalStorage(STORAGE_KEYS.LESSONS, JSON.stringify(db.lessons));
      }
      if (remoteLessonsTs > 0) {
        lessonsUpdatedAtRef.current = remoteLessonsTs;
        setLessonsUpdatedAt(remoteLessonsTs);
        safeSetLocalStorage(STORAGE_KEYS.LESSONS_TS, String(remoteLessonsTs));
      }
    } else if (localLessonsTs > remoteLessonsTs && Array.isArray(lessonsRef.current)) {
      shouldPushBackLocalProtected = true;
    }

    const remoteVnTs = Number(db.videoNoticesUpdatedAt || 0);
    const localVnTs = videoNoticesUpdatedAtRef.current;
    const localCustomVn = isCustomizedVideoNotices(videoNoticesRef.current);
    const remoteCustomVn = Array.isArray(db.videoNotices) ? isCustomizedVideoNotices(db.videoNotices) : false;

    if (remoteCustomVn && remoteVnTs >= localVnTs) {
      if (Array.isArray(db.videoNotices)) {
        videoNoticesRef.current = db.videoNotices;
        setVideoNotices(db.videoNotices);
        safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES, JSON.stringify(db.videoNotices));
        saveVideoNoticesToIndexedDB(db.videoNotices, remoteVnTs || Date.now());
      }
      if (remoteVnTs > 0) {
        videoNoticesUpdatedAtRef.current = remoteVnTs;
        setVideoNoticesUpdatedAt(remoteVnTs);
        safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES_TS, String(remoteVnTs));
      }
    } else if (localCustomVn && (!remoteCustomVn || localVnTs > remoteVnTs)) {
      shouldPushBackLocalProtected = true;
    } else if (!localCustomVn && remoteVnTs > localVnTs && Array.isArray(db.videoNotices) && db.videoNotices.length > 0) {
      videoNoticesRef.current = db.videoNotices;
      setVideoNotices(db.videoNotices);
      safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES, JSON.stringify(db.videoNotices));
      saveVideoNoticesToIndexedDB(db.videoNotices, remoteVnTs || Date.now());
      if (remoteVnTs > 0) {
        videoNoticesUpdatedAtRef.current = remoteVnTs;
        setVideoNoticesUpdatedAt(remoteVnTs);
        safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES_TS, String(remoteVnTs));
      }
    }

    const remoteLbTs = Number(db.libraryBooksUpdatedAt || 0);
    const localLbTs = libraryBooksUpdatedAtRef.current;
    const localCustomLb = isCustomizedLibraryBooks(libraryBooksRef.current);
    const remoteCustomLb = Array.isArray(db.libraryBooks) ? isCustomizedLibraryBooks(db.libraryBooks) : false;

    if (remoteCustomLb && remoteLbTs >= localLbTs) {
      if (Array.isArray(db.libraryBooks)) {
        libraryBooksRef.current = db.libraryBooks;
        setLibraryBooks(db.libraryBooks);
        safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS, JSON.stringify(db.libraryBooks));
        saveLibraryBooksToIndexedDB(db.libraryBooks, remoteLbTs || Date.now());
      }
      if (remoteLbTs > 0) {
        libraryBooksUpdatedAtRef.current = remoteLbTs;
        setLibraryBooksUpdatedAt(remoteLbTs);
        safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS_TS, String(remoteLbTs));
      }
    } else if (localCustomLb && (!remoteCustomLb || localLbTs > remoteLbTs)) {
      shouldPushBackLocalProtected = true;
    } else if (!localCustomLb && (remoteLbTs > localLbTs || (localLbTs === 0 && Array.isArray(db.libraryBooks) && db.libraryBooks.length > 0))) {
      if (Array.isArray(db.libraryBooks)) {
        libraryBooksRef.current = db.libraryBooks;
        setLibraryBooks(db.libraryBooks);
        safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS, JSON.stringify(db.libraryBooks));
        saveLibraryBooksToIndexedDB(db.libraryBooks, remoteLbTs || Date.now());
      }
      if (remoteLbTs > 0) {
        libraryBooksUpdatedAtRef.current = remoteLbTs;
        setLibraryBooksUpdatedAt(remoteLbTs);
        safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS_TS, String(remoteLbTs));
      }
    }

    const remotePermsTs = Number(db.rolePermissionsUpdatedAt || 0);
    const localPermsTs = rolePermissionsUpdatedAtRef.current;
    if (remotePermsTs > localPermsTs && db.rolePermissions) {
      rolePermissionsRef.current = db.rolePermissions;
      setRolePermissions(db.rolePermissions);
      safeSetLocalStorage(STORAGE_KEYS.ROLE_PERMISSIONS, JSON.stringify(db.rolePermissions));
      saveRolePermissionsToIndexedDB(db.rolePermissions, remotePermsTs || Date.now());
      if (remotePermsTs > 0) {
        rolePermissionsUpdatedAtRef.current = remotePermsTs;
        setRolePermissionsUpdatedAt(remotePermsTs);
        safeSetLocalStorage(STORAGE_KEYS.ROLE_PERMISSIONS_TS, String(remotePermsTs));
      }
    } else if (localPermsTs > remotePermsTs && rolePermissionsRef.current) {
      shouldPushBackLocalProtected = true;
    }

    const remoteExcTs = Number(db.excursionsUpdatedAt || 0);
    const localExcTs = excursionsUpdatedAtRef.current;
    if (remoteExcTs > localExcTs && Array.isArray(db.excursions) && db.excursions.length > 0) {
      excursionsRef.current = db.excursions;
      setExcursions(db.excursions);
      safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS, JSON.stringify(db.excursions));
      if (Array.isArray(db.excursionPayments)) {
        excursionPaymentsRef.current = db.excursionPayments;
        setExcursionPayments(db.excursionPayments);
        safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS_PAYMENTS, JSON.stringify(db.excursionPayments));
      }
      if (Array.isArray(db.excursionAdjustments)) {
        excursionAdjustmentsRef.current = db.excursionAdjustments;
        setExcursionAdjustments(db.excursionAdjustments);
        safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS_ADJUSTMENTS, JSON.stringify(db.excursionAdjustments));
      }
      excursionsUpdatedAtRef.current = remoteExcTs;
      setExcursionsUpdatedAt(remoteExcTs);
      safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS_TS, String(remoteExcTs));
      saveLezioniCampoToIndexedDB({
        excursions: db.excursions,
        payments: db.excursionPayments || [],
        adjustments: db.excursionAdjustments || [],
        updatedAt: remoteExcTs || Date.now(),
      });
    } else if (localExcTs > remoteExcTs && Array.isArray(excursionsRef.current)) {
      shouldPushBackLocalProtected = true;
    }

    const remoteBillsTs = Number(db.electricBillsUpdatedAt || 0);
    const localBillsTs = electricBillsUpdatedAtRef.current;
    if (remoteBillsTs > localBillsTs && Array.isArray(db.electricBills) && db.electricBills.length > 0) {
      electricBillsRef.current = db.electricBills;
      setElectricBills(db.electricBills);
      safeSetLocalStorage(STORAGE_KEYS.ELECTRIC_BILLS, JSON.stringify(db.electricBills));
      electricBillsUpdatedAtRef.current = remoteBillsTs;
      setElectricBillsUpdatedAt(remoteBillsTs);
      safeSetLocalStorage(STORAGE_KEYS.ELECTRIC_BILLS_TS, String(remoteBillsTs));
      saveBolletteToIndexedDB({
        electricBills: db.electricBills,
        updatedAt: remoteBillsTs || Date.now(),
      });
    } else if (localBillsTs > remoteBillsTs && Array.isArray(electricBillsRef.current)) {
      shouldPushBackLocalProtected = true;
    }

    const remoteBilancioTs = Number(db.bilancioUpdatedAt || 0);
    const localBilancioTs = bilancioUpdatedAtRef.current;
    if (remoteBilancioTs > localBilancioTs && Array.isArray(db.bilanci) && db.bilanci.length > 0) {
      bilanciRef.current = db.bilanci;
      setBilanci(db.bilanci);
      safeSetLocalStorage(STORAGE_KEYS.BILANCI, JSON.stringify(db.bilanci));
      if (Array.isArray(db.bilancioConti)) {
        bilancioContiRef.current = db.bilancioConti;
        setBilancioConti(db.bilancioConti);
        safeSetLocalStorage(STORAGE_KEYS.BILANCIO_CONTI, JSON.stringify(db.bilancioConti));
      }
      if (Array.isArray(db.bilancioPreventivo)) {
        bilancioPreventivoRef.current = db.bilancioPreventivo;
        setBilancioPreventivo(db.bilancioPreventivo);
        safeSetLocalStorage(STORAGE_KEYS.BILANCIO_PREVENTIVO, JSON.stringify(db.bilancioPreventivo));
      }
      if (Array.isArray(db.liquiditaSettings)) {
        liquiditaSettingsRef.current = db.liquiditaSettings;
        setLiquiditaSettings(db.liquiditaSettings);
        safeSetLocalStorage(STORAGE_KEYS.LIQUIDITA_SETTINGS, JSON.stringify(db.liquiditaSettings));
      }
      if (Array.isArray(db.liquiditaRighe)) {
        liquiditaRigheRef.current = db.liquiditaRighe;
        setLiquiditaRighe(db.liquiditaRighe);
        safeSetLocalStorage(STORAGE_KEYS.LIQUIDITA_RIGHE, JSON.stringify(db.liquiditaRighe));
      }
      bilancioUpdatedAtRef.current = remoteBilancioTs;
      setBilancioUpdatedAt(remoteBilancioTs);
      safeSetLocalStorage(STORAGE_KEYS.BILANCIO_TS, String(remoteBilancioTs));
      saveBilancioToIndexedDB({
        bilanci: db.bilanci,
        bilancioConti: db.bilancioConti || [],
        bilancioPreventivo: db.bilancioPreventivo || [],
        liquiditaSettings: db.liquiditaSettings || [],
        liquiditaRighe: db.liquiditaRighe || [],
        updatedAt: remoteBilancioTs || Date.now(),
      });
    } else if (localBilancioTs > remoteBilancioTs && Array.isArray(bilanciRef.current)) {
      shouldPushBackLocalProtected = true;
    }

    const remoteEventiTs = Number(db.eventiUpdatedAt || 0);
    const localEventiTs = eventiUpdatedAtRef.current;
    if (remoteEventiTs > localEventiTs && Array.isArray(db.eventi) && db.eventi.length > 0) {
      eventiRef.current = db.eventi;
      setEventi(db.eventi);
      safeSetLocalStorage(STORAGE_KEYS.EVENTI, JSON.stringify(db.eventi));
      if (Array.isArray(db.eventiTipologie)) {
        eventiTipologieRef.current = db.eventiTipologie;
        setEventiTipologie(db.eventiTipologie);
        safeSetLocalStorage(STORAGE_KEYS.EVENTI_TIPI, JSON.stringify(db.eventiTipologie));
      }
      if (Array.isArray(db.eventiPrenotazioni)) {
        eventiPrenotazioniRef.current = db.eventiPrenotazioni;
        setEventiPrenotazioni(db.eventiPrenotazioni);
        safeSetLocalStorage(STORAGE_KEYS.EVENTI_PRENOTAZIONI, JSON.stringify(db.eventiPrenotazioni));
      }
      eventiUpdatedAtRef.current = remoteEventiTs;
      setEventiUpdatedAt(remoteEventiTs);
      safeSetLocalStorage(STORAGE_KEYS.EVENTI_TS, String(remoteEventiTs));
      saveEventiToIndexedDB({
        eventiTipologie: db.eventiTipologie || [],
        eventi: db.eventi,
        eventiPrenotazioni: db.eventiPrenotazioni || [],
        updatedAt: remoteEventiTs || Date.now(),
      });
    } else if (localEventiTs > remoteEventiTs && Array.isArray(eventiRef.current)) {
      shouldPushBackLocalProtected = true;
    }

    if (db.queueState) {
      const sanitizedRemoteQ = sanitizeQueueState(db.queueState, profilesRef.current);
      const remoteQueueTs = Number(sanitizedRemoteQ.updatedAt || 0);
      if (remoteQueueTs > queueUpdatedAtRef.current) {
        queueUpdatedAtRef.current = remoteQueueTs;
        setQueueState(sanitizedRemoteQ);
        safeSetLocalStorage(STORAGE_KEYS.QUEUE_STATE, JSON.stringify(sanitizedRemoteQ));
      }
    }

    let cleanedDuplicates = false;
    if (Array.isArray(db.attendance)) {
      const lessonsToUse = Array.isArray(db.lessons) ? db.lessons : lessonsRef.current;
      const sanitized = sanitizeSimultaneousAttendance(db.attendance, lessonsToUse);
      if (sanitized.length !== db.attendance.length) {
        cleanedDuplicates = true;
      }
      setAttendance(sanitized);
    }
    if (Array.isArray(db.classrooms) && db.classrooms.length > 0) {
      classroomsRef.current = db.classrooms;
      setClassrooms(db.classrooms);
      safeSetLocalStorage(STORAGE_KEYS.CLASSROOMS, JSON.stringify(db.classrooms));
    }

    if (Array.isArray(db.subjectNotes)) setSubjectNotes(db.subjectNotes);
    if (db.visualHeadcounts) setVisualHeadcounts(db.visualHeadcounts);
    if (Array.isArray(db.liveFeed)) setLiveFeed(db.liveFeed);
    setLastCloudSync(new Date().toLocaleTimeString('it-IT'));

    if (cleanedDuplicates || shouldPushBackLocalProtected) {
      isApplyingRemoteRef.current = false;
      if (shouldPushBackLocalProtected) {
        setTimeout(() => {
          pushProfilesToServer(
            profilesRef.current,
            availableRolesRef.current,
            profilesUpdatedAtRef.current || Date.now()
          );
          pushCloudSnapshot({
            profiles: profilesRef.current,
            availableRoles: availableRolesRef.current,
            profilesUpdatedAt: profilesUpdatedAtRef.current || Date.now(),
            expenseCategories: expenseCategoriesRef.current,
            cashMovements: cashMovementsRef.current,
            cashOpeningBalance: cashOpeningBalanceRef.current,
            cashUpdatedAt: cashUpdatedAtRef.current,
            lessons: lessonsRef.current,
            lessonsUpdatedAt: lessonsUpdatedAtRef.current,
            videoNotices: videoNoticesRef.current,
            videoNoticesUpdatedAt: videoNoticesUpdatedAtRef.current,
            libraryBooks: libraryBooksRef.current,
            libraryBooksUpdatedAt: libraryBooksUpdatedAtRef.current,
            rolePermissions: rolePermissionsRef.current,
            rolePermissionsUpdatedAt: rolePermissionsUpdatedAtRef.current,
            attendance: Array.isArray(db.attendance) ? db.attendance : attendance,
            subjectNotes: Array.isArray(db.subjectNotes) ? db.subjectNotes : subjectNotes,
            visualHeadcounts: db.visualHeadcounts || visualHeadcounts,
            liveFeed: Array.isArray(db.liveFeed) ? db.liveFeed : liveFeed,
            queueState,
            updatedAt: new Date().toISOString(),
          });
        }, 100);
      }
    } else {
      setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 80);
    }
  };

  useEffect(() => {
    let isCancelled = false;

    async function initHydration() {
      // 1) Attendi il completamento di tutti i recuperi locali da IndexedDB
      try {
        const [
          idbData,
          idbBooks,
          idbCash,
          idbVn,
          idbPerms,
          idbLezioni,
          idbBollette,
          idbBilancio,
          idbEventi,
        ] = await Promise.all([
          loadAnagraficaFromIndexedDB(),
          loadLibraryBooksFromIndexedDB(),
          loadCashDataFromIndexedDB(),
          loadVideoNoticesFromIndexedDB(),
          loadRolePermissionsFromIndexedDB(),
          loadLezioniCampoFromIndexedDB(),
          loadBolletteFromIndexedDB(),
          loadBilancioFromIndexedDB(),
          loadEventiFromIndexedDB(),
        ]);

        if (isCancelled) return;

        // Anagrafica
        if (idbData && Array.isArray(idbData.profiles) && idbData.profiles.length > 0) {
          const idbCustom = isCustomizedProfiles(idbData.profiles);
          const curCustom = isCustomizedProfiles(profilesRef.current);
          const idbTs = Number(idbData.updatedAt || 0);
          if (
            (idbCustom && !curCustom) ||
            (idbCustom && idbData.profiles.length > profilesRef.current.length) ||
            idbTs > profilesUpdatedAtRef.current
          ) {
            const restored = ensureSuperAdminAndRoles(idbData.profiles);
            const restoredRoles = ensureDefaultRolesList(
              Array.isArray(idbData.availableRoles) && idbData.availableRoles.length > 0
                ? idbData.availableRoles
                : availableRolesRef.current
            );
            const restoredTs = Math.max(idbTs, Date.now());
            profilesRef.current = restored;
            availableRolesRef.current = restoredRoles;
            profilesUpdatedAtRef.current = restoredTs;
            setProfiles(restored);
            setAvailableRoles(restoredRoles);
            setProfilesUpdatedAt(restoredTs);
            safeSetLocalStorage(STORAGE_KEYS.PROFILES, JSON.stringify(restored));
            safeSetLocalStorage(STORAGE_KEYS.ROLES, JSON.stringify(restoredRoles));
            safeSetLocalStorage(STORAGE_KEYS.PROFILES_TS, String(restoredTs));
            pushProfilesToServer(restored, restoredRoles, restoredTs);
          } else if (curCustom) {
            saveAnagraficaToIndexedDB(
              profilesRef.current,
              availableRolesRef.current,
              profilesUpdatedAtRef.current || Date.now()
            );
          }
        } else if (isCustomizedProfiles(profilesRef.current)) {
          saveAnagraficaToIndexedDB(
            profilesRef.current,
            availableRolesRef.current,
            profilesUpdatedAtRef.current || Date.now()
          );
        }

        // Libri Biblioteca
        if (idbBooks && Array.isArray(idbBooks.books) && idbBooks.books.length > 0) {
          const idbTs = Number(idbBooks.updatedAt || 0);
          if (
            idbTs > libraryBooksUpdatedAtRef.current ||
            libraryBooksRef.current.length === 0 ||
            isCustomizedLibraryBooks(idbBooks.books)
          ) {
            libraryBooksRef.current = idbBooks.books;
            libraryBooksUpdatedAtRef.current = idbTs;
            setLibraryBooks(idbBooks.books);
            setLibraryBooksUpdatedAt(idbTs);
            safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS, JSON.stringify(idbBooks.books));
            safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS_TS, String(idbTs));
          }
        }

        // Piccola Cassa
        if (idbCash) {
          const idbTs = Number(idbCash.updatedAt || 0);
          const idbCatTs = Number(idbCash.categoriesUpdatedAt || 0);
          if (
            idbTs > cashUpdatedAtRef.current ||
            (Array.isArray(idbCash.movements) && idbCash.movements.some((m) => m.status === 'pagato'))
          ) {
            if (Array.isArray(idbCash.movements)) {
              const merged = reconcileCashMovements(
                cashMovementsRef.current,
                idbCash.movements,
                getDeletedCashIds()
              );
              cashMovementsRef.current = merged;
              setCashMovements(merged);
              safeSetLocalStorage(STORAGE_KEYS.CASH_MOVEMENTS, JSON.stringify(merged));
            }
            if (typeof idbCash.openingBalance === 'number') {
              cashOpeningBalanceRef.current = idbCash.openingBalance;
              setCashOpeningBalanceState(idbCash.openingBalance);
              safeSetLocalStorage(STORAGE_KEYS.CASH_BALANCE, String(idbCash.openingBalance));
            }
            if (
              Array.isArray(idbCash.categories) &&
              idbCatTs >= expenseCategoriesUpdatedAtRef.current
            ) {
              const sanitizedIdbCats = sanitizeClientExpenseCategories(
                idbCash.categories,
                getDeletedCategoryIds()
              );
              expenseCategoriesRef.current = sanitizedIdbCats;
              setExpenseCategories(sanitizedIdbCats);
              safeSetLocalStorage(STORAGE_KEYS.CATEGORIES, JSON.stringify(sanitizedIdbCats));
              if (idbCatTs > expenseCategoriesUpdatedAtRef.current) {
                expenseCategoriesUpdatedAtRef.current = idbCatTs;
                setExpenseCategoriesUpdatedAt(idbCatTs);
                safeSetLocalStorage(STORAGE_KEYS.CATEGORIES_TS, String(idbCatTs));
              }
            }
            const finalCashTs = Math.max(idbTs, cashUpdatedAtRef.current);
            cashUpdatedAtRef.current = finalCashTs;
            setCashUpdatedAt(finalCashTs);
            safeSetLocalStorage(STORAGE_KEYS.CASH_TS, String(finalCashTs));
          }
        }

        // Avvisi Video
        if (idbVn && Array.isArray(idbVn.notices) && idbVn.notices.length > 0) {
          const idbTs = Number(idbVn.updatedAt || 0);
          if (
            idbTs > videoNoticesUpdatedAtRef.current ||
            videoNoticesRef.current.length === 0 ||
            isCustomizedVideoNotices(idbVn.notices)
          ) {
            videoNoticesRef.current = idbVn.notices;
            videoNoticesUpdatedAtRef.current = idbTs;
            setVideoNotices(idbVn.notices);
            setVideoNoticesUpdatedAt(idbTs);
            safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES, JSON.stringify(idbVn.notices));
            safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES_TS, String(idbTs));
          }
        }

        // Autorizzazioni Ruoli
        if (idbPerms && idbPerms.permissions) {
          const idbTs = Number(idbPerms.updatedAt || 0);
          if (idbTs > rolePermissionsUpdatedAtRef.current) {
            rolePermissionsRef.current = idbPerms.permissions;
            rolePermissionsUpdatedAtRef.current = idbTs;
            setRolePermissions(idbPerms.permissions);
            setRolePermissionsUpdatedAt(idbTs);
            safeSetLocalStorage(STORAGE_KEYS.ROLE_PERMISSIONS, JSON.stringify(idbPerms.permissions));
            safeSetLocalStorage(STORAGE_KEYS.ROLE_PERMISSIONS_TS, String(idbTs));
          }
        }

        // Lezioni sul Campo
        if (idbLezioni && Array.isArray(idbLezioni.excursions) && idbLezioni.excursions.length > 0) {
          const idbTs = Number(idbLezioni.updatedAt || 0);
          if (idbTs > excursionsUpdatedAtRef.current || excursionsRef.current.length === 0) {
            excursionsRef.current = idbLezioni.excursions;
            setExcursions(idbLezioni.excursions);
            if (Array.isArray(idbLezioni.payments)) {
              excursionPaymentsRef.current = idbLezioni.payments;
              setExcursionPayments(idbLezioni.payments);
            }
            if (Array.isArray(idbLezioni.adjustments)) {
              excursionAdjustmentsRef.current = idbLezioni.adjustments;
              setExcursionAdjustments(idbLezioni.adjustments);
            }
            excursionsUpdatedAtRef.current = idbTs;
            setExcursionsUpdatedAt(idbTs);
            safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS, JSON.stringify(idbLezioni.excursions));
            safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS_PAYMENTS, JSON.stringify(idbLezioni.payments || []));
            safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS_ADJUSTMENTS, JSON.stringify(idbLezioni.adjustments || []));
            safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS_TS, String(idbTs));
          }
        }

        // Bollette
        if (idbBollette && Array.isArray(idbBollette.electricBills) && idbBollette.electricBills.length > 0) {
          const idbTs = Number(idbBollette.updatedAt || 0);
          if (idbTs > electricBillsUpdatedAtRef.current || electricBillsRef.current.length === 0) {
            electricBillsRef.current = idbBollette.electricBills;
            setElectricBills(idbBollette.electricBills);
            electricBillsUpdatedAtRef.current = idbTs;
            setElectricBillsUpdatedAt(idbTs);
            safeSetLocalStorage(STORAGE_KEYS.ELECTRIC_BILLS, JSON.stringify(idbBollette.electricBills));
            safeSetLocalStorage(STORAGE_KEYS.ELECTRIC_BILLS_TS, String(idbTs));
          }
        }

        // Bilancio
        if (idbBilancio && Array.isArray(idbBilancio.bilanci) && idbBilancio.bilanci.length > 0) {
          const idbTs = Number(idbBilancio.updatedAt || 0);
          if (idbTs > bilancioUpdatedAtRef.current || bilanciRef.current.length === 0) {
            bilanciRef.current = idbBilancio.bilanci;
            setBilanci(idbBilancio.bilanci);
            if (Array.isArray(idbBilancio.bilancioConti)) {
              bilancioContiRef.current = idbBilancio.bilancioConti;
              setBilancioConti(idbBilancio.bilancioConti);
            }
            if (Array.isArray(idbBilancio.bilancioPreventivo)) {
              bilancioPreventivoRef.current = idbBilancio.bilancioPreventivo;
              setBilancioPreventivo(idbBilancio.bilancioPreventivo);
            }
            if (Array.isArray(idbBilancio.liquiditaSettings)) {
              liquiditaSettingsRef.current = idbBilancio.liquiditaSettings;
              setLiquiditaSettings(idbBilancio.liquiditaSettings);
            }
            if (Array.isArray(idbBilancio.liquiditaRighe)) {
              liquiditaRigheRef.current = idbBilancio.liquiditaRighe;
              setLiquiditaRighe(idbBilancio.liquiditaRighe);
            }
            bilancioUpdatedAtRef.current = idbTs;
            setBilancioUpdatedAt(idbTs);
            safeSetLocalStorage(STORAGE_KEYS.BILANCI, JSON.stringify(idbBilancio.bilanci));
            safeSetLocalStorage(STORAGE_KEYS.BILANCIO_CONTI, JSON.stringify(idbBilancio.bilancioConti || []));
            safeSetLocalStorage(STORAGE_KEYS.BILANCIO_PREVENTIVO, JSON.stringify(idbBilancio.bilancioPreventivo || []));
            safeSetLocalStorage(STORAGE_KEYS.LIQUIDITA_SETTINGS, JSON.stringify(idbBilancio.liquiditaSettings || []));
            safeSetLocalStorage(STORAGE_KEYS.LIQUIDITA_RIGHE, JSON.stringify(idbBilancio.liquiditaRighe || []));
            safeSetLocalStorage(STORAGE_KEYS.BILANCIO_TS, String(idbTs));
          }
        }

        // Eventi e Prenotazioni
        if (idbEventi && Array.isArray(idbEventi.eventi) && idbEventi.eventi.length > 0) {
          const idbTs = Number(idbEventi.updatedAt || 0);
          if (idbTs > eventiUpdatedAtRef.current || eventiRef.current.length === 0) {
            eventiRef.current = idbEventi.eventi;
            setEventi(idbEventi.eventi);
            if (Array.isArray(idbEventi.eventiTipologie)) {
              eventiTipologieRef.current = idbEventi.eventiTipologie;
              setEventiTipologie(idbEventi.eventiTipologie);
            }
            if (Array.isArray(idbEventi.eventiPrenotazioni)) {
              eventiPrenotazioniRef.current = idbEventi.eventiPrenotazioni;
              setEventiPrenotazioni(idbEventi.eventiPrenotazioni);
            }
            eventiUpdatedAtRef.current = idbTs;
            setEventiUpdatedAt(idbTs);
            safeSetLocalStorage(STORAGE_KEYS.EVENTI, JSON.stringify(idbEventi.eventi));
            safeSetLocalStorage(STORAGE_KEYS.EVENTI_TIPI, JSON.stringify(idbEventi.eventiTipologie || []));
            safeSetLocalStorage(STORAGE_KEYS.EVENTI_PRENOTAZIONI, JSON.stringify(idbEventi.eventiPrenotazioni || []));
            safeSetLocalStorage(STORAGE_KEYS.EVENTI_TS, String(idbTs));
          }
        }
      } catch (err) {
        console.warn('Errore idb hydration:', err);
      }

      if (isCancelled) return;

      // 2) Sincronizzazione con il Cloud Server (/api/state) SOLO DOPO che la memoria locale è protetta
      try {
        const lastEtag = safeGetLocalStorage('q3_last_state_etag');
        const headers: Record<string, string> = {};
        if (lastEtag) headers['If-None-Match'] = lastEtag;
        const res = await fetch('/api/state', { headers });
        if (res.status === 304) {
          // I dati sul cloud sono invariati: 0 byte scaricati!
          setCloudConnected(true);
          hasHydratedRef.current = true;
          return;
        }
        const newEtag = res.headers.get('ETag');
        if (newEtag) safeSetLocalStorage('q3_last_state_etag', newEtag);
        const data = await res.json();
        if (isCancelled) return;
        setCloudConnected(true);
        if (data.publicUrl) setPublicUrl(data.publicUrl);
        if (typeof data.connectedDevices === 'number') {
          setConnectedDevices(Math.max(1, data.connectedDevices));
        }
        const serverHasData =
          data.db &&
          ((Array.isArray(data.db.attendance) && data.db.attendance.length > 0) ||
            (Array.isArray(data.db.profiles) && data.db.profiles.length > 0) ||
            (Array.isArray(data.db.libraryBooks) && data.db.libraryBooks.length > 0) ||
            Number(data.db.profilesUpdatedAt || 0) > 0 ||
            Number(data.db.cashUpdatedAt || 0) > 0 ||
            Number(data.db.libraryBooksUpdatedAt || 0) > 0 ||
            Number(data.db.queueState?.updatedAt || 0) > 0);

        if (serverHasData) {
          applyRemoteSnapshot(data.db);
          hasHydratedRef.current = true;
        } else {
          hasHydratedRef.current = true;
          pushProfilesToServer(
            profilesRef.current,
            availableRolesRef.current,
            profilesUpdatedAtRef.current || Date.now()
          );
          pushCloudSnapshot({
            profiles: profilesRef.current,
            availableRoles: availableRolesRef.current,
            profilesUpdatedAt: profilesUpdatedAtRef.current,
            expenseCategories: expenseCategoriesRef.current,
            cashMovements: cashMovementsRef.current,
            cashOpeningBalance: cashOpeningBalanceRef.current,
            cashUpdatedAt: cashUpdatedAtRef.current,
            lessons: lessonsRef.current,
            lessonsUpdatedAt: lessonsUpdatedAtRef.current,
            videoNotices: videoNoticesRef.current,
            videoNoticesUpdatedAt: videoNoticesUpdatedAtRef.current,
            libraryBooks: libraryBooksRef.current,
            libraryBooksUpdatedAt: libraryBooksUpdatedAtRef.current,
            attendance,
            subjectNotes,
            visualHeadcounts,
            liveFeed,
            queueState,
            updatedAt: new Date().toISOString(),
          });
        }
      } catch {
        hasHydratedRef.current = true;
        setCloudConnected(false);
      }
    }

    initHydration();

    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/events');
      es.onopen = () => setCloudConnected(true);
      es.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.publicUrl) setPublicUrl(parsed.publicUrl);
          if (parsed.type === 'CONNECTED' && typeof parsed.connectedClients === 'number') {
            setConnectedDevices(Math.max(1, parsed.connectedClients));
          } else if (parsed.type === 'STATE_SYNC' && parsed.payload?.db) {
            applyRemoteSnapshot(parsed.payload.db);
          } else if (parsed.type === 'PROFILES_SYNC' && parsed.payload?.profiles) {
            applyRemoteProfiles(
              parsed.payload.profiles,
              parsed.payload.availableRoles,
              Number(parsed.payload.profilesUpdatedAt || 0)
            );
            setLastCloudSync(new Date().toLocaleTimeString('it-IT'));
          } else if (parsed.type === 'QUEUE_SYNC' && parsed.payload?.queueState) {
            const incomingQ = sanitizeQueueState(
              parsed.payload.queueState as QueueState,
              profilesRef.current
            );
            const incomingTs = Number(incomingQ.updatedAt || 0);
            if (incomingTs > queueUpdatedAtRef.current) {
              queueUpdatedAtRef.current = incomingTs;
              setQueueState(incomingQ);
              safeSetLocalStorage(STORAGE_KEYS.QUEUE_STATE, JSON.stringify(incomingQ));
              setLastCloudSync(new Date().toLocaleTimeString('it-IT'));
            }
          } else if (parsed.type === 'LESSONS_SYNC' && Array.isArray(parsed.payload?.lessons)) {
            const remoteTs = Number(parsed.payload.lessonsUpdatedAt || 0);
            if (remoteTs > lessonsUpdatedAtRef.current) {
              lessonsRef.current = parsed.payload.lessons;
              lessonsUpdatedAtRef.current = remoteTs;
              setLessons(parsed.payload.lessons);
              setLessonsUpdatedAt(remoteTs);
              safeSetLocalStorage(STORAGE_KEYS.LESSONS, JSON.stringify(parsed.payload.lessons));
              safeSetLocalStorage(STORAGE_KEYS.LESSONS_TS, String(remoteTs));
              setLastCloudSync(new Date().toLocaleTimeString('it-IT'));
            }
          } else if (parsed.type === 'VIDEO_NOTICES_SYNC' && Array.isArray(parsed.payload?.videoNotices)) {
            const remoteTs = Number(parsed.payload.videoNoticesUpdatedAt || 0);
            if (remoteTs > videoNoticesUpdatedAtRef.current) {
              videoNoticesRef.current = parsed.payload.videoNotices;
              videoNoticesUpdatedAtRef.current = remoteTs;
              setVideoNotices(parsed.payload.videoNotices);
              setVideoNoticesUpdatedAt(remoteTs);
              safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES, JSON.stringify(parsed.payload.videoNotices));
              safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES_TS, String(remoteTs));
              saveVideoNoticesToIndexedDB(parsed.payload.videoNotices, remoteTs);
              setLastCloudSync(new Date().toLocaleTimeString('it-IT'));
            }
          } else if (parsed.type === 'LIBRARY_BOOKS_SYNC' && Array.isArray(parsed.payload?.libraryBooks)) {
            const remoteTs = Number(parsed.payload.libraryBooksUpdatedAt || 0);
            if (remoteTs > libraryBooksUpdatedAtRef.current) {
              libraryBooksRef.current = parsed.payload.libraryBooks;
              libraryBooksUpdatedAtRef.current = remoteTs;
              setLibraryBooks(parsed.payload.libraryBooks);
              setLibraryBooksUpdatedAt(remoteTs);
              safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS, JSON.stringify(parsed.payload.libraryBooks));
              safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS_TS, String(remoteTs));
              setLastCloudSync(new Date().toLocaleTimeString('it-IT'));
            }
          } else if (parsed.type === 'PERMISSIONS_SYNC' && parsed.payload?.rolePermissions) {
            const remoteTs = Number(parsed.payload.rolePermissionsUpdatedAt || 0);
            if (remoteTs > rolePermissionsUpdatedAtRef.current) {
              rolePermissionsRef.current = parsed.payload.rolePermissions;
              rolePermissionsUpdatedAtRef.current = remoteTs;
              setRolePermissions(parsed.payload.rolePermissions);
              setRolePermissionsUpdatedAt(remoteTs);
              safeSetLocalStorage(STORAGE_KEYS.ROLE_PERMISSIONS, JSON.stringify(parsed.payload.rolePermissions));
              safeSetLocalStorage(STORAGE_KEYS.ROLE_PERMISSIONS_TS, String(remoteTs));
              saveRolePermissionsToIndexedDB(parsed.payload.rolePermissions, remoteTs);
              setLastCloudSync(new Date().toLocaleTimeString('it-IT'));
            }
          } else if (parsed.type === 'PUBLIC_URL' && parsed.payload?.publicUrl) {
            setPublicUrl(parsed.payload.publicUrl);
          }
        } catch {
          // Ignore malformed SSE message
        }
      };
      es.onerror = () => {
        setCloudConnected(false);
      };
    } catch {
      // Ignore SSE errors
    }

    try {
      const bc = new BroadcastChannel('quartimbra_cloud_channel');
      bc.onmessage = (ev) => {
        if (ev.data?.type === 'STATE_SYNC' && ev.data.db) {
          applyRemoteSnapshot(ev.data.db);
        } else if (ev.data?.type === 'PROFILES_SYNC' && ev.data.profiles) {
          applyRemoteProfiles(
            ev.data.profiles,
            ev.data.availableRoles,
            Number(ev.data.profilesUpdatedAt || 0)
          );
        } else if (ev.data?.type === 'LESSONS_SYNC' && Array.isArray(ev.data.lessons)) {
          const remoteTs = Number(ev.data.lessonsUpdatedAt || 0);
          if (remoteTs > lessonsUpdatedAtRef.current) {
            lessonsRef.current = ev.data.lessons;
            lessonsUpdatedAtRef.current = remoteTs;
            setLessons(ev.data.lessons);
            setLessonsUpdatedAt(remoteTs);
            safeSetLocalStorage(STORAGE_KEYS.LESSONS, JSON.stringify(ev.data.lessons));
            safeSetLocalStorage(STORAGE_KEYS.LESSONS_TS, String(remoteTs));
          }
        } else if (ev.data?.type === 'CLASSROOMS_SYNC' && Array.isArray(ev.data.classrooms)) {
          classroomsRef.current = ev.data.classrooms;
          setClassrooms(ev.data.classrooms);
          safeSetLocalStorage(STORAGE_KEYS.CLASSROOMS, JSON.stringify(ev.data.classrooms));
        } else if (ev.data?.type === 'VIDEO_NOTICES_SYNC' && Array.isArray(ev.data.videoNotices)) {
          const remoteTs = Number(ev.data.videoNoticesUpdatedAt || 0);
          if (remoteTs > videoNoticesUpdatedAtRef.current) {
            videoNoticesRef.current = ev.data.videoNotices;
            videoNoticesUpdatedAtRef.current = remoteTs;
            setVideoNotices(ev.data.videoNotices);
            setVideoNoticesUpdatedAt(remoteTs);
            safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES, JSON.stringify(ev.data.videoNotices));
            safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES_TS, String(remoteTs));
            saveVideoNoticesToIndexedDB(ev.data.videoNotices, remoteTs);
          }
        } else if (ev.data?.type === 'LIBRARY_BOOKS_SYNC' && Array.isArray(ev.data.libraryBooks)) {
          const remoteTs = Number(ev.data.libraryBooksUpdatedAt || 0);
          if (remoteTs > libraryBooksUpdatedAtRef.current) {
            libraryBooksRef.current = ev.data.libraryBooks;
            libraryBooksUpdatedAtRef.current = remoteTs;
            setLibraryBooks(ev.data.libraryBooks);
            setLibraryBooksUpdatedAt(remoteTs);
            safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS, JSON.stringify(ev.data.libraryBooks));
            safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS_TS, String(remoteTs));
          }
        } else if (ev.data?.type === 'PERMISSIONS_SYNC' && ev.data.rolePermissions) {
          const remoteTs = Number(ev.data.rolePermissionsUpdatedAt || 0);
          if (remoteTs > rolePermissionsUpdatedAtRef.current) {
            rolePermissionsRef.current = ev.data.rolePermissions;
            rolePermissionsUpdatedAtRef.current = remoteTs;
            setRolePermissions(ev.data.rolePermissions);
            setRolePermissionsUpdatedAt(remoteTs);
            safeSetLocalStorage(STORAGE_KEYS.ROLE_PERMISSIONS, JSON.stringify(ev.data.rolePermissions));
            safeSetLocalStorage(STORAGE_KEYS.ROLE_PERMISSIONS_TS, String(remoteTs));
            saveRolePermissionsToIndexedDB(ev.data.rolePermissions, remoteTs);
          }
        } else if (ev.data?.type === 'QUEUE_SYNC' && ev.data.queueState) {
          const incomingQ = sanitizeQueueState(
            ev.data.queueState as QueueState,
            profilesRef.current
          );
          const incomingTs = Number(incomingQ.updatedAt || 0);
          if (incomingTs > queueUpdatedAtRef.current) {
            queueUpdatedAtRef.current = incomingTs;
            setQueueState(incomingQ);
            safeSetLocalStorage(STORAGE_KEYS.QUEUE_STATE, JSON.stringify(incomingQ));
          }
        }
      };
      broadcastChannelRef.current = bc;
    } catch {
      // BroadcastChannel not supported
    }

    // Polling leggero di sicurezza per Eliminacode (/api/queue) così il Monitor Sala d'Attesa riceve sempre il turno anche se SSE viene bufferizzato
    const queuePollTimer = setInterval(() => {
      fetch('/api/queue')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data && data.ok && data.queueState) {
            const incomingQ = sanitizeQueueState(
              data.queueState as QueueState,
              profilesRef.current
            );
            if (Number(incomingQ.updatedAt || 0) > queueUpdatedAtRef.current) {
              setQueueState(incomingQ);
              safeSetLocalStorage(STORAGE_KEYS.QUEUE_STATE, JSON.stringify(incomingQ));
            }
          }
        })
        .catch(() => {});
    }, 25000);

    return () => {
      isCancelled = true;
      clearInterval(queuePollTimer);
      if (es) es.close();
      if (broadcastChannelRef.current) broadcastChannelRef.current.close();
    };
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-scale', fontScale);
    safeSetLocalStorage(STORAGE_KEYS.FONT_SCALE, fontScale);
  }, [fontScale]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.LIGHT_THEME, String(lightTheme));
  }, [lightTheme]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.VOICE, String(voiceEnabled));
  }, [voiceEnabled]);

  useEffect(() => {
    safeSetLocalStorage(STORAGE_KEYS.PROFILES, JSON.stringify(profiles));
    safeSetLocalStorage(STORAGE_KEYS.ROLES, JSON.stringify(availableRoles));
    safeSetLocalStorage(STORAGE_KEYS.PROFILES_TS, String(profilesUpdatedAt));
    if (isCustomizedProfiles(profiles)) {
      safeSetLocalStorage(
        STORAGE_KEYS.PROTECTED_ANAGRAFICA,
        JSON.stringify({
          profiles,
          availableRoles,
          updatedAt: profilesUpdatedAt || Date.now(),
        })
      );
      saveAnagraficaToIndexedDB(profiles, availableRoles, profilesUpdatedAt || Date.now());
    }
    safeSetLocalStorage(STORAGE_KEYS.CATEGORIES, JSON.stringify(expenseCategories));
    safeSetLocalStorage(STORAGE_KEYS.CATEGORIES_TS, String(expenseCategoriesUpdatedAt));
    safeSetLocalStorage(STORAGE_KEYS.CASH_MOVEMENTS, JSON.stringify(cashMovements));
    safeSetLocalStorage(STORAGE_KEYS.CASH_BALANCE, String(cashOpeningBalance));
    safeSetLocalStorage(STORAGE_KEYS.CASH_TS, String(cashUpdatedAt));
    saveCashDataToIndexedDB({
      movements: cashMovements,
      openingBalance: cashOpeningBalance,
      categories: expenseCategories,
      categoriesUpdatedAt: expenseCategoriesUpdatedAt,
      updatedAt: cashUpdatedAt || Date.now(),
    });
    safeSetLocalStorage(STORAGE_KEYS.LESSONS, JSON.stringify(lessons));
    safeSetLocalStorage(STORAGE_KEYS.LESSONS_TS, String(lessonsUpdatedAt));
    safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES, JSON.stringify(videoNotices));
    safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES_TS, String(videoNoticesUpdatedAt));
    safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS, JSON.stringify(libraryBooks));
    safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS_TS, String(libraryBooksUpdatedAt));
    saveLibraryBooksToIndexedDB(libraryBooks, libraryBooksUpdatedAt || Date.now());
    safeSetLocalStorage(STORAGE_KEYS.ATTENDANCE, JSON.stringify(attendance));
    safeSetLocalStorage(STORAGE_KEYS.CLASSROOMS, JSON.stringify(classrooms));
    safeSetLocalStorage(STORAGE_KEYS.NOTES, JSON.stringify(subjectNotes));
    safeSetLocalStorage(STORAGE_KEYS.HEADCOUNTS, JSON.stringify(visualHeadcounts));
    safeSetLocalStorage(STORAGE_KEYS.LIVE_FEED, JSON.stringify(liveFeed));

    // Invia al cloud solo DOPO che il client ha completato il caricamento iniziale da /api/state
    if (!isApplyingRemoteRef.current && hasHydratedRef.current) {
      pushCloudSnapshot({
        profiles,
        availableRoles,
        profilesUpdatedAt,
        expenseCategories,
        expenseCategoriesUpdatedAt,
        cashMovements,
        cashOpeningBalance,
        cashUpdatedAt,
        lessons,
        lessonsUpdatedAt,
        classrooms,
        videoNotices,
        videoNoticesUpdatedAt,
        libraryBooks,
        libraryBooksUpdatedAt,
        attendance,
        subjectNotes,
        visualHeadcounts,
        liveFeed,
        updatedAt: new Date().toISOString(),
      });
    }
  }, [
    profiles,
    availableRoles,
    profilesUpdatedAt,
    expenseCategories,
    expenseCategoriesUpdatedAt,
    cashMovements,
    cashOpeningBalance,
    cashUpdatedAt,
    lessons,
    lessonsUpdatedAt,
    classrooms,
    videoNotices,
    videoNoticesUpdatedAt,
    libraryBooks,
    libraryBooksUpdatedAt,
    attendance,
    subjectNotes,
    visualHeadcounts,
    liveFeed,
  ]);

  useEffect(() => {
    if (currentUser) {
      safeSetLocalStorage(STORAGE_KEYS.USER, JSON.stringify(currentUser));
    } else {
      try {
        localStorage.removeItem(STORAGE_KEYS.USER);
      } catch {
        // Ignore
      }
    }
  }, [currentUser]);

  const effectiveDay = isSimulatingTime ? simulatedDay : realNow.getDay();
  const effectiveTime = isSimulatingTime
    ? simulatedTime
    : realNow.toTimeString().slice(0, 5);

  const activeLessons = useMemo(() => {
    return lessons.filter((les) => {
      if (les.day_of_week !== effectiveDay) return false;
      const [sh, sm] = les.start_time.split(':').map(Number);
      const startMinus10 = Math.max(0, sh * 60 + sm - 10);
      const openTimeStr = `${String(Math.floor(startMinus10 / 60)).padStart(2, '0')}:${String(startMinus10 % 60).padStart(2, '0')}`;
      const closeTimeStr = les.end_time.slice(0, 5);
      return effectiveTime >= openTimeStr && effectiveTime <= closeTimeStr;
    });
  }, [lessons, effectiveDay, effectiveTime]);

  const getActiveLessonForRoom = (room: ClassroomKey): Lesson | null => {
    return activeLessons.find((l) => l.classroom === room) || null;
  };

  const todayIsoPrefix = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const getTodayAttendanceCountForLesson = (lessonId: string): number => {
    return attendance.filter(
      (a) => a.lesson_id === lessonId && a.created_at.slice(0, 10) === todayIsoPrefix
    ).length;
  };

  const getTodayAttendancesForRoom = (room: ClassroomKey): AttendanceRecord[] => {
    const activeLesson = getActiveLessonForRoom(room);
    if (activeLesson) {
      return attendance.filter(
        (a) => a.lesson_id === activeLesson.id && a.created_at.slice(0, 10) === todayIsoPrefix
      );
    }
    return attendance.filter(
      (a) => a.classroom === room && a.created_at.slice(0, 10) === todayIsoPrefix
    );
  };

  const myTodayAttendance = useMemo(() => {
    if (!currentUser) return [];
    return attendance.filter(
      (a) => a.user_id === currentUser.id && a.created_at.slice(0, 10) === todayIsoPrefix
    );
  }, [attendance, currentUser, todayIsoPrefix]);

  // Login: per i componenti CD (cd = sì) la password è 100000, per i soci ordinari è la tessera
  const signInMember = (
    rawCardNumber: string,
    password?: string
  ): {
    error: string | null;
    requiresPassword?: boolean;
    targetProfile?: Profile;
    isCdDirectAccess?: boolean;
  } => {
    const cleaned = rawCardNumber.trim();
    if (!cleaned) {
      return { error: 'Digita il numero della tua tessera per entrare.' };
    }

    // Identificazione del profilo
    let matched: Profile | undefined;

    if (cleaned === '2406') {
      matched = profiles.find((p) => isProtectedSuperAdmin(p)) || INITIAL_PROFILES[0];
    } else if (cleaned === '7726' || cleaned === '7796') {
      matched = profiles.find((p) => isProtectedAmministrativo7726(p)) || normalizeProfile7726();
    } else if (cleaned === '0000' || cleaned === '000' || cleaned === '00' || cleaned === '0') {
      matched =
        profiles.find((p) => isProtectedPresidenzaCinus(p)) ||
        INITIAL_PROFILES.find((p) => p.member_number === '0000');
    } else if (cleaned === '9999' || cleaned === '9998') {
      matched =
        profiles.find((p) => String(p.member_number).trim() === cleaned) ||
        normalizeProtectedSegreteriaProfile(cleaned as '9999' | '9998');
    } else {
      matched = profiles.find(
        (p) =>
          p.member_number.toLowerCase() === cleaned.toLowerCase() ||
          p.full_name.toLowerCase() === cleaned.toLowerCase() ||
          (/^\d+$/.test(cleaned) &&
            /^\d+$/.test(p.member_number.trim()) &&
            parseInt(cleaned, 10) > 0 &&
            parseInt(p.member_number.trim(), 10) === parseInt(cleaned, 10))
      );
    }

    if (!matched) {
      if (cleaned.toLowerCase() === 'admin' || cleaned.includes('@')) {
        return {
          error: 'Inserisci un numero di tessera socio valido (solo cifre).',
        };
      }
      return {
        error: 'Numero di tessera non presente in anagrafica soci. Verifica il numero o rivolgiti alla segreteria.',
      };
    }

    // Se il profilo ha una password personalizzata (es. PIN a 4 cifre)
    const hasCustomPassword = Boolean(matched.password && matched.password.trim());
    if (hasCustomPassword) {
      if (!password || !password.trim()) {
        return {
          error: null,
          requiresPassword: true,
          targetProfile: matched,
        };
      }
      if (password.trim() !== matched.password!.trim()) {
        return {
          error: "Password errata. Se l'hai dimenticata rivolgiti all'amministratore (2406).",
          requiresPassword: true,
          targetProfile: matched,
        };
      }
    }

    // Memorizza questo socio su questo smartphone con auto-login abilitato
    const remInfo: RememberedMemberInfo = {
      memberNumber: matched.member_number,
      fullName: matched.full_name,
      autoLogin: true,
      timestamp: Date.now(),
    };
    safeSetLocalStorage(STORAGE_KEYS.REMEMBERED_MEMBER, JSON.stringify(remInfo));
    setRememberedMember(remInfo);

    // Accesso confermato: imposta l'utente e naviga alla sezione autorizzata
    if (isProtectedSuperAdmin(matched)) {
      const superAdminProfile = normalizeSuperAdminProfile(matched);
      setProfiles((prev) => ensureSuperAdminAndRoles(prev));
      setCurrentUser(superAdminProfile);
      setActiveSection('admin_dashboard');
      return { error: null };
    }
    if (isProtectedAmministrativo7726(matched)) {
      const p7726 = normalizeProfile7726(matched);
      setProfiles((prev) => ensureSuperAdminAndRoles(prev));
      setCurrentUser(p7726);
      setActiveSection('menu');
      return { error: null };
    }
    if (isProtectedPresidenzaCinus(matched)) {
      setCurrentUser(matched);
      setActiveSection('menu');
      return { error: null };
    }
    if (isProtectedSegreteriaMember(matched)) {
      const numTrim = String(matched.member_number || '').trim();
      const segreteriaUser = normalizeProtectedSegreteriaProfile(
        numTrim === '9998' ? '9998' : '9999',
        matched
      );
      setCurrentUser(segreteriaUser);
      setActiveSection('eliminacode');
      return { error: null };
    }

    setCurrentUser(matched);
    setActiveSection(isCd ? 'menu' : matched.role === 'admin' ? 'admin_dashboard' : 'presenze');
    return { error: null };
  };

  const signInAdmin = (secretCode: string): { error: string | null } => {
    const cleaned = secretCode.trim().toLowerCase();
    if (cleaned === '2406') {
      const superAdminProfile = normalizeSuperAdminProfile(
        profiles.find((p) => isProtectedSuperAdmin(p)) || INITIAL_PROFILES[0]
      );
      setProfiles((prev) => ensureSuperAdminAndRoles(prev));
      setCurrentUser(superAdminProfile);
      setActiveSection('admin_dashboard');
      return { error: null };
    }
    if (cleaned === 'qu3' || cleaned === '100000') {
      const cdP = profiles.find((p) => isProtectedSuperAdmin(p)) || normalizeProfile7726();
      setCurrentUser(cdP);
      setActiveSection('menu');
      return { error: null };
    }
    return { error: 'Codice riservato non valido.' };
  };

  const signOut = () => {
    setCurrentUser(null);
    setActiveSection('presenze');
    // Quando si esce esplicitamente, disattiviamo l'auto-login automatico
    // ma conserviamo il profilo per permettere il rientro rapido con 1 tocco
    try {
      const remRaw = localStorage.getItem(STORAGE_KEYS.REMEMBERED_MEMBER);
      if (remRaw) {
        const rem: RememberedMemberInfo = JSON.parse(remRaw);
        rem.autoLogin = false;
        safeSetLocalStorage(STORAGE_KEYS.REMEMBERED_MEMBER, JSON.stringify(rem));
        setRememberedMember(rem);
      }
    } catch {}
  };

  const quickLoginRemembered = (): { ok: boolean; error?: string } => {
    try {
      const remRaw = localStorage.getItem(STORAGE_KEYS.REMEMBERED_MEMBER);
      if (!remRaw) return { ok: false, error: 'Nessun profilo memorizzato su questo telefono.' };
      const rem: RememberedMemberInfo = JSON.parse(remRaw);
      const cleanNum = String(rem.memberNumber || '').trim();
      const matched = profiles.find((p) => String(p.member_number).trim() === cleanNum);
      if (!matched) {
        return { ok: false, error: 'Socio memorizzato non trovato in anagrafica.' };
      }
      if (isProtectedSuperAdmin(matched)) {
        const superAdminProfile = normalizeSuperAdminProfile(matched);
        setProfiles((prev) => ensureSuperAdminAndRoles(prev));
        setCurrentUser(superAdminProfile);
        setActiveSection('admin_dashboard');
      } else if (isProtectedAmministrativo7726(matched)) {
        const p7726 = normalizeProfile7726(matched);
        setProfiles((prev) => ensureSuperAdminAndRoles(prev));
        setCurrentUser(p7726);
        setActiveSection('menu');
      } else if (isProtectedPresidenzaCinus(matched)) {
        setCurrentUser(matched);
        setActiveSection('menu');
      } else if (isProtectedSegreteriaMember(matched)) {
        const numTrim = String(matched.member_number || '').trim();
        const segreteriaUser = normalizeProtectedSegreteriaProfile(
          numTrim === '9998' ? '9998' : '9999',
          matched
        );
        setCurrentUser(segreteriaUser);
        setActiveSection('eliminacode');
      } else {
        const isCd = Boolean(matched.is_cd || (matched.roles && matched.roles.includes('CD')));
        setCurrentUser(matched);
        setActiveSection(isCd ? 'menu' : matched.role === 'admin' ? 'admin_dashboard' : 'presenze');
      }
      // Riabilita auto-login per i prossimi accessi
      rem.autoLogin = true;
      safeSetLocalStorage(STORAGE_KEYS.REMEMBERED_MEMBER, JSON.stringify(rem));
      setRememberedMember(rem);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Errore durante l\'accesso rapido.' };
    }
  };

  const forgetRememberedMember = () => {
    try {
      localStorage.removeItem(STORAGE_KEYS.REMEMBERED_MEMBER);
    } catch {}
    setRememberedMember(null);
  };

  const registerAttendance = (room: ClassroomKey) => {
    if (!currentUser) {
      return { ok: false, message: "Effettua prima l'accesso." };
    }

    const isSoleminisUser = (currentUser.sede || 'Quartu').toLowerCase() === 'soleminis';
    const isSoleminisRoom = room === 'polifunzionale';
    if (!isSuperAdmin && currentUser.role !== 'admin') {
      if (isSoleminisUser && !isSoleminisRoom) {
        return {
          ok: false,
          message: 'Sei iscritto nella sede di Soleminis. Puoi timbrare solo per le lezioni di Soleminis.',
        };
      }
      if (!isSoleminisUser && isSoleminisRoom) {
        return {
          ok: false,
          message: 'Sei iscritto nella sede di Quartu. Puoi timbrare solo per le lezioni di Quartu.',
        };
      }
    }

    const activeLesson = getActiveLessonForRoom(room);
    if (!activeLesson) {
      return {
        ok: false,
        message: 'Nessuna lezione attiva in questo momento in questa aula.',
      };
    }

    const already = attendance.some(
      (a) =>
        a.user_id === currentUser.id &&
        a.lesson_id === activeLesson.id &&
        a.created_at.slice(0, 10) === todayIsoPrefix
    );

    if (already) {
      return {
        ok: false,
        message: `Hai già registrato la tua presenza oggi per "${activeLesson.subject}".`,
      };
    }

    // Impedisce di essere presenti in 2 aule contemporaneamente (stesso orario / fasce orarie sovrapposte)
    const conflictingAtt = attendance.find((a) => {
      if (a.user_id !== currentUser.id) return false;
      if (a.created_at.slice(0, 10) !== todayIsoPrefix) return false;
      if (a.lesson_id === activeLesson.id) return false;
      const otherLesson = lessons.find((l) => l.id === a.lesson_id);
      if (otherLesson) {
        return doLessonsOverlap(otherLesson, activeLesson);
      }
      return false;
    });

    if (conflictingAtt) {
      const conflictLesson = lessons.find((l) => l.id === conflictingAtt.lesson_id);
      const conflictRoomLabel = CLASSROOM_LABELS[conflictingAtt.classroom] || conflictingAtt.classroom;
      return {
        ok: false,
        message: `Non puoi essere presente in 2 aule contemporaneamente! Risulti già registrato nello stesso orario in ${conflictRoomLabel}${
          conflictLesson
            ? ` (${conflictLesson.subject}, ${conflictLesson.start_time.slice(0, 5)}–${conflictLesson.end_time.slice(0, 5)})`
            : ''
        }. Se hai sbagliato aula, premi prima "Annulla" sulla presenza registrata in alto.`,
      };
    }

    const nowIso = new Date().toISOString();
    const newRecord: AttendanceRecord = {
      id: `att-${Date.now()}`,
      user_id: currentUser.id,
      classroom: room,
      lesson_id: activeLesson.id,
      created_at: nowIso,
    };

    const feedItem: LiveFeedEvent = {
      id: `feed-${Date.now()}`,
      timestamp: nowIso,
      memberNumber: currentUser.member_number,
      memberName: currentUser.full_name,
      classroom: room,
      subject: activeLesson.subject,
      action: 'stamp',
    };

    setAttendance((prev) => [newRecord, ...prev]);
    setLiveFeed((prev) => [feedItem, ...prev.slice(0, 49)]);

    playSuccessSound(
      `Presenza registrata in ${
        room === 'polifunzionale' ? 'Aula Polifunzionale' : `Aula ${room}`
      } per ${activeLesson.subject}`,
      voiceEnabled
    );

    return {
      ok: true,
      message: `Presenza confermata per "${activeLesson.subject}"!`,
      attendanceId: newRecord.id,
      lesson: activeLesson,
    };
  };

  const registerAssistedAttendance = (room: ClassroomKey, memberCardNumber: string) => {
    const cleanNum = memberCardNumber.trim();
    if (!cleanNum) {
      return { ok: false, message: 'Inserisci il numero di tessera del socio.' };
    }

    const activeLesson = getActiveLessonForRoom(room);
    if (!activeLesson) {
      return { ok: false, message: 'Nessuna lezione attiva in quest\'aula in questo orario.' };
    }

    let member = profiles.find(
      (p) => p.role === 'member' && p.member_number.toLowerCase() === cleanNum.toLowerCase()
    );

    if (!member) {
      member = {
        id: `u-${cleanNum}`,
        member_number: cleanNum,
        full_name: `Socio Tessera N° ${cleanNum}`,
        sede: room === 'polifunzionale' ? 'Soleminis' : 'Quartu',
        role: 'member',
        is_cd: false,
        roles: ['Socio'],
        joined_year: new Date().getFullYear(),
      };
      setProfiles((prev) => [...prev, member!]);
    }

    const already = attendance.some(
      (a) =>
        a.user_id === member!.id &&
        a.lesson_id === activeLesson.id &&
        a.created_at.slice(0, 10) === todayIsoPrefix
    );

    if (already) {
      return {
        ok: false,
        message: `${member.full_name} (Tessera ${member.member_number}) risulta già registrato in quest'aula.`,
      };
    }

    const conflictingAtt = attendance.find((a) => {
      if (a.user_id !== member!.id) return false;
      if (a.created_at.slice(0, 10) !== todayIsoPrefix) return false;
      if (a.lesson_id === activeLesson.id) return false;
      const otherLesson = lessons.find((l) => l.id === a.lesson_id);
      if (otherLesson) {
        return doLessonsOverlap(otherLesson, activeLesson);
      }
      return false;
    });

    if (conflictingAtt) {
      const conflictLesson = lessons.find((l) => l.id === conflictingAtt.lesson_id);
      const conflictRoomLabel = CLASSROOM_LABELS[conflictingAtt.classroom] || conflictingAtt.classroom;
      return {
        ok: false,
        message: `Impossibile registrare: ${member.full_name} (Tessera ${member.member_number}) risulta già presente nello stesso orario in ${conflictRoomLabel}${
          conflictLesson ? ` (${conflictLesson.subject})` : ''
        }.`,
      };
    }

    const nowIso = new Date().toISOString();
    const newRecord: AttendanceRecord = {
      id: `att-${Date.now()}`,
      user_id: member.id,
      classroom: room,
      lesson_id: activeLesson.id,
      created_at: nowIso,
    };

    const feedItem: LiveFeedEvent = {
      id: `feed-${Date.now()}`,
      timestamp: nowIso,
      memberNumber: member.member_number,
      memberName: member.full_name,
      classroom: room,
      subject: activeLesson.subject,
      action: 'assisted',
    };

    setAttendance((prev) => [newRecord, ...prev]);
    setLiveFeed((prev) => [feedItem, ...prev.slice(0, 49)]);

    return {
      ok: true,
      message: `Registrata presenza per ${member.full_name} (Tessera N° ${member.member_number}).`,
    };
  };

  const cancelAttendance = (attendanceId: string) => {
    setAttendance((prev) => prev.filter((a) => a.id !== attendanceId));
  };

  const rateAttendance = (attendanceId: string, rating: 1 | 2 | 3) => {
    setAttendance((prev) =>
      prev.map((a) => (a.id === attendanceId ? { ...a, rating } : a))
    );
  };

  const setRoomVisualHeadcount = (room: ClassroomKey, count: number) => {
    const safeCount = Math.max(0, Math.min(500, Math.round(count)));
    setVisualHeadcounts((prev) => ({
      ...prev,
      [room]: safeCount,
    }));
  };

  // Roles & CD Management (only Giampiero Pilia 7726 / Super Admin)
  const addCustomRole = (roleName: string) => {
    const clean = roleName.trim();
    if (!clean) return { ok: false, message: 'Inserisci il nome del ruolo.' };
    if (availableRolesRef.current.some((r) => r.toLowerCase() === clean.toLowerCase())) {
      return { ok: false, message: 'Questo ruolo esiste già.' };
    }
    const nextRoles = [...availableRolesRef.current, clean];
    commitProfilesUpdate(profilesRef.current, nextRoles);
    return { ok: true };
  };

  const toggleMemberCD = (userId: string, isCd: boolean) => {
    const next = profilesRef.current.map((p) => {
      if (p.id !== userId) return p;
      return {
        ...p,
        is_cd: isCd,
      };
    });
    commitProfilesUpdate(next);
  };

  const toggleMemberRole = (userId: string, roleName: string) => {
    if (roleName === 'CD') return;
    const next = profilesRef.current.map((p) => {
      if (p.id !== userId) return p;
      const currentRoles = (p.roles || ['Socio']).filter((r) => r !== 'CD');
      const hasRole = currentRoles.includes(roleName);
      const nextRoles = hasRole
        ? currentRoles.filter((r) => r !== roleName)
        : [...currentRoles, roleName];
      const finalRoles = nextRoles.length > 0 ? nextRoles : ['Socio'];
      return {
        ...p,
        roles: finalRoles,
      };
    });
    commitProfilesUpdate(next);
  };

  // Piccola Cassa Management
  const commitCashUpdate = (
    nextMovements: CashMovement[],
    nextBalance?: number,
    nextCategories?: ExpenseCategory[]
  ) => {
    const nowTs = Date.now();
    const delCash = getDeletedCashIds();
    const delCat = getDeletedCategoryIds();
    const cleanMovements = (nextMovements || []).filter((m) => m && m.id && !delCash.has(m.id));
    const finalBalance = typeof nextBalance === 'number' ? nextBalance : cashOpeningBalanceRef.current;
    const isCategoriesMutation = Array.isArray(nextCategories);
    const finalCats = sanitizeClientExpenseCategories(
      isCategoriesMutation ? nextCategories! : expenseCategoriesRef.current,
      delCat
    );
    const finalCatTs = isCategoriesMutation ? nowTs : expenseCategoriesUpdatedAtRef.current;

    cashMovementsRef.current = cleanMovements;
    cashOpeningBalanceRef.current = finalBalance;
    expenseCategoriesRef.current = finalCats;
    cashUpdatedAtRef.current = nowTs;
    if (isCategoriesMutation) {
      expenseCategoriesUpdatedAtRef.current = finalCatTs;
      setExpenseCategoriesUpdatedAt(finalCatTs);
      safeSetLocalStorage(STORAGE_KEYS.CATEGORIES_TS, String(finalCatTs));
    }

    setCashMovements(cleanMovements);
    setCashOpeningBalanceState(finalBalance);
    setExpenseCategories(finalCats);
    setCashUpdatedAt(nowTs);

    safeSetLocalStorage(STORAGE_KEYS.CASH_MOVEMENTS, JSON.stringify(cleanMovements));
    safeSetLocalStorage(STORAGE_KEYS.CASH_BALANCE, String(finalBalance));
    safeSetLocalStorage(STORAGE_KEYS.CATEGORIES, JSON.stringify(finalCats));
    safeSetLocalStorage(STORAGE_KEYS.CASH_TS, String(nowTs));

    saveCashDataToIndexedDB({
      movements: cleanMovements,
      openingBalance: finalBalance,
      categories: finalCats,
      categoriesUpdatedAt: finalCatTs,
      updatedAt: nowTs,
    });

    fetch('/api/cash', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cashMovements: cleanMovements,
        movements: cleanMovements,
        cashOpeningBalance: finalBalance,
        openingBalance: finalBalance,
        expenseCategories: finalCats,
        categories: finalCats,
        expenseCategoriesUpdatedAt: finalCatTs,
        deletedExpenseCategoryIds: Array.from(delCat),
        cashUpdatedAt: nowTs,
        updatedAt: nowTs,
        deletedCashMovementIds: Array.from(delCash),
      }),
    }).catch(() => {});

    pushCloudSnapshot({
      profiles: profilesRef.current,
      availableRoles: availableRolesRef.current,
      profilesUpdatedAt: profilesUpdatedAtRef.current,
      expenseCategories: finalCats,
      expenseCategoriesUpdatedAt: finalCatTs,
      deletedExpenseCategoryIds: Array.from(delCat),
      cashMovements: cleanMovements,
      deletedCashMovementIds: Array.from(delCash),
      cashOpeningBalance: finalBalance,
      cashUpdatedAt: nowTs,
      lessons: lessonsRef.current,
      lessonsUpdatedAt: lessonsUpdatedAtRef.current,
      videoNotices: videoNoticesRef.current,
      videoNoticesUpdatedAt: videoNoticesUpdatedAtRef.current,
      libraryBooks: libraryBooksRef.current,
      libraryBooksUpdatedAt: libraryBooksUpdatedAtRef.current,
      attendance,
      subjectNotes,
      visualHeadcounts,
      liveFeed,
      queueState,
      updatedAt: new Date().toISOString(),
    });
  };

  const setCashOpeningBalance = (amount: number) => {
    if (!(isSuperAdmin || isPiccolaCassaFullAdmin(currentUser))) return;
    const num = typeof amount === 'number' && !isNaN(amount) ? amount : 0;
    commitCashUpdate(cashMovementsRef.current, num);
  };

  const addExpenseCategory = (name: string, description?: string) => {
    if (!(isSuperAdmin || isPiccolaCassaFullAdmin(currentUser))) return;
    const clean = name.trim();
    if (!clean) return;
    const newCat: ExpenseCategory = {
      id: `cat-${Date.now()}`,
      name: clean,
      description: description?.trim() || '',
      is_active: true,
    };
    const delCat = getDeletedCategoryIds();
    const nextCats = sanitizeClientExpenseCategories([...expenseCategoriesRef.current, newCat], delCat);
    const nowTs = Date.now();
    try {
      fetch('/api/cash/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expenseCategories: nextCats,
          deletedExpenseCategoryIds: Array.from(delCat),
          expenseCategoriesUpdatedAt: nowTs,
        }),
      }).catch(() => {});
    } catch {}
    commitCashUpdate(cashMovementsRef.current, undefined, nextCats);
  };

  const updateExpenseCategory = (id: string, data: Partial<ExpenseCategory>) => {
    if (!(isSuperAdmin || isPiccolaCassaFullAdmin(currentUser))) return;
    const cleanedData: Partial<ExpenseCategory> = {
      ...data,
      ...(typeof data.name === 'string' ? { name: data.name.trim() } : {}),
      ...(typeof data.description === 'string' ? { description: data.description.trim() } : {}),
    };
    if (typeof cleanedData.name === 'string' && !cleanedData.name) return;
    const delCat = getDeletedCategoryIds();
    const nextCats = sanitizeClientExpenseCategories(
      expenseCategoriesRef.current.map((c) => (c.id === id ? { ...c, ...cleanedData } : c)),
      delCat
    );
    const nowTs = Date.now();
    try {
      fetch('/api/cash/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expenseCategories: nextCats,
          deletedExpenseCategoryIds: Array.from(delCat),
          expenseCategoriesUpdatedAt: nowTs,
        }),
      }).catch(() => {});
    } catch {}
    commitCashUpdate(cashMovementsRef.current, undefined, nextCats);
  };

  const deleteExpenseCategory = (id: string) => {
    if (!(isSuperAdmin || isPiccolaCassaFullAdmin(currentUser))) return;
    if (!id) return;
    const delCat = getDeletedCategoryIds();
    delCat.add(id);
    saveDeletedCategoryIds(delCat);
    const nextCats = sanitizeClientExpenseCategories(
      expenseCategoriesRef.current.filter((c) => c.id !== id),
      delCat
    );
    try {
      fetch('/api/cash/category/delete/' + encodeURIComponent(id), { method: 'POST' }).catch(() => {});
    } catch {}
    commitCashUpdate(cashMovementsRef.current, undefined, nextCats);
  };

  const addCashMovement = (movementData: Omit<CashMovement, 'id' | 'created_at'>): CashMovement => {
    const fullAdmin = Boolean(isSuperAdmin || isPiccolaCassaFullAdmin(currentUser));
    if (!fullAdmin && !canAccessPiccolaCassa(currentUser)) {
      return {
        ...movementData,
        id: `cash-blocked-${Date.now()}`,
        created_at: new Date().toISOString(),
      };
    }
    const sanitizedData: Omit<CashMovement, 'id' | 'created_at'> = fullAdmin
      ? movementData
      : {
          ...movementData,
          entry_type: movementData.entry_type === 'entrata' ? 'entrata' : 'spesa',
          status: 'inviato',
          amount_paid: null,
          payment_date: undefined,
          signed_by_treasurer: false,
          compiled_by_id: currentUser?.id || movementData.compiled_by_id,
          compiled_by_name: currentUser?.full_name || movementData.compiled_by_name,
        };
    const newMov: CashMovement = {
      ...sanitizedData,
      id: `cash-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    const nextMovements = [newMov, ...cashMovementsRef.current];
    commitCashUpdate(nextMovements);
    return newMov;
  };

  const updateCashMovement = (id: string, data: Partial<CashMovement>) => {
    if (!(isSuperAdmin || isPiccolaCassaFullAdmin(currentUser))) return;
    const nextMovements = cashMovementsRef.current.map((m) => (m.id === id ? { ...m, ...data } : m));
    commitCashUpdate(nextMovements);
  };

  const deleteCashMovement = (id: string) => {
    const fullAdmin = Boolean(isSuperAdmin || isPiccolaCassaFullAdmin(currentUser));
    if (!fullAdmin) {
      if (!currentUser || !canAccessPiccolaCassa(currentUser)) {
        return;
      }
      const target = cashMovementsRef.current.find((m) => m.id === id);
      if (!target || target.status === 'pagato') return;
      const uName = (currentUser.full_name || `${currentUser.first_name || ''} ${currentUser.last_name || ''}`)
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
      const cName = (target.compiled_by_name || '').trim().replace(/\s+/g, ' ').toLowerCase();
      const rName = (target.requester_name || `${target.first_name || ''} ${target.last_name || ''}`)
        .trim()
        .replace(/\s+/g, ' ')
        .toLowerCase();
      const userNum = String(currentUser.member_number || '').trim();
      const mNum = String(target.member_number || '').trim();
      const compiledByCurrent =
        target.compiled_by_id || cName
          ? (Boolean(target.compiled_by_id) && target.compiled_by_id === currentUser.id) ||
            Boolean(uName && cName && uName === cName)
          : target.requester_id === currentUser.id ||
            (Boolean(target.user_id) && target.user_id === currentUser.id) ||
            Boolean(userNum && mNum && userNum === mNum) ||
            Boolean(uName && rName && uName === rName);
      if (!compiledByCurrent) return;
    }

    const delSet = getDeletedCashIds();
    delSet.add(id);
    saveDeletedCashIds(delSet);
    const nextMovements = cashMovementsRef.current.filter((m) => m.id !== id);
    try {
      fetch('/api/cash/delete/' + encodeURIComponent(id), { method: 'POST' }).catch(() => {});
    } catch {}
    commitCashUpdate(nextMovements);
  };

  const importCashMovements = (incoming: CashMovement[], replaceAll = false) => {
    if (!(isSuperAdmin || isPiccolaCassaFullAdmin(currentUser))) return;
    if (!Array.isArray(incoming) || incoming.length === 0) return;
    const combined = replaceAll ? incoming : [...incoming, ...cashMovementsRef.current];
    const seen = new Set<string>();
    const result: CashMovement[] = [];
    for (const m of combined) {
      const sig = `${m.request_date}_${m.requester_name}_${m.amount_requested}_${m.entry_type}_${m.receipt_number || ''}`;
      if (!seen.has(sig)) {
        seen.add(sig);
        result.push(m);
      }
    }
    commitCashUpdate(result);
  };

  const addMember = (
    member_number: string,
    full_name: string,
    sede: 'Quartu' | 'Soleminis',
    phone?: string,
    is_cd = false,
    roles?: string[],
    email?: string
  ) => {
    const cleanNum = member_number.trim();
    if (!cleanNum) return { ok: false, message: 'Inserisci il numero di tessera.' };
    if (profilesRef.current.some((p) => p.member_number.toLowerCase() === cleanNum.toLowerCase())) {
      return { ok: false, message: 'Esiste già un socio con questo numero di tessera.' };
    }
    const cleanFullName = cleanPersonNameField(full_name) || `Socio ${cleanNum}`;
    const nameParts = cleanFullName.split(/\s+/);
    const firstName = nameParts.length > 1 ? nameParts.slice(0, -1).join(' ') : cleanFullName;
    const lastName = nameParts.length > 1 ? nameParts[nameParts.length - 1] : '';
    const cleanRoles = (roles && roles.length > 0 ? roles : ['Socio']).filter((r) => r !== 'CD');
    const finalRoles = cleanRoles.length > 0 ? cleanRoles : ['Socio'];
    const newProfile: Profile = {
      id: `u-${Date.now()}`,
      member_number: cleanNum,
      first_name: firstName,
      last_name: lastName,
      full_name: cleanFullName,
      sede,
      role: 'member',
      is_cd: Boolean(is_cd),
      roles: finalRoles,
      phone: phone?.trim() || '',
      email: email?.trim() || '',
      joined_year: new Date().getFullYear(),
    };
    commitProfilesUpdate([...profilesRef.current, newProfile]);
    return { ok: true };
  };

  const importMembersBatch = (rows: ImportedMemberRow[]) => {
    let added = 0;
    let updated = 0;
    const discoveredRoles = new Set(availableRolesRef.current);
    const next = [...profilesRef.current];
    const batchTs = Date.now();

    rows.forEach((row, idx) => {
      const cleanNum = String(row.member_number || '').trim();
      if (!cleanNum) return;

      const firstName = cleanPersonNameField(row.first_name);
      const lastName = cleanPersonNameField(row.last_name);
      const fullName = `${firstName} ${lastName}`.trim() || `Socio ${cleanNum}`;
      const sede: 'Quartu' | 'Soleminis' =
        String(row.sede || '')
          .trim()
          .toLowerCase()
          .includes('soleminis')
          ? 'Soleminis'
          : 'Quartu';

      const rawRole = String(row.roleName || 'Socio').trim() || 'Socio';
      const roleList = rawRole
        .split(/[,;/]+/)
        .map((r) => r.trim())
        .filter(Boolean);
      const finalRoles = roleList.length > 0 ? roleList : ['Socio'];
      finalRoles.forEach((r) => discoveredRoles.add(r));

      const isAdminRole = finalRoles.some((r) => r.toLowerCase() === 'amministratore');
      const isCd =
        isAdminRole || finalRoles.some((r) => r.toUpperCase() === 'CD');

      // 2406 (Super Admin) e 7726 (Amministrativo e CD) appartengono a Giampiero Pilia.
      const isCard2406 = cleanNum === '2406';
      const isCard7726 = cleanNum === '7726' || cleanNum === '7796';
      const isProtectedKeyCard = isCard2406 || isCard7726;
      const hasOtherSurnameOnProtected =
        isProtectedKeyCard &&
        Boolean(lastName || firstName) &&
        !fullName.toLowerCase().includes('pilia') &&
        !fullName.toLowerCase().includes('giampiero');

      if (hasOtherSurnameOnProtected) {
        // Se nel file Excel un altro socio aveva per errore il numero 2406 o 7726,
        // NON sovrascrive i profili di Giampiero Pilia ma lo importa con un codice distinto
        const safeAltNum = `${cleanNum}-${lastName || idx + 1}`;
        next.push({
          id: `u-imp-${batchTs}-${idx}`,
          member_number: safeAltNum,
          first_name: firstName,
          last_name: lastName,
          full_name: fullName,
          sede,
          role: isAdminRole ? 'admin' : 'member',
          is_super_admin: false,
          is_cd: isCd,
          roles: finalRoles,
          joined_year: new Date().getFullYear(),
        });
        added++;
        return;
      }

      const existingIndex = next.findIndex(
        (p) =>
          p.member_number.toLowerCase() === cleanNum.toLowerCase() ||
          (isCard2406 && isProtectedSuperAdmin(p)) ||
          (isCard7726 && isProtectedAmministrativo7726(p))
      );

      if (existingIndex >= 0) {
        const existing = next[existingIndex];
        // PRESERVAZIONE DEI RUOLI: se il socio ha già dei ruoli (es. Didattica, Viaggi, Amministratore, CD, ecc.)
        // e la nuova riga non specifica un ruolo particolare o specifica solo 'Socio', non resettare mai i ruoli esistenti!
        const existingRoles = Array.isArray(existing.roles) && existing.roles.length > 0
          ? existing.roles
          : ['Socio'];

        let mergedRoles = existingRoles;
        if (rawRole && rawRole.toLowerCase() !== 'socio') {
          // Ha specificato nuovi ruoli espliciti nel file
          mergedRoles = Array.from(new Set([...existingRoles.filter((r) => r !== 'Socio'), ...finalRoles]));
        }

        const mergedIsCd = Boolean(existing.is_cd || isCd || mergedRoles.some((r) => r.toUpperCase() === 'CD'));
        const mergedIsAdmin =
          existing.role === 'admin' ||
          isAdminRole ||
          mergedRoles.some((r) => r.toLowerCase() === 'amministratore');

        if (isCard2406 || isProtectedSuperAdmin(existing)) {
          next[existingIndex] = normalizeSuperAdminProfile({
            ...existing,
            sede: row.sede ? sede : existing.sede,
            email: row.email?.trim() || existing.email,
            phone: row.phone?.trim() || existing.phone,
          });
          updated++;
          return;
        }

        if (isCard7726 || isProtectedAmministrativo7726(existing)) {
          next[existingIndex] = normalizeProfile7726({
            ...existing,
            sede: row.sede ? sede : existing.sede,
            email: row.email?.trim() || existing.email,
            phone: row.phone?.trim() || existing.phone,
          });
          updated++;
          return;
        } else if (isProtectedSegreteriaMember(existing)) {
          next[existingIndex] = {
            ...normalizeProtectedSegreteriaProfile(
              cleanNum === '9998' ? '9998' : '9999',
              existing
            ),
            phone: row.phone?.trim() || existing.phone || '',
            email: row.email?.trim() || existing.email || '',
          };
        } else {
          next[existingIndex] = {
            ...existing,
            member_number: cleanNum,
            first_name: firstName || existing.first_name,
            last_name: lastName || existing.last_name,
            full_name: firstName && lastName ? `${firstName} ${lastName}` : fullName || existing.full_name,
            sede: row.sede ? sede : existing.sede || 'Quartu',
            is_cd: mergedIsCd,
            is_super_admin: existing.is_super_admin || false,
            role: mergedIsAdmin ? 'admin' : existing.role,
            roles: mergedRoles,
            phone: row.phone?.trim() || existing.phone || '',
            email: row.email?.trim() || existing.email || '',
          };
        }
        updated++;
      } else {
        if (isCard2406) {
          next.unshift(
            normalizeSuperAdminProfile({
              sede,
              email: row.email?.trim(),
              phone: row.phone?.trim(),
              roles: Array.from(
                new Set(['Amministratore', ...finalRoles.filter((r) => r !== 'Socio')])
              ),
            })
          );
        } else if (isCard7726) {
          next.push(
            normalizeProfile7726({
              sede,
              email: row.email?.trim(),
              phone: row.phone?.trim(),
            })
          );
        } else if (cleanNum === '9999' || cleanNum === '9998') {
          next.push(normalizeProtectedSegreteriaProfile(cleanNum as '9999' | '9998'));
        } else {
          next.push({
            id: `u-imp-${batchTs}-${idx}`,
            member_number: cleanNum,
            first_name: firstName,
            last_name: lastName,
            full_name: fullName,
            sede,
            role: isAdminRole ? 'admin' : 'member',
            is_super_admin: false,
            is_cd: isCd,
            roles: finalRoles,
            phone: row.phone?.trim() || '',
            email: row.email?.trim() || '',
            joined_year: new Date().getFullYear(),
          });
        }
        added++;
      }
    });

    commitProfilesUpdate(next, Array.from(discoveredRoles), true);
    return { added, updated };
  };

  const updateMember = (id: string, data: Partial<Profile>) => {
    const next = profilesRef.current.map((p) => {
      if (p.id !== id) return p;
      const merged = { ...p, ...data };
      if (isProtectedSuperAdmin(p) || isProtectedSuperAdmin(merged)) {
        return normalizeSuperAdminProfile(merged);
      }
      return {
        ...merged,
        first_name: cleanPersonNameField(merged.first_name),
        last_name: cleanPersonNameField(merged.last_name),
        full_name: cleanPersonNameField(merged.full_name) || merged.full_name,
      };
    });
    commitProfilesUpdate(next);

    if (currentUser?.id === id) {
      setCurrentUser((prev) => {
        if (!prev) return null;
        const merged = { ...prev, ...data };
        return isProtectedSuperAdmin(prev) || isProtectedSuperAdmin(merged)
          ? normalizeSuperAdminProfile(merged)
          : merged;
      });
    }
  };

  const deleteMember = (id: string) => {
    const target = profilesRef.current.find((p) => p.id === id);
    if (!target) return;
    if (isProtectedSuperAdmin(target)) return;
    if (isProtectedAmministrativo7726(target) && !isSuperAdmin) {
      return;
    }
    if (isProtectedAmministrativo7726(target) && isSuperAdmin) {
      saveAdminDeleted7726(true);
    }
    if (isProtectedSegreteriaMember(target) && !isSuperAdmin) {
      return;
    }
    if (isProtectedSegreteriaMember(target) && isSuperAdmin) {
      const num = String(target.member_number || '').trim();
      const currentDeleted = getAdminDeletedSegreteriaNumbers();
      if (num && !currentDeleted.has(num)) {
        saveAdminDeletedSegreteriaNumbers(new Set([...Array.from(currentDeleted), num]));
      }
    }
    const next = profilesRef.current.filter((p) => p.id !== id);
    commitProfilesUpdate(next, undefined, true);
  };

  const deleteMembersBatch = (ids: string[]) => {
    const idSet = new Set(ids);
    const toDeleteSegreteriaNums: string[] = [];
    const next = profilesRef.current.filter((p) => {
      if (isProtectedSuperAdmin(p)) return true;
      if (idSet.has(p.id)) {
        if (isProtectedAmministrativo7726(p)) {
          if (!isSuperAdmin) return true;
          saveAdminDeleted7726(true);
          return false;
        }
        if (isProtectedSegreteriaMember(p)) {
          if (!isSuperAdmin) return true;
          const num = String(p.member_number || '').trim();
          if (num) toDeleteSegreteriaNums.push(num);
          return false;
        }
        return false;
      }
      return true;
    });
    if (toDeleteSegreteriaNums.length > 0) {
      const currentDeleted = getAdminDeletedSegreteriaNumbers();
      saveAdminDeletedSegreteriaNumbers(
        Array.from(new Set([...Array.from(currentDeleted), ...toDeleteSegreteriaNums]))
      );
    }
    commitProfilesUpdate(next, undefined, true);
  };

  const updateMyPassword = (newPin: string | null): { ok: boolean; message?: string } => {
    if (!currentUser) {
      return { ok: false, message: 'Nessun utente attualmente connesso.' };
    }
    const cleanPin = newPin ? newPin.trim() : '';
    if (cleanPin && !/^\d{4}$/.test(cleanPin)) {
      return { ok: false, message: 'La password deve essere composta esattamente da 4 cifre numeriche.' };
    }
    const updatedPassword = cleanPin || undefined;
    updateMember(currentUser.id, { password: updatedPassword });
    return {
      ok: true,
      message: cleanPin
        ? 'Password a 4 cifre salvata con successo! Verrà richiesta al prossimo accesso.'
        : 'Password rimossa. Ora puoi accedere con il solo numero di tessera.',
    };
  };

  const adminSetMemberPassword = (userId: string, newPin: string | null): { ok: boolean; message?: string } => {
    const cleanPin = newPin ? newPin.trim() : '';
    if (cleanPin && !/^\d{4}$/.test(cleanPin)) {
      return { ok: false, message: 'La password deve essere composta esattamente da 4 cifre numeriche.' };
    }
    const target = profilesRef.current.find((p) => p.id === userId);
    if (!target) {
      return { ok: false, message: 'Socio non trovato.' };
    }
    const updatedPassword = cleanPin || undefined;
    updateMember(userId, { password: updatedPassword });
    return {
      ok: true,
      message: cleanPin
        ? `Nuova password impostata per ${target.full_name}: ${cleanPin}`
        : `Password rimossa per ${target.full_name}. Ora accederà con la sola tessera.`,
    };
  };

  const commitLessonsUpdate = (nextLessons: Lesson[], forceTs?: number) => {
    const nowTs = forceTs || Date.now();
    lessonsRef.current = nextLessons;
    lessonsUpdatedAtRef.current = nowTs;
    setLessons(nextLessons);
    setLessonsUpdatedAt(nowTs);
    safeSetLocalStorage(STORAGE_KEYS.LESSONS, JSON.stringify(nextLessons));
    safeSetLocalStorage(STORAGE_KEYS.LESSONS_TS, String(nowTs));

    try {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: 'LESSONS_SYNC',
          lessons: nextLessons,
          lessonsUpdatedAt: nowTs,
        });
      }
    } catch {}

    fetch('/api/lessons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        lessons: nextLessons,
        lessonsUpdatedAt: nowTs,
      }),
    }).catch(() => {});
  };

  const addLesson = (lessonData: Omit<Lesson, 'id'>) => {
    const meta = getSubjectMeta(lessonData.subject);
    const newLesson: Lesson = {
      ...lessonData,
      category: lessonData.category || meta.category,
      id: `les-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    };
    const next = [...lessonsRef.current, newLesson];
    commitLessonsUpdate(next);
  };

  const updateLesson = (id: string, data: Partial<Lesson>) => {
    const next = lessonsRef.current.map((l) => (l.id === id ? { ...l, ...data } : l));
    commitLessonsUpdate(next);
  };

  const deleteLesson = (id: string) => {
    const next = lessonsRef.current.filter((l) => l.id !== id);
    commitLessonsUpdate(next);
  };

  const importLessonsBatch = (
    newLessons: Omit<Lesson, 'id'>[],
    mode: 'replace' | 'append' = 'append'
  ): { count: number } => {
    const prepared: Lesson[] = newLessons.map((l, idx) => ({
      ...l,
      id: `les-imp-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
      category: l.category || getSubjectMeta(l.subject).category,
    }));
    const next = mode === 'replace' ? prepared : [...lessonsRef.current, ...prepared];
    commitLessonsUpdate(next);
    return { count: prepared.length };
  };

  // Gestione Aule Didattiche Dinamiche (Aggiunta, Modifica, Cancellazione)
  const commitClassroomsUpdate = (nextRooms: ClassroomInfo[]) => {
    classroomsRef.current = nextRooms;
    setClassrooms(nextRooms);
    safeSetLocalStorage(STORAGE_KEYS.CLASSROOMS, JSON.stringify(nextRooms));

    try {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: 'CLASSROOMS_SYNC',
          classrooms: nextRooms,
        });
      }
    } catch {}

    pushCloudSnapshot({
      classrooms: nextRooms,
    });
  };

  const addClassroom = (roomData: Omit<ClassroomInfo, 'key'> & { key?: string }): ClassroomInfo => {
    const rawKey = (roomData.key || roomData.name)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/^_+|_+$/g, '') || `aula_${Date.now()}`;
    let uniqueKey = rawKey;
    let counter = 1;
    while (classroomsRef.current.some((c) => c.key === uniqueKey)) {
      uniqueKey = `${rawKey}_${counter++}`;
    }

    const newRoom: ClassroomInfo = {
      key: uniqueKey,
      name: roomData.name.trim(),
      fullName: roomData.fullName?.trim() || `Aula ${roomData.name.trim()}`,
      image: roomData.image || '/assets/aula-verde.png',
      colorType: roomData.colorType || 'blue',
      bgColor: roomData.bgColor || '#1e40af',
      badgeColor: roomData.badgeColor || '#3b82f6',
      sede: roomData.sede || 'Quartu',
      capacity: Number(roomData.capacity) || 35,
      locationNote: roomData.locationNote?.trim() || `${roomData.sede || 'Quartu'}`,
      isCustom: true,
    };

    const next = [...classroomsRef.current, newRoom];
    commitClassroomsUpdate(next);
    return newRoom;
  };

  const updateClassroom = (key: string, data: Partial<ClassroomInfo>) => {
    const next = classroomsRef.current.map((c) => (c.key === key ? { ...c, ...data } : c));
    commitClassroomsUpdate(next);
  };

  const deleteClassroom = (key: string) => {
    const next = classroomsRef.current.filter((c) => c.key !== key);
    commitClassroomsUpdate(next);
  };

  const getClassroomLabel = (key: string): string => {
    const found = classroomsRef.current.find((c) => c.key === key);
    if (found) return found.fullName || found.name;
    return CLASSROOM_LABELS[key as ClassroomKey] || key;
  };

  // Video Notices (Avvisi Video per /monitor)
  const commitVideoNoticesUpdate = (nextVn: VideoNotice[], forceTs?: number) => {
    const nowTs = forceTs || Date.now();
    videoNoticesRef.current = nextVn;
    videoNoticesUpdatedAtRef.current = nowTs;
    setVideoNotices(nextVn);
    setVideoNoticesUpdatedAt(nowTs);
    safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES, JSON.stringify(nextVn));
    safeSetLocalStorage(STORAGE_KEYS.VIDEO_NOTICES_TS, String(nowTs));
    saveVideoNoticesToIndexedDB(nextVn, nowTs);

    try {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: 'VIDEO_NOTICES_SYNC',
          videoNotices: nextVn,
          videoNoticesUpdatedAt: nowTs,
        });
      }
    } catch {}

    fetch('/api/video-notices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoNotices: nextVn,
        videoNoticesUpdatedAt: nowTs,
      }),
    }).catch(() => {});

    pushCloudSnapshot({
      profiles: profilesRef.current,
      availableRoles: availableRolesRef.current,
      profilesUpdatedAt: profilesUpdatedAtRef.current,
      expenseCategories: expenseCategoriesRef.current,
      cashMovements: cashMovementsRef.current,
      cashOpeningBalance: cashOpeningBalanceRef.current,
      cashUpdatedAt: cashUpdatedAtRef.current,
      lessons: lessonsRef.current,
      lessonsUpdatedAt: lessonsUpdatedAtRef.current,
      videoNotices: nextVn,
      videoNoticesUpdatedAt: nowTs,
      libraryBooks: libraryBooksRef.current,
      libraryBooksUpdatedAt: libraryBooksUpdatedAtRef.current,
      attendance,
      subjectNotes,
      visualHeadcounts,
      liveFeed,
      queueState,
      updatedAt: new Date().toISOString(),
    });
  };

  const addVideoNotice = async (noticeData: Omit<VideoNotice, 'id' | 'createdAt'>): Promise<boolean> => {
    const nextOrder = videoNoticesRef.current.length > 0
      ? Math.max(...videoNoticesRef.current.map((n) => n.orderIndex || 0)) + 1
      : 0;
    const newNotice: VideoNotice = {
      ...noticeData,
      id: `vn-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      orderIndex: typeof noticeData.orderIndex === 'number' ? noticeData.orderIndex : nextOrder,
      createdAt: new Date().toISOString(),
    };
    const next = [...videoNoticesRef.current, newNotice];
    commitVideoNoticesUpdate(next);
    return true;
  };

  const updateVideoNotice = (id: string, data: Partial<VideoNotice>) => {
    const next = videoNoticesRef.current.map((n) => (n.id === id ? { ...n, ...data } : n));
    commitVideoNoticesUpdate(next);
  };

  const deleteVideoNotice = (id: string) => {
    const next = videoNoticesRef.current.filter((n) => n.id !== id);
    commitVideoNoticesUpdate(next);
  };

  const reorderVideoNotices = (reordered: VideoNotice[]) => {
    const indexed = reordered.map((item, idx) => ({ ...item, orderIndex: idx }));
    commitVideoNoticesUpdate(indexed);
  };

  // Biblioteca (Catalogo Libri per tutti i soci)
  const commitLibraryBooksUpdate = (nextLb: LibraryBook[], forceTs?: number) => {
    const nowTs = forceTs || Date.now();
    libraryBooksRef.current = nextLb;
    libraryBooksUpdatedAtRef.current = nowTs;
    setLibraryBooks(nextLb);
    setLibraryBooksUpdatedAt(nowTs);
    safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS, JSON.stringify(nextLb));
    safeSetLocalStorage(STORAGE_KEYS.LIBRARY_BOOKS_TS, String(nowTs));
    saveLibraryBooksToIndexedDB(nextLb, nowTs);

    try {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: 'LIBRARY_BOOKS_SYNC',
          libraryBooks: nextLb,
          libraryBooksUpdatedAt: nowTs,
        });
      }
    } catch {}

    fetch('/api/library-books', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        libraryBooks: nextLb,
        libraryBooksUpdatedAt: nowTs,
      }),
    }).catch(() => {});

    pushCloudSnapshot({
      profiles: profilesRef.current,
      availableRoles: availableRolesRef.current,
      profilesUpdatedAt: profilesUpdatedAtRef.current,
      expenseCategories: expenseCategoriesRef.current,
      cashMovements: cashMovementsRef.current,
      cashOpeningBalance: cashOpeningBalanceRef.current,
      cashUpdatedAt: cashUpdatedAtRef.current,
      lessons: lessonsRef.current,
      lessonsUpdatedAt: lessonsUpdatedAtRef.current,
      videoNotices: videoNoticesRef.current,
      videoNoticesUpdatedAt: videoNoticesUpdatedAtRef.current,
      libraryBooks: nextLb,
      libraryBooksUpdatedAt: nowTs,
      attendance,
      subjectNotes,
      visualHeadcounts,
      liveFeed,
      queueState,
      updatedAt: new Date().toISOString(),
    });
  };

  const addLibraryBook = (bookData: Omit<LibraryBook, 'id'>) => {
    const newBook: LibraryBook = {
      ...bookData,
      id: `book-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      createdAt: new Date().toISOString(),
    };
    const next = [newBook, ...libraryBooksRef.current];
    commitLibraryBooksUpdate(next);
  };

  const updateLibraryBook = (id: string, data: Partial<LibraryBook>) => {
    const next = libraryBooksRef.current.map((b) => (b.id === id ? { ...b, ...data } : b));
    commitLibraryBooksUpdate(next);
  };

  const deleteLibraryBook = (id: string) => {
    const next = libraryBooksRef.current.filter((b) => b.id !== id);
    commitLibraryBooksUpdate(next);
  };

  const importLibraryBooksBatch = (
    newBooks: Omit<LibraryBook, 'id'>[],
    mode: 'replace' | 'append' = 'append'
  ): { count: number } => {
    const prepared: LibraryBook[] = newBooks.map((b, idx) => ({
      ...b,
      id: `book-imp-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
      createdAt: new Date().toISOString(),
    }));
    const next = mode === 'replace' ? prepared : [...prepared, ...libraryBooksRef.current];
    commitLibraryBooksUpdate(next);
    return { count: prepared.length };
  };

  const saveSubjectNote = (note: SubjectDidacticNote) => {
    setSubjectNotes((prev) => {
      const exists = prev.some((n) => n.subject === note.subject);
      if (exists) {
        return prev.map((n) => (n.subject === note.subject ? note : n));
      }
      return [...prev, note];
    });
  };

  const resetDemoData = () => {
    setAttendance(generateInitialAttendance());
    setSubjectNotes(INITIAL_SUBJECT_NOTES);
    setVisualHeadcounts(DEFAULT_HEADCOUNTS);
    setLiveFeed([]);
  };

  // Gestione Autorizzazioni Ruoli (Dashboard Amministratore)
  const commitRolePermissionsUpdate = (nextPerms: RolePermissionsMap, forceTs?: number) => {
    const nowTs = forceTs || Date.now();
    rolePermissionsRef.current = nextPerms;
    rolePermissionsUpdatedAtRef.current = nowTs;
    setRolePermissions(nextPerms);
    setRolePermissionsUpdatedAt(nowTs);
    safeSetLocalStorage(STORAGE_KEYS.ROLE_PERMISSIONS, JSON.stringify(nextPerms));
    safeSetLocalStorage(STORAGE_KEYS.ROLE_PERMISSIONS_TS, String(nowTs));
    saveRolePermissionsToIndexedDB(nextPerms, nowTs);

    try {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: 'PERMISSIONS_SYNC',
          rolePermissions: nextPerms,
          rolePermissionsUpdatedAt: nowTs,
        });
      }
    } catch {}

    fetch('/api/permissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rolePermissions: nextPerms,
        rolePermissionsUpdatedAt: nowTs,
      }),
    }).catch(() => {});

    pushCloudSnapshot({
      profiles: profilesRef.current,
      availableRoles: availableRolesRef.current,
      profilesUpdatedAt: profilesUpdatedAtRef.current,
      expenseCategories: expenseCategoriesRef.current,
      cashMovements: cashMovementsRef.current,
      cashOpeningBalance: cashOpeningBalanceRef.current,
      cashUpdatedAt: cashUpdatedAtRef.current,
      lessons: lessonsRef.current,
      lessonsUpdatedAt: lessonsUpdatedAtRef.current,
      videoNotices: videoNoticesRef.current,
      videoNoticesUpdatedAt: videoNoticesUpdatedAtRef.current,
      libraryBooks: libraryBooksRef.current,
      libraryBooksUpdatedAt: libraryBooksUpdatedAtRef.current,
      rolePermissions: nextPerms,
      rolePermissionsUpdatedAt: nowTs,
      attendance,
      subjectNotes,
      visualHeadcounts,
      liveFeed,
      queueState,
      updatedAt: new Date().toISOString(),
    });
  };

  const updateRolePermission = (sectionKey: string, roleName: string, level: PermissionLevel) => {
    const current = rolePermissionsRef.current || DEFAULT_ROLE_PERMISSIONS;
    const sectionObj = { ...(current[sectionKey] || DEFAULT_ROLE_PERMISSIONS[sectionKey] || {}) };
    sectionObj[roleName] = level;
    const nextMap: RolePermissionsMap = {
      ...current,
      [sectionKey]: sectionObj,
    };
    commitRolePermissionsUpdate(nextMap);
  };

  const resetRolePermissions = () => {
    commitRolePermissionsUpdate(DEFAULT_ROLE_PERMISSIONS);
  };

  const getUserSectionPermission = (sectionKey: string): PermissionLevel => {
    return computeUserSectionPermission(sectionKey, currentUser, rolePermissions);
  };

  const commitLezioniCampo = (
    nextExcursions: Excursion[],
    nextPayments: ExcursionPayment[],
    nextAdjustments: ExcursionAdjustment[]
  ) => {
    const nowTs = Date.now();
    excursionsRef.current = nextExcursions;
    excursionPaymentsRef.current = nextPayments;
    excursionAdjustmentsRef.current = nextAdjustments;
    excursionsUpdatedAtRef.current = nowTs;

    setExcursions(nextExcursions);
    setExcursionPayments(nextPayments);
    setExcursionAdjustments(nextAdjustments);
    setExcursionsUpdatedAt(nowTs);

    safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS, JSON.stringify(nextExcursions));
    safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS_PAYMENTS, JSON.stringify(nextPayments));
    safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS_ADJUSTMENTS, JSON.stringify(nextAdjustments));
    safeSetLocalStorage(STORAGE_KEYS.EXCURSIONS_TS, String(nowTs));

    saveLezioniCampoToIndexedDB({
      excursions: nextExcursions,
      payments: nextPayments,
      adjustments: nextAdjustments,
      updatedAt: nowTs,
    });

    pushCloudSnapshot({
      profiles: profilesRef.current,
      availableRoles: availableRolesRef.current,
      profilesUpdatedAt: profilesUpdatedAtRef.current,
      expenseCategories: expenseCategoriesRef.current,
      cashMovements: cashMovementsRef.current,
      cashOpeningBalance: cashOpeningBalanceRef.current,
      cashUpdatedAt: cashUpdatedAtRef.current,
      lessons: lessonsRef.current,
      lessonsUpdatedAt: lessonsUpdatedAtRef.current,
      videoNotices: videoNoticesRef.current,
      videoNoticesUpdatedAt: videoNoticesUpdatedAtRef.current,
      libraryBooks: libraryBooksRef.current,
      libraryBooksUpdatedAt: libraryBooksUpdatedAtRef.current,
      rolePermissions: rolePermissionsRef.current,
      rolePermissionsUpdatedAt: rolePermissionsUpdatedAtRef.current,
      excursions: nextExcursions,
      excursionPayments: nextPayments,
      excursionAdjustments: nextAdjustments,
      excursionsUpdatedAt: nowTs,
      attendance,
      subjectNotes,
      visualHeadcounts,
      liveFeed,
      queueState,
      updatedAt: new Date().toISOString(),
    }, 'LEZIONI_CAMPO_UPDATE');
  };

  const saveExcursion = async (
    excursionData: Partial<Excursion>,
    paymentsData: ExcursionPayment[]
  ): Promise<void> => {
    const isNew = !excursionData.id;
    const excursionId = excursionData.id || `exc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const fullExcursion: Excursion = {
      id: excursionId,
      name: excursionData.name || 'Nuova Escursione',
      excursion_type: excursionData.excursion_type || 'lezione_sul_campo',
      excursion_date: excursionData.excursion_date || new Date().toISOString().split('T')[0],
      description: excursionData.description || null,
      quota: excursionData.quota || 0,
      num_participants: excursionData.num_participants || 0,
      quota_mezzi_propri: excursionData.quota_mezzi_propri || 0,
      num_participants_mezzi_propri: excursionData.num_participants_mezzi_propri || 0,
      docente: excursionData.docente || null,
      num_accompagnatori: excursionData.num_accompagnatori || 0,
      accompagnatore_1: excursionData.accompagnatore_1 || null,
      accompagnatore_2: excursionData.accompagnatore_2 || null,
      nome_hotel: excursionData.nome_hotel || null,
      nome_ristorante: excursionData.nome_ristorante || null,
      created_by: excursionData.created_by || currentUser?.id,
      created_at: excursionData.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    let nextExcursions: Excursion[];
    if (isNew) {
      nextExcursions = [fullExcursion, ...excursionsRef.current];
    } else {
      nextExcursions = excursionsRef.current.map((e) => (e.id === excursionId ? fullExcursion : e));
    }

    const filteredPayments = excursionPaymentsRef.current.filter((p) => p.excursion_id !== excursionId);
    const updatedPayments = paymentsData.map((p) => ({
      ...p,
      id: p.id || `pay-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      excursion_id: excursionId,
    }));
    const nextPayments = [...filteredPayments, ...updatedPayments];

    commitLezioniCampo(nextExcursions, nextPayments, excursionAdjustmentsRef.current);
  };

  const deleteExcursion = async (id: string): Promise<void> => {
    const nextExcursions = excursionsRef.current.filter((e) => e.id !== id);
    const nextPayments = excursionPaymentsRef.current.filter((p) => p.excursion_id !== id);
    commitLezioniCampo(nextExcursions, nextPayments, excursionAdjustmentsRef.current);
  };

  const saveAdjustments = async (adjustmentsData: ExcursionAdjustment[]): Promise<void> => {
    commitLezioniCampo(excursionsRef.current, excursionPaymentsRef.current, adjustmentsData);
  };

  // --------------------------------------------------------------------------
  // Bollette & Consumi Elettrici
  // --------------------------------------------------------------------------
  const commitElectricBills = (nextBills: ElectricBill[]) => {
    const nowTs = Date.now();
    electricBillsRef.current = nextBills;
    electricBillsUpdatedAtRef.current = nowTs;
    setElectricBills(nextBills);
    setElectricBillsUpdatedAt(nowTs);
    safeSetLocalStorage(STORAGE_KEYS.ELECTRIC_BILLS, JSON.stringify(nextBills));
    safeSetLocalStorage(STORAGE_KEYS.ELECTRIC_BILLS_TS, String(nowTs));

    saveBolletteToIndexedDB({
      electricBills: nextBills,
      updatedAt: nowTs,
    });

    pushCloudSnapshot({
      profiles: profilesRef.current,
      availableRoles: availableRolesRef.current,
      profilesUpdatedAt: profilesUpdatedAtRef.current,
      expenseCategories: expenseCategoriesRef.current,
      cashMovements: cashMovementsRef.current,
      cashOpeningBalance: cashOpeningBalanceRef.current,
      cashUpdatedAt: cashUpdatedAtRef.current,
      lessons: lessonsRef.current,
      lessonsUpdatedAt: lessonsUpdatedAtRef.current,
      videoNotices: videoNoticesRef.current,
      videoNoticesUpdatedAt: videoNoticesUpdatedAtRef.current,
      libraryBooks: libraryBooksRef.current,
      libraryBooksUpdatedAt: libraryBooksUpdatedAtRef.current,
      rolePermissions: rolePermissionsRef.current,
      rolePermissionsUpdatedAt: rolePermissionsUpdatedAtRef.current,
      excursions: excursionsRef.current,
      excursionPayments: excursionPaymentsRef.current,
      excursionAdjustments: excursionAdjustmentsRef.current,
      excursionsUpdatedAt: excursionsUpdatedAtRef.current,
      electricBills: nextBills,
      electricBillsUpdatedAt: nowTs,
      bilanci: bilanciRef.current,
      bilancioConti: bilancioContiRef.current,
      bilancioPreventivo: bilancioPreventivoRef.current,
      liquiditaSettings: liquiditaSettingsRef.current,
      liquiditaRighe: liquiditaRigheRef.current,
      bilancioUpdatedAt: bilancioUpdatedAtRef.current,
      attendance,
      subjectNotes,
      visualHeadcounts,
      liveFeed,
      queueState,
      updatedAt: new Date().toISOString(),
    }, 'ELECTRIC_BILLS_UPDATE');
  };

  const saveElectricBill = async (billData: Partial<ElectricBill>): Promise<void> => {
    const isNew = !billData.id;
    const billId = billData.id || `bill-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const fullBill: ElectricBill = {
      id: billId,
      periodo_dal: billData.periodo_dal || new Date().toISOString().split('T')[0],
      periodo_al: billData.periodo_al || new Date().toISOString().split('T')[0],
      scadenza: billData.scadenza || null,
      tipo_documento: billData.tipo_documento || 'Fattura per fornitura energia elettrica',
      totale_fattura: Number(billData.totale_fattura) || 0,
      kwh_totali: Number(billData.kwh_totali) || 0,
      kwh_qu3: Number(billData.kwh_qu3) || 0,
      kwh_alveas: Number(billData.kwh_alveas) || 0,
      quota_fissa_commercializzazione: Number(billData.quota_fissa_commercializzazione) || 0,
      quota_energia_f0: Number(billData.quota_energia_f0) || 0,
      maggior_prezzo_energia: Number(billData.maggior_prezzo_energia) || 0,
      perdite_rete: Number(billData.perdite_rete) || 0,
      corrispettivo_servizio_vendita: Number(billData.corrispettivo_servizio_vendita) || 0,
      oneri_dispacciamento: Number(billData.oneri_dispacciamento) || 0,
      capacita_picco: Number(billData.capacita_picco) || 0,
      corrispettivo_capacita: Number(billData.corrispettivo_capacita) || 0,
      quota_fissa_rete: Number(billData.quota_fissa_rete) || 0,
      quota_potenza_rete: Number(billData.quota_potenza_rete) || 0,
      quota_energia_rete: Number(billData.quota_energia_rete) || 0,
      reattiva_f3_capacitiva: Number(billData.reattiva_f3_capacitiva) || 0,
      asos_quota_fissa: Number(billData.asos_quota_fissa) || 0,
      asos_quota_potenza: Number(billData.asos_quota_potenza) || 0,
      asos_quota_energia: Number(billData.asos_quota_energia) || 0,
      arim_quota_fissa: Number(billData.arim_quota_fissa) || 0,
      arim_quota_potenza: Number(billData.arim_quota_potenza) || 0,
      arim_quota_energia: Number(billData.arim_quota_energia) || 0,
      accise_imposta_erariale: Number(billData.accise_imposta_erariale) || 0,
      iva_totale: Number(billData.iva_totale) || 0,
      created_by: billData.created_by || currentUser?.id,
      created_at: billData.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    let nextBills: ElectricBill[];
    if (isNew) {
      nextBills = [fullBill, ...electricBillsRef.current];
    } else {
      nextBills = electricBillsRef.current.map((b) => (b.id === billId ? fullBill : b));
    }
    commitElectricBills(nextBills);
  };

  const deleteElectricBill = async (id: string): Promise<void> => {
    const nextBills = electricBillsRef.current.filter((b) => b.id !== id);
    commitElectricBills(nextBills);
  };

  // --------------------------------------------------------------------------
  // Bilancio ETS & Rendiconto Gestionale
  // --------------------------------------------------------------------------
  const commitBilancioState = (
    nextBilanci: BilancioEsercizio[],
    nextConti: BilancioConto[],
    nextPreventivo: BilancioPreventivoRow[],
    nextSettings: LiquiditaSetting[],
    nextRighe: LiquiditaRiga[]
  ) => {
    const nowTs = Date.now();
    bilanciRef.current = nextBilanci;
    bilancioContiRef.current = nextConti;
    bilancioPreventivoRef.current = nextPreventivo;
    liquiditaSettingsRef.current = nextSettings;
    liquiditaRigheRef.current = nextRighe;
    bilancioUpdatedAtRef.current = nowTs;

    setBilanci(nextBilanci);
    setBilancioConti(nextConti);
    setBilancioPreventivo(nextPreventivo);
    setLiquiditaSettings(nextSettings);
    setLiquiditaRighe(nextRighe);
    setBilancioUpdatedAt(nowTs);

    safeSetLocalStorage(STORAGE_KEYS.BILANCI, JSON.stringify(nextBilanci));
    safeSetLocalStorage(STORAGE_KEYS.BILANCIO_CONTI, JSON.stringify(nextConti));
    safeSetLocalStorage(STORAGE_KEYS.BILANCIO_PREVENTIVO, JSON.stringify(nextPreventivo));
    safeSetLocalStorage(STORAGE_KEYS.LIQUIDITA_SETTINGS, JSON.stringify(nextSettings));
    safeSetLocalStorage(STORAGE_KEYS.LIQUIDITA_RIGHE, JSON.stringify(nextRighe));
    safeSetLocalStorage(STORAGE_KEYS.BILANCIO_TS, String(nowTs));

    saveBilancioToIndexedDB({
      bilanci: nextBilanci,
      bilancioConti: nextConti,
      bilancioPreventivo: nextPreventivo,
      liquiditaSettings: nextSettings,
      liquiditaRighe: nextRighe,
      updatedAt: nowTs,
    });

    pushCloudSnapshot({
      profiles: profilesRef.current,
      availableRoles: availableRolesRef.current,
      profilesUpdatedAt: profilesUpdatedAtRef.current,
      expenseCategories: expenseCategoriesRef.current,
      cashMovements: cashMovementsRef.current,
      cashOpeningBalance: cashOpeningBalanceRef.current,
      cashUpdatedAt: cashUpdatedAtRef.current,
      lessons: lessonsRef.current,
      lessonsUpdatedAt: lessonsUpdatedAtRef.current,
      videoNotices: videoNoticesRef.current,
      videoNoticesUpdatedAt: videoNoticesUpdatedAtRef.current,
      libraryBooks: libraryBooksRef.current,
      libraryBooksUpdatedAt: libraryBooksUpdatedAtRef.current,
      rolePermissions: rolePermissionsRef.current,
      rolePermissionsUpdatedAt: rolePermissionsUpdatedAtRef.current,
      excursions: excursionsRef.current,
      excursionPayments: excursionPaymentsRef.current,
      excursionAdjustments: excursionAdjustmentsRef.current,
      excursionsUpdatedAt: excursionsUpdatedAtRef.current,
      electricBills: electricBillsRef.current,
      electricBillsUpdatedAt: electricBillsUpdatedAtRef.current,
      bilanci: nextBilanci,
      bilancioConti: nextConti,
      bilancioPreventivo: nextPreventivo,
      liquiditaSettings: nextSettings,
      liquiditaRighe: nextRighe,
      bilancioUpdatedAt: nowTs,
      attendance,
      subjectNotes,
      visualHeadcounts,
      liveFeed,
      queueState,
      updatedAt: new Date().toISOString(),
    }, 'BILANCIO_UPDATE');
  };

  const saveBilancioConto = async (contoData: Partial<BilancioConto>): Promise<void> => {
    if (!contoData.id) return;
    const nextConti = bilancioContiRef.current.map((c) =>
      c.id === contoData.id ? { ...c, ...contoData, updated_at: new Date().toISOString() } : c
    );
    commitBilancioState(
      bilanciRef.current,
      nextConti,
      bilancioPreventivoRef.current,
      liquiditaSettingsRef.current,
      liquiditaRigheRef.current
    );
  };

  const saveBilancioContiBatch = async (updatedConti: BilancioConto[]): Promise<void> => {
    const map = new Map(updatedConti.map((c) => [c.id, c]));
    const nextConti = bilancioContiRef.current.map((c) => map.get(c.id) || c);
    commitBilancioState(
      bilanciRef.current,
      nextConti,
      bilancioPreventivoRef.current,
      liquiditaSettingsRef.current,
      liquiditaRigheRef.current
    );
  };

  const createBilancioEsercizio = async (esData: Partial<BilancioEsercizio>): Promise<void> => {
    const id = esData.id || `bil-${Date.now()}`;
    const newEs: BilancioEsercizio = {
      id,
      esercizio: esData.esercizio || '2027/2028',
      anno_inizio: esData.anno_inizio || 2027,
      anno_fine: esData.anno_fine || 2028,
      created_by: currentUser?.id,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      utile_ap: 0,
    };
    const nextBilanci = [...bilanciRef.current, newEs];
    commitBilancioState(
      nextBilanci,
      bilancioContiRef.current,
      bilancioPreventivoRef.current,
      liquiditaSettingsRef.current,
      liquiditaRigheRef.current
    );
  };

  const saveLiquiditaSetting = async (settingData: Partial<LiquiditaSetting>): Promise<void> => {
    const anno = settingData.anno || 2026;
    const existingIndex = liquiditaSettingsRef.current.findIndex((s) => s.anno === anno);
    let nextSettings: LiquiditaSetting[];
    if (existingIndex >= 0) {
      nextSettings = liquiditaSettingsRef.current.map((s, idx) =>
        idx === existingIndex ? { ...s, ...settingData, updated_at: new Date().toISOString() } : s
      );
    } else {
      const newSetting: LiquiditaSetting = {
        id: settingData.id || `lset-${Date.now()}`,
        anno,
        saldo_iniziale_data: settingData.saldo_iniziale_data || '2026-07-01',
        saldo_iniziale: Number(settingData.saldo_iniziale) || 0,
        totale_lavori: Number(settingData.totale_lavori) || 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      nextSettings = [...liquiditaSettingsRef.current, newSetting];
    }
    commitBilancioState(
      bilanciRef.current,
      bilancioContiRef.current,
      bilancioPreventivoRef.current,
      nextSettings,
      liquiditaRigheRef.current
    );
  };

  const saveLiquiditaRiga = async (rigaData: Partial<LiquiditaRiga>): Promise<void> => {
    const isNew = !rigaData.id || rigaData.id.startsWith('new_');
    const rigaId = isNew ? `lriga-${Date.now()}-${Math.random().toString(36).substring(2, 7)}` : rigaData.id!;
    const fullRiga: LiquiditaRiga = {
      id: rigaId,
      anno: rigaData.anno || 2026,
      periodo_fine: rigaData.periodo_fine || new Date().toISOString().split('T')[0],
      rsa: Number(rigaData.rsa) || 0,
      iscrizioni: Number(rigaData.iscrizioni) || 0,
      via_pizzetti: Number(rigaData.via_pizzetti) || 0,
      lsc: Number(rigaData.lsc) || 0,
      eventi: Number(rigaData.eventi) || 0,
      stipendi: Number(rigaData.stipendi) || 0,
      docenze: Number(rigaData.docenze) || 0,
      ordinarie: Number(rigaData.ordinarie) || 0,
      created_at: rigaData.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    let nextRighe: LiquiditaRiga[];
    if (isNew) {
      nextRighe = [...liquiditaRigheRef.current, fullRiga];
    } else {
      nextRighe = liquiditaRigheRef.current.map((r) => (r.id === rigaId ? fullRiga : r));
    }
    commitBilancioState(
      bilanciRef.current,
      bilancioContiRef.current,
      bilancioPreventivoRef.current,
      liquiditaSettingsRef.current,
      nextRighe
    );
  };

  const deleteLiquiditaRiga = async (id: string): Promise<void> => {
    const nextRighe = liquiditaRigheRef.current.filter((r) => r.id !== id);
    commitBilancioState(
      bilanciRef.current,
      bilancioContiRef.current,
      bilancioPreventivoRef.current,
      liquiditaSettingsRef.current,
      nextRighe
    );
  };

  const saveBilancioPreventivoRow = async (rowData: Partial<BilancioPreventivoRow>): Promise<void> => {
    if (!rowData.id) return;
    const nextPrev = bilancioPreventivoRef.current.map((r) =>
      r.id === rowData.id ? { ...r, ...rowData, updated_at: new Date().toISOString() } : r
    );
    commitBilancioState(
      bilanciRef.current,
      bilancioContiRef.current,
      nextPrev,
      liquiditaSettingsRef.current,
      liquiditaRigheRef.current
    );
  };

  const commitEventiUpdate = (
    nextEventi: Evento[],
    nextTipi: TipoAttivitaEvento[],
    nextPrenotazioni: PrenotazioneEvento[]
  ) => {
    const ts = Date.now();
    setEventi(nextEventi);
    eventiRef.current = nextEventi;
    setEventiTipologie(nextTipi);
    eventiTipologieRef.current = nextTipi;
    setEventiPrenotazioni(nextPrenotazioni);
    eventiPrenotazioniRef.current = nextPrenotazioni;
    setEventiUpdatedAt(ts);
    eventiUpdatedAtRef.current = ts;

    try {
      localStorage.setItem(STORAGE_KEYS.EVENTI, JSON.stringify(nextEventi));
      localStorage.setItem(STORAGE_KEYS.EVENTI_TIPI, JSON.stringify(nextTipi));
      localStorage.setItem(STORAGE_KEYS.EVENTI_PRENOTAZIONI, JSON.stringify(nextPrenotazioni));
      localStorage.setItem(STORAGE_KEYS.EVENTI_TS, String(ts));
    } catch (e) {
      console.warn('[AppContext] Impossibile salvare eventi in localStorage', e);
    }
    saveEventiToIndexedDB(nextEventi, nextTipi, nextPrenotazioni, ts);
    pushCloudSnapshot({
      eventi: nextEventi,
      eventiTipologie: nextTipi,
      eventiPrenotazioni: nextPrenotazioni,
      eventiUpdatedAt: ts,
    });
  };

  const saveEvento = async (eventoData: Partial<Evento>): Promise<void> => {
    const existing = eventiRef.current.find((e) => e.id === eventoData.id);
    let nextList: Evento[];
    const nowIso = new Date().toISOString();
    if (existing) {
      nextList = eventiRef.current.map((e) =>
        e.id === eventoData.id ? { ...e, ...eventoData, updated_at: nowIso } : e
      );
    } else {
      const newEv: Evento = {
        id: eventoData.id || `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        titolo: eventoData.titolo || 'Nuovo Evento',
        descrizione: eventoData.descrizione || '',
        luogo: eventoData.luogo || 'Sede Sociale',
        data_ora_evento: eventoData.data_ora_evento || nowIso,
        data_ora_fine: eventoData.data_ora_fine,
        tipo_attivita_id: eventoData.tipo_attivita_id || (eventiTipologieRef.current[0]?.id || 'cinema'),
        costo_biglietto: Number(eventoData.costo_biglietto ?? 0),
        richiede_pagamento_sede: Boolean(eventoData.richiede_pagamento_sede),
        totale_posti: Number(eventoData.totale_posti || 50),
        posti_prenotabili_online: Number(eventoData.posti_prenotabili_online || 50),
        max_posti_per_socio: (Number(eventoData.max_posti_per_socio) === 2 ? 2 : 1),
        limite_lista_attesa: Number(eventoData.limite_lista_attesa || 0),
        apertura_prenotazioni: eventoData.apertura_prenotazioni || nowIso,
        chiusura_prenotazioni: eventoData.chiusura_prenotazioni || nowIso,
        note: eventoData.note,
        immagine_url: eventoData.immagine_url,
        anno_accademico: eventoData.anno_accademico || '2026/2027',
        is_annullato: false,
        created_at: nowIso,
        updated_at: nowIso,
      };
      nextList = [newEv, ...eventiRef.current];
    }
    commitEventiUpdate(nextList, eventiTipologieRef.current, eventiPrenotazioniRef.current);
  };

  const deleteEvento = async (id: string): Promise<void> => {
    const nextList = eventiRef.current.filter((e) => e.id !== id);
    const nextPrenotazioni = eventiPrenotazioniRef.current.filter((p) => p.evento_id !== id);
    commitEventiUpdate(nextList, eventiTipologieRef.current, nextPrenotazioni);
  };

  const saveTipoAttivita = async (tipoData: Partial<TipoAttivitaEvento>): Promise<void> => {
    const existing = eventiTipologieRef.current.find((t) => t.id === tipoData.id);
    let nextList: TipoAttivitaEvento[];
    if (existing) {
      nextList = eventiTipologieRef.current.map((t) =>
        t.id === tipoData.id ? { ...t, ...tipoData } : t
      );
    } else {
      const newTipo: TipoAttivitaEvento = {
        id: tipoData.id || `tipo-${Date.now()}`,
        nome: tipoData.nome || 'Nuova Tipologia',
        descrizione: tipoData.descrizione || '',
        colore: tipoData.colore || '#3b82f6',
        icona: tipoData.icona || 'Ticket',
        is_default: false,
      };
      nextList = [...eventiTipologieRef.current, newTipo];
    }
    commitEventiUpdate(eventiRef.current, nextList, eventiPrenotazioniRef.current);
  };

  const deleteTipoAttivita = async (id: string): Promise<void> => {
    const nextList = eventiTipologieRef.current.filter((t) => t.id !== id);
    commitEventiUpdate(eventiRef.current, nextList, eventiPrenotazioniRef.current);
  };

  const prenotaEvento = async (prenotazioneInput: {
    evento_id: string;
    socio_id: string;
    socio_tessera: string;
    socio_nominativo: string;
    socio_email?: string;
    socio_telefono?: string;
    num_posti: 1 | 2;
    ospite_tessera?: string;
    ospite_nominativo?: string;
    note_staff?: string;
  }): Promise<{ ok: boolean; stato: 'confermata' | 'lista_attesa'; posizioneAttesa?: number; message?: string }> => {
    const evento = eventiRef.current.find((e) => e.id === prenotazioneInput.evento_id);
    if (!evento) {
      return { ok: false, stato: 'confermata', message: 'Evento non trovato.' };
    }

    const { stato } = calcolaStatoLiveEvento(evento);
    if (stato === 'non_aperto') {
      return { ok: false, stato: 'confermata', message: 'Le prenotazioni per questo evento non sono ancora aperte.' };
    }
    if (stato === 'chiuso' || stato === 'annullato') {
      return { ok: false, stato: 'confermata', message: "Le prenotazioni per questo evento sono chiuse o l'evento è stato annullato." };
    }

    const alreadyBooked = eventiPrenotazioniRef.current.some(
      (p) => p.evento_id === evento.id && p.socio_tessera === prenotazioneInput.socio_tessera && p.stato !== 'annullata'
    );
    if (alreadyBooked) {
      return { ok: false, stato: 'confermata', message: 'Hai già effettuato una prenotazione per questo evento.' };
    }

    const postiResidui = calcolaPostiResiduiOnline(evento, eventiPrenotazioniRef.current);
    const inAttesaAttuali = calcolaPostiInAttesa(evento.id, eventiPrenotazioniRef.current);
    const limiteAttesa = evento.limite_lista_attesa || 0;

    let statoPrenotazione: 'confermata' | 'lista_attesa' = 'confermata';
    let posizioneAttesa: number | undefined = undefined;

    if (postiResidui >= prenotazioneInput.num_posti) {
      statoPrenotazione = 'confermata';
    } else if (inAttesaAttuali + prenotazioneInput.num_posti <= limiteAttesa) {
      statoPrenotazione = 'lista_attesa';
      posizioneAttesa = inAttesaAttuali + 1;
    } else {
      return {
        ok: false,
        stato: 'confermata',
        message: "Posti esauriti e lista d'attesa al completo per questo evento.",
      };
    }

    const nowIso = new Date().toISOString();
    const costoUnitario = evento.costo_biglietto || 0;
    const quotaTotale = costoUnitario * prenotazioneInput.num_posti;
    let statoPagamento: 'gratuito' | 'da_pagare_in_sede' | 'pagato' = 'gratuito';
    if (quotaTotale > 0) {
      statoPagamento = 'da_pagare_in_sede';
    }

    const bookingCode = `Q3-${evento.id.slice(-4).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newPrenotazione: PrenotazioneEvento = {
      id: `pren-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      evento_id: evento.id,
      socio_id: prenotazioneInput.socio_id,
      socio_tessera: prenotazioneInput.socio_tessera,
      socio_nominativo: prenotazioneInput.socio_nominativo,
      socio_email: prenotazioneInput.socio_email,
      socio_telefono: prenotazioneInput.socio_telefono,
      num_posti: prenotazioneInput.num_posti,
      ospite_tessera: prenotazioneInput.ospite_tessera,
      ospite_nominativo: prenotazioneInput.ospite_nominativo,
      stato: statoPrenotazione,
      posizione_attesa: posizioneAttesa,
      stato_pagamento: statoPagamento,
      quota_totale: quotaTotale,
      booking_code: bookingCode,
      note_staff: prenotazioneInput.note_staff,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const nextPrenotazioni = [newPrenotazione, ...eventiPrenotazioniRef.current];
    commitEventiUpdate(eventiRef.current, eventiTipologieRef.current, nextPrenotazioni);

    if (prenotazioneInput.socio_email && prenotazioneInput.socio_email.trim()) {
      const emailTrimmed = prenotazioneInput.socio_email.trim();
      const existingProfile = profilesRef.current.find(
        (p) => p.member_number === prenotazioneInput.socio_tessera || p.id === prenotazioneInput.socio_id
      );
      if (existingProfile && existingProfile.email !== emailTrimmed) {
        updateMember(existingProfile.id, { email: emailTrimmed });
      }
    }

    if (prenotazioneInput.socio_email) {
      try {
        fetch('/api/send-booking-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prenotazione: newPrenotazione,
            evento,
          }),
        }).catch((err) => console.warn('[AppContext] send-booking-email call failed:', err));
      } catch (err) {
        console.warn('[AppContext] send-booking-email fetch exception:', err);
      }
    }

    return {
      ok: true,
      stato: statoPrenotazione,
      posizioneAttesa,
    };
  };

  const annullaPrenotazione = async (prenotazioneId: string): Promise<void> => {
    const target = eventiPrenotazioniRef.current.find((p) => p.id === prenotazioneId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const nextList = eventiPrenotazioniRef.current.map((p) =>
      p.id === prenotazioneId ? { ...p, stato: 'annullata' as const, updated_at: nowIso } : p
    );
    commitEventiUpdate(eventiRef.current, eventiTipologieRef.current, nextList);
  };

  const modificaPrenotazione = async (
    prenotazioneId: string,
    updates: {
      num_posti: 1 | 2;
      ospite_tessera?: string;
      ospite_nominativo?: string;
      socio_email?: string;
      socio_telefono?: string;
      note_staff?: string;
    }
  ): Promise<{ ok: boolean; message?: string }> => {
    const target = eventiPrenotazioniRef.current.find((p) => p.id === prenotazioneId);
    if (!target) return { ok: false, message: 'Prenotazione non trovata.' };

    const evento = eventiRef.current.find((e) => e.id === target.evento_id);
    if (!evento) return { ok: false, message: 'Evento non trovato.' };

    if (target.stato === 'confermata' && target.num_posti === 1 && updates.num_posti === 2) {
      const postiResidui = calcolaPostiResiduiOnline(evento, eventiPrenotazioniRef.current);
      if (postiResidui < 1) {
        return { ok: false, message: 'Non ci sono posti liberi per aggiungere un secondo partecipante.' };
      }
    }

    const nowIso = new Date().toISOString();
    const costoUnitario = evento.costo_biglietto || 0;
    const nuovaQuotaTotale = costoUnitario * updates.num_posti;

    const nextList = eventiPrenotazioniRef.current.map((p) => {
      if (p.id !== prenotazioneId) return p;
      return {
        ...p,
        num_posti: updates.num_posti,
        ospite_tessera: updates.num_posti === 2 ? updates.ospite_tessera : undefined,
        ospite_nominativo: updates.num_posti === 2 ? updates.ospite_nominativo : undefined,
        socio_email: updates.socio_email !== undefined ? updates.socio_email : p.socio_email,
        socio_telefono: updates.socio_telefono !== undefined ? updates.socio_telefono : p.socio_telefono,
        note_staff: updates.note_staff !== undefined ? updates.note_staff : p.note_staff,
        quota_totale: nuovaQuotaTotale,
        updated_at: nowIso,
      };
    });

    commitEventiUpdate(eventiRef.current, eventiTipologieRef.current, nextList);
    return { ok: true };
  };

  const aggiornaStatoPagamentoPrenotazione = async (
    prenotazioneId: string,
    statoPagamento: 'gratuito' | 'da_pagare_in_sede' | 'pagato'
  ): Promise<void> => {
    const nowIso = new Date().toISOString();
    const nextList = eventiPrenotazioniRef.current.map((p) =>
      p.id === prenotazioneId ? { ...p, stato_pagamento: statoPagamento, updated_at: nowIso } : p
    );
    commitEventiUpdate(eventiRef.current, eventiTipologieRef.current, nextList);
  };

  const promuoviDaListaAttesa = async (prenotazioneId: string): Promise<void> => {
    const target = eventiPrenotazioniRef.current.find((p) => p.id === prenotazioneId);
    if (!target) return;
    const nowIso = new Date().toISOString();
    const nextList = eventiPrenotazioniRef.current.map((p) =>
      p.id === prenotazioneId
        ? { ...p, stato: 'confermata' as const, posizione_attesa: undefined, updated_at: nowIso }
        : p
    );
    commitEventiUpdate(eventiRef.current, eventiTipologieRef.current, nextList);
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        isSuperAdmin,
        isCDMember,
        isDidatticaMember,
        isSegreteriaMember,
        isAmministrativoMember,
        activeSection,
        setActiveSection,
        profiles,
        availableRoles,
        addCustomRole,
        toggleMemberCD,
        toggleMemberRole,
        importMembersBatch,
        expenseCategories,
        addExpenseCategory,
        updateExpenseCategory,
        deleteExpenseCategory,
        cashMovements,
        cashOpeningBalance,
        setCashOpeningBalance,
        addCashMovement,
        updateCashMovement,
        deleteCashMovement,
        importCashMovements,
        lessons,
        attendance,
        subjectNotes,
        visualHeadcounts,
        liveFeed,
        queueState,
        updateQueueState,
        cloudConnected,
        connectedDevices,
        lastCloudSync,
        publicUrl,
        fontScale,
        setFontScale,
        lightTheme,
        setLightTheme,
        voiceEnabled,
        setVoiceEnabled,
        isSimulatingTime,
        setIsSimulatingTime,
        effectiveDay,
        setSimulatedDay,
        effectiveTime,
        setSimulatedTime,
        activeLessons,
        getActiveLessonForRoom,
        getTodayAttendanceCountForLesson,
        getTodayAttendancesForRoom,
        myTodayAttendance,
        signInMember,
        signInAdmin,
        signOut,
        rememberedMember,
        quickLoginRemembered,
        forgetRememberedMember,
        registerAttendance,
        registerAssistedAttendance,
        cancelAttendance,
        rateAttendance,
        setRoomVisualHeadcount,
        addMember,
        updateMember,
        deleteMember,
        deleteMembersBatch,
        updateMyPassword,
        adminSetMemberPassword,
        addLesson,
        updateLesson,
        deleteLesson,
        importLessonsBatch,
        classrooms,
        addClassroom,
        updateClassroom,
        deleteClassroom,
        getClassroomLabel,
        videoNotices,
        videoNoticesUpdatedAt,
        addVideoNotice,
        updateVideoNotice,
        deleteVideoNotice,
        reorderVideoNotices,
        libraryBooks,
        libraryBooksUpdatedAt,
        addLibraryBook,
        updateLibraryBook,
        deleteLibraryBook,
        importLibraryBooksBatch,
        saveSubjectNote,
        rolePermissions,
        rolePermissionsUpdatedAt,
        updateRolePermission,
        resetRolePermissions,
        getUserSectionPermission,
        excursions,
        excursionPayments,
        excursionAdjustments,
        excursionsUpdatedAt,
        saveExcursion,
        deleteExcursion,
        saveAdjustments,
        cassaRecords: cashMovements,
        lezioniCampo: excursions,
        lezioniCampoPayments: excursionPayments,
        electricBills,
        electricBillsUpdatedAt,
        saveElectricBill,
        deleteElectricBill,
        bilanci,
        bilancioConti,
        bilancioPreventivo,
        liquiditaSettings,
        liquiditaRighe,
        bilancioUpdatedAt,
        saveBilancioConto,
        saveBilancioContiBatch,
        createBilancioEsercizio,
        saveLiquiditaSetting,
        saveLiquiditaRiga,
        deleteLiquiditaRiga,
        saveBilancioPreventivoRow,
        eventiTipologie,
        eventi,
        eventiPrenotazioni,
        eventiUpdatedAt,
        saveEvento,
        deleteEvento,
        saveTipoAttivita,
        deleteTipoAttivita,
        prenotaEvento,
        annullaPrenotazione,
        modificaPrenotazione,
        aggiornaStatoPagamentoPrenotazione,
        promuoviDaListaAttesa,
        resetDemoData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
};
