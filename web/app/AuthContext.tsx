"use client";

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { clearLocalProgress } from './lib/examProgress';
import { cleanTargetExamIds } from './lib/targetExams';
import { isDesktopApp } from './lib/desktopApp';
import { bookmarkChanged, bookmarkNotSaved, ACCOUNT_BOOKMARKS } from './lib/offlineBookmarks';

export interface MockTestItem {
  id: string;
  title: string;
  titleHi?: string;
  questionsCount: number;
  durationMinutes: number;
  maxMarks: number;
  isPremium: boolean;
  requiredTier: 'None' | 'Testbook Pass' | 'Testbook Pass Pro';
  hasSectionalTiming?: boolean;
  sectionalTimings?: number[]; // minutes per section, e.g. [20, 20, 20]
  lockSectionOnSubmit?: boolean;
  testbookTotalUsers?: number;
  testbookTopperScore?: number;
  testbookAverageScore?: number;
  testbookCutoffScore?: number;
  positiveMarks?: number;
  negativeMarks?: number;
  sections?: any[];
}

export interface TestSubSubCategory {
  id: string;
  name: string;
  nameHi?: string;
  titleHi?: string;
  tests: MockTestItem[];
}

export interface TestSubCategory {
  id: string;
  name: string;
  nameHi?: string;
  logoUrl?: string;
  subSubCategories: TestSubSubCategory[];
  tests: MockTestItem[];
}

export interface TestCategory {
  id: string;
  name: string;
  nameHi?: string;
  logoUrl?: string;
  isPopular?: boolean;
  isPracticeSeries?: boolean;
  description?: string;
  countText?: string;
  subCategories: TestSubCategory[];
  tests?: MockTestItem[];
}

export interface MockTestRecord {
  id: string;
  testId?: string;
  title: string;
  score: number;
  maxScore: number;
  accuracy: number;
  durationSeconds: number;
  status: 'COMPLETED' | 'AUTO_SUBMITTED' | 'ONGOING';
  violations: number;
  date: string;
  startedAt?: string;
  completedAt?: string | null;
  updatedAt?: string;
  createdAt?: string;
  positiveMarks?: number | null;
  negativeMarks?: number | null;
  responses?: Record<string, { selectedOptionIndex: number | null; numericValue?: string | null; elapsedSeconds: number; answeredAt?: number; }>;
  timeRemaining?: number;
  currentSectionIndex?: number;
  currentQuestionIndex?: number;
  testbookRank?: number | null;
  testbookPercentile?: number | null;
  mockTest?: any;
}

export interface Notice {
  id: string;
  title: string;
  titleHi?: string;
  date: string;
  publishDate: string; // YYYY-MM-DD
  type: string;
  category: 'notice' | 'result' | 'admit_card' | 'announcement' | 'testimonial' | 'answer_key';
  url?: string;
  rawUrl?: string;
  lastDate?: string; // e.g. "10 July 2026"
  imageUrl?: string;
  contentHtml?: string;
}

export interface MockUser {
  id: string;
  /** Website tour: null = new user who has not finished the welcome tour; undefined = unknown */
  tourCompletedAt?: string | null;
  /** Notices page tour: null = not finished yet; undefined = unknown */
  noticesTourCompletedAt?: string | null;
  /** Test series page tour: null = not finished yet; undefined = unknown */
  testsTourCompletedAt?: string | null;
  /** Typing tests tour: null = not finished yet; undefined = unknown */
  typingTourCompletedAt?: string | null;
  /** Document locker tour: null = not finished yet; undefined = unknown */
  lockerTourCompletedAt?: string | null;
  /** Account/profile page tour: null = not finished yet; undefined = unknown */
  profileTourCompletedAt?: string | null;
  plannerTourCompletedAt?: string | null;
  friendsTourCompletedAt?: string | null;
  /** Android app tours finished (welcome slides, screen tips); undefined = unknown */
  appTours?: string[];
  /** "My exams" (lib/targetExams.ts): null = never asked (the pop-up opens), [] = skipped; undefined = unknown */
  targetExams?: string[] | null;
  /** Admin user list only: when the account was made, and tests finished */
  createdAtIso?: string | null;
  testsTaken?: number;
  currentSessionId?: string;
  candidateCode: string;
  name: string;
  email: string;
  mobile: string;
  referralCode: string;
  referredBy: string | null;
  referralsCount: number;
  role: 'STUDENT' | 'ADMIN' | 'TEST_CREATOR' | 'SUPPORT_TEAM' | 'NOTICES_MANAGER';
  subscriptionTier: 'None' | 'Testbook Pass' | 'Testbook Pass Pro';
  subscriptionPurchasedAt: string | null;
  subscriptionExpiresAt: string | null;
  registeredDate: string;
  testSessions: MockTestRecord[];
  bookmarkedQuestions?: { testId: string; questionId: string; }[];
  password?: string;
  isBlocked?: boolean;
  coins: number;
  referralCoinsCredited: boolean;
  lastSeen?: string | null;
  lastPlatform?: string | null;
  trackedJobs?: TrackedJob[];
  lockerPin?: string | null;
  lockerPinSetAt?: string | null;
  isLockerConnected?: boolean;
  googleDriveEmail?: string | null;
  googleDriveFolderId?: string | null;
}

export interface TrackedJob {
  noticeId: string;
  title: string;
  category: string;
  date: string;
  lastDate?: string;
  isSaved?: boolean;
  isApplied?: boolean;
  appliedDate?: string;
  applicationNo?: string;
  password?: string;
  rollNumber?: string;
  examDate?: string;
  examCenter?: string;
  shiftTime?: string;
  officialPortalUrl?: string;
  driveFolderId?: string;
  driveFolderLink?: string;
  notes?: string;
  updatedAt: string;
}

export interface ReportedQuestion {
  id: string;
  questionId: string;
  questionText: string;
  mockTestId: string;
  mockTestTitle: string;
  examName?: string;
  sectionName?: string;
  questionNumber?: number | null;
  language?: string;
  /** wrong_answer, wrong_question, options, solution, typo, translation, image, other */
  reason?: string;
  /** web, mobile_web or android */
  source?: string;
  message: string;
  userId?: string | null;
  candidateCode?: string | null;
  createdAt: string;
  createdAtIso?: string | null;
}

/** Extra details sent with a report (the server fills in what it can from the test itself). */
export type ReportDetails = { reason?: string; examName?: string; sectionName?: string; questionNumber?: number | null; language?: string };

interface AuthContextType {
  currentUser: MockUser | null;
  usersList: MockUser[];
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  login: (email: string, password?: string) => Promise<{ success: boolean; user?: MockUser; error?: string }>;
  signup: (name: string, email: string, mobile: string, password?: string, referralCodeInput?: string, honeypot?: string, turnstileToken?: string) => Promise<{ success: boolean; error?: string }>;
  loginWithGoogle: (email: string, name: string, profilePhoto?: string, accessToken?: string, referralCodeInput?: string) => Promise<{ success: boolean; user?: MockUser; error?: string }>;
  logout: () => void;
  updateProfile: (name: string, email: string, mobile: string) => void;
  updatePassword: (oldPass: string, newPass: string) => Promise<{ success: boolean; error?: string }>;
  updateTrackedJobs: (trackedJobs: TrackedJob[]) => void;
  completeTour: (tour?: 'welcome' | 'notices' | 'tests' | 'typing' | 'locker' | 'profile' | 'planner' | 'friends') => void;
  /** Saves the exams the student prepares for ([] = skipped the question) */
  saveTargetExams: (examIds: string[]) => Promise<{ success: boolean; error?: string }>;
  reportedQuestionsList: ReportedQuestion[];
  reportQuestion: (
    questionId: string,
    message: string,
    questionText?: string,
    mockTestId?: string,
    mockTestTitle?: string,
    details?: ReportDetails
  ) => Promise<{ success: boolean; error?: string }>;
  deleteReportedQuestion: (
    id: string
  ) => Promise<{ success: boolean; error?: string }>;
  addAttempt: (
    testId: string,
    title: string,
    score: number,
    maxScore: number,
    accuracy: number,
    durationSeconds: number,
    violations: number,
    responses?: Record<string, { selectedOptionIndex: number | null; numericValue?: string | null; elapsedSeconds: number; answeredAt?: number; }>,
    extra?: { lang1?: string; lang2?: string }
  ) => void;
  /** Resolves when the last submitted attempt has been saved and scored by the server (max 10s). */
  waitForAttemptSave: () => Promise<void>;
  toggleBookmark: (testId: string, questionId: string) => void;
  resetAttempt: (userId: string, sessionId: string) => void;
  claimPassPro: (userId: string, tier?: string, coins?: number, expiry?: string) => Promise<{ success: boolean; error?: string }>;
  saveUserProfileByAdmin: (
    userId: string,
    name: string,
    email: string,
    mobile: string,
    referralCode: string,
    referredBy: string | null,
    referralsCount: number,
    role: MockUser['role'],
    tier: MockUser['subscriptionTier'],
    purchasedAt: string | null,
    expiry: string | null,
    password?: string,
    isBlocked?: boolean,
    coins?: number,
    adminConfirmPassword?: string
  ) => Promise<any>;
  saveOngoingSession: (
    testId: string,
    title: string,
    timeRemaining: number,
    violations: number,
    responses: any,
    currentSectionIndex?: number,
    currentQuestionIndex?: number,
    options?: { localOnly?: boolean }
  ) => void;
  clearOngoingSession: (testId: string) => Promise<void>;
  noticesList: Notice[];
  addNotice: (title: string, type: string, category: Notice['category'], date?: string, url?: string, lastDateInput?: string, imageUrl?: string, titleHi?: string) => void;
  editNotice: (id: string, title: string, type: string, category: Notice['category'], date?: string, url?: string, lastDateInput?: string, imageUrl?: string, titleHi?: string) => void;
  deleteNotice: (id: string) => void;
  language: 'en' | 'hi';
  setLanguage: (lang: 'en' | 'hi') => void;
  examCatalog: TestCategory[];
  addCategory: (name: string, logoUrl?: string, isPopular?: boolean, description?: string, countText?: string, nameHi?: string) => void;
  editCategory: (categoryId: string, name: string, logoUrl?: string, isPopular?: boolean, description?: string, countText?: string, nameHi?: string) => void;
  deleteCategory: (categoryId: string) => void;
  addSubCategory: (categoryId: string, name: string, nameHi?: string) => void;
  editSubCategory: (categoryId: string, subCategoryId: string, name: string, nameHi?: string) => void;
  deleteSubCategory: (categoryId: string, subCategoryId: string) => void;
  addSubSubCategory: (categoryId: string, subCategoryId: string, name: string, nameHi?: string) => void;
  editSubSubCategory: (categoryId: string, subCategoryId: string, subSubCategoryId: string, name: string, nameHi?: string) => void;
  deleteSubSubCategory: (categoryId: string, subCategoryId: string, subSubCategoryId: string) => void;
  addMockTest: (categoryId: string, subCategoryId: string, subSubCategoryId: string, test: Omit<MockTestItem, 'id'>) => void;
  editMockTestTitle: (
    categoryId: string,
    subCategoryId: string,
    subSubCategoryId: string,
    testId: string,
    title: string,
    stats?: {
      testbookTotalUsers?: number;
      testbookTopperScore?: number;
      testbookAverageScore?: number;
      testbookCutoffScore?: number;
      positiveMarks?: number;
      negativeMarks?: number;
    }
  ) => void;
  deleteMockTest: (categoryId: string, subCategoryId: string, testId: string) => void;
  reorderCategories: (orderedCategories: TestCategory[]) => void;
  reorderSubCategories: (categoryId: string, orderedSubCategories: TestSubCategory[]) => void;
  reorderSubSubCategories: (categoryId: string, subCategoryId: string, orderedSubSubCategories: TestSubSubCategory[]) => void;
  reorderMockTests: (categoryId: string, subCategoryId: string, subSubCategoryId: string, orderedTests: MockTestItem[]) => void;
  mergeUserSessions: (userId: string, sessions: MockUser['testSessions']) => void;
  refreshCatalog: () => Promise<void>;
  refreshUsersList: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEFAULT_EXAM_CATALOG: TestCategory[] = [
  {
    id: 'ssc',
    name: 'SSC Exams',
    isPopular: true,
    description: 'SSC CGL, CHSL, MTS, GD Constable',
    countText: '45+ Tests',
    subCategories: [
      {
        id: 'ssc_cgl',
        name: 'SSC CGL Exams',
        subSubCategories: [
          {
            id: 'ssc_cgl_tier1_series',
            name: 'SSC CGL Tier-I Test Series',
            tests: [
              { id: 'ssc_cgl_tier1', title: 'SSC CGL 2026 - Combined Graduate Level (Tier-I) Exam', questionsCount: 100, durationMinutes: 60, maxMarks: 200, isPremium: false, requiredTier: 'None' }
            ]
          },
          {
            id: 'ssc_cgl_tier2_series',
            name: 'SSC CGL Tier-II Test Series',
            tests: [
              { id: 'ssc_cgl_tier2_mock', title: 'SSC CGL 2026 - Combined Graduate Level (Tier-II) Exam', questionsCount: 150, durationMinutes: 120, maxMarks: 300, isPremium: true, requiredTier: 'Testbook Pass Pro' }
            ]
          }
        ],
        tests: [
          { id: 'ssc_cgl_tier1', title: 'SSC CGL 2026 - Combined Graduate Level (Tier-I) Exam', questionsCount: 100, durationMinutes: 60, maxMarks: 200, isPremium: false, requiredTier: 'None' },
          { id: 'ssc_cgl_tier2_mock', title: 'SSC CGL 2026 - Combined Graduate Level (Tier-II) Exam', questionsCount: 150, durationMinutes: 120, maxMarks: 300, isPremium: true, requiredTier: 'Testbook Pass Pro' }
        ]
      },
      {
        id: 'ssc_chsl',
        name: 'SSC CHSL Exams',
        subSubCategories: [
          {
            id: 'ssc_chsl_series',
            name: 'SSC CHSL Exams Series',
            tests: [
              { id: 'ssc_chsl_tier1', title: 'SSC CHSL 2026 - Combined Higher Secondary Level Test', questionsCount: 100, durationMinutes: 60, maxMarks: 200, isPremium: true, requiredTier: 'Testbook Pass' }
            ]
          }
        ],
        tests: [
          { id: 'ssc_chsl_tier1', title: 'SSC CHSL 2026 - Combined Higher Secondary Level Test', questionsCount: 100, durationMinutes: 60, maxMarks: 200, isPremium: true, requiredTier: 'Testbook Pass' }
        ]
      },
      {
        id: 'ssc_mts',
        name: 'SSC MTS Exams',
        subSubCategories: [
          {
            id: 'ssc_mts_series',
            name: 'SSC MTS Exams Series',
            tests: [
              { id: 'ssc_mts_mock', title: 'SSC MTS Full-Length Practice Test Paper', questionsCount: 90, durationMinutes: 90, maxMarks: 270, isPremium: true, requiredTier: 'Testbook Pass' }
            ]
          }
        ],
        tests: [
          { id: 'ssc_mts_mock', title: 'SSC MTS Full-Length Practice Test Paper', questionsCount: 90, durationMinutes: 90, maxMarks: 270, isPremium: true, requiredTier: 'Testbook Pass' }
        ]
      }
    ]
  },
  {
    id: 'railways',
    name: 'Railways Exams',
    isPopular: true,
    description: 'RRB NTPC, Group D, ALP',
    countText: '30+ Tests',
    subCategories: [
      {
        id: 'rrb_ntpc',
        name: 'RRB NTPC Exams',
        subSubCategories: [
          {
            id: 'rrb_ntpc_series',
            name: 'RRB NTPC Exams Series',
            tests: [
              { id: 'rrb_ntpc_stage1', title: 'RRB NTPC CBT-1 Stage 1 Practice Simulator', questionsCount: 100, durationMinutes: 90, maxMarks: 100, isPremium: false, requiredTier: 'None' }
            ]
          }
        ],
        tests: [
          { id: 'rrb_ntpc_stage1', title: 'RRB NTPC CBT-1 Stage 1 Practice Simulator', questionsCount: 100, durationMinutes: 90, maxMarks: 100, isPremium: false, requiredTier: 'None' }
        ]
      },
      {
        id: 'rrb_group_d',
        name: 'RRB Group D Exams',
        subSubCategories: [
          {
            id: 'rrb_group_d_series',
            name: 'RRB Group D Exams Series',
            tests: [
              { id: 'rrb_group_d', title: 'RRB Group D Full Length Mock Test', questionsCount: 100, durationMinutes: 90, maxMarks: 100, isPremium: true, requiredTier: 'Testbook Pass' }
            ]
          }
        ],
        tests: [
          { id: 'rrb_group_d', title: 'RRB Group D Full Length Mock Test', questionsCount: 100, durationMinutes: 90, maxMarks: 100, isPremium: true, requiredTier: 'Testbook Pass' }
        ]
      }
    ]
  },
  {
    id: 'ugc_net',
    name: 'UGC NET Exams',
    isPopular: true,
    description: 'Paper 1 & Paper 2 CS/Arts',
    countText: '15+ Tests',
    subCategories: [
      {
        id: 'ugc_net_p1',
        name: 'UGC NET Paper 1',
        subSubCategories: [
          {
            id: 'ugc_net_p1_series',
            name: 'UGC NET Paper 1 Series',
            tests: [
              { id: 'ugc_net_paper1', title: 'UGC NET Paper-1 Teaching & Research Aptitude', questionsCount: 50, durationMinutes: 60, maxMarks: 100, isPremium: true, requiredTier: 'Testbook Pass Pro' }
            ]
          }
        ],
        tests: [
          { id: 'ugc_net_paper1', title: 'UGC NET Paper-1 Teaching & Research Aptitude', questionsCount: 50, durationMinutes: 60, maxMarks: 100, isPremium: true, requiredTier: 'Testbook Pass Pro' }
        ]
      },
      {
        id: 'ugc_net_cs',
        name: 'UGC NET Computer Science',
        subSubCategories: [
          {
            id: 'ugc_net_cs_series',
            name: 'UGC NET Computer Science Series',
            tests: [
              { id: 'ugc_net_cs', title: 'UGC NET Computer Science & Applications Paper-II', questionsCount: 100, durationMinutes: 120, maxMarks: 200, isPremium: true, requiredTier: 'Testbook Pass Pro' }
            ]
          }
        ],
        tests: [
          { id: 'ugc_net_cs', title: 'UGC NET Computer Science & Applications Paper-II', questionsCount: 100, durationMinutes: 120, maxMarks: 200, isPremium: true, requiredTier: 'Testbook Pass Pro' }
        ]
      }
    ]
  },
  {
    id: 'teaching',
    name: 'Teaching Exams',
    isPopular: true,
    description: 'CTET Paper 1, Paper 2, State TET',
    countText: '20+ Tests',
    subCategories: [
      {
        id: 'ctet_paper1_exams',
        name: 'CTET Paper-I Exams',
        subSubCategories: [
          {
            id: 'ctet_paper1_series',
            name: 'CTET Paper-I Series',
            tests: [
              { id: 'ctet_paper1', title: 'CTET 2026 Paper-I (Primary Class I-V) Mock Paper', questionsCount: 150, durationMinutes: 150, maxMarks: 150, isPremium: true, requiredTier: 'Testbook Pass' }
            ]
          }
        ],
        tests: [
          { id: 'ctet_paper1', title: 'CTET 2026 Paper-I (Primary Class I-V) Mock Paper', questionsCount: 150, durationMinutes: 150, maxMarks: 150, isPremium: true, requiredTier: 'Testbook Pass' }
        ]
      },
      {
        id: 'ctet_paper2_exams',
        name: 'CTET Paper-II Exams',
        subSubCategories: [
          {
            id: 'ctet_paper2_series',
            name: 'CTET Paper-II Series',
            tests: [
              { id: 'ctet_paper2', title: 'CTET 2026 Paper-II (Mathematics & Science)', questionsCount: 150, durationMinutes: 150, maxMarks: 150, isPremium: true, requiredTier: 'Testbook Pass' }
            ]
          }
        ],
        tests: [
          { id: 'ctet_paper2', title: 'CTET 2026 Paper-II (Mathematics & Science)', questionsCount: 150, durationMinutes: 150, maxMarks: 150, isPremium: true, requiredTier: 'Testbook Pass' }
        ]
      }
    ]
  },
  {
    id: 'state_exams',
    name: 'All State Exams',
    isPopular: true,
    description: 'UPPSC, BSSC, MPSC, RAS',
    countText: '35+ Tests',
    subCategories: [
      {
        id: 'uppsc',
        name: 'UPPSC Exams',
        subSubCategories: [
          {
            id: 'uppsc_series',
            name: 'UPPSC Exams Series',
            tests: [
              { id: 'up_psc_prelims', title: 'UPPSC Prelims General Studies (GS Paper 1)', questionsCount: 150, durationMinutes: 120, maxMarks: 200, isPremium: true, requiredTier: 'Testbook Pass Pro' }
            ]
          }
        ],
        tests: [
          { id: 'up_psc_prelims', title: 'UPPSC Prelims General Studies (GS Paper 1)', questionsCount: 150, durationMinutes: 120, maxMarks: 200, isPremium: true, requiredTier: 'Testbook Pass Pro' }
        ]
      },
      {
        id: 'bssc',
        name: 'BSSC Exams',
        subSubCategories: [
          {
            id: 'bssc_series',
            name: 'BSSC Exams Series',
            tests: [
              { id: 'bihar_ssc', title: 'BSSC Inter-Level Full Practice Mock Paper', questionsCount: 150, durationMinutes: 135, maxMarks: 600, isPremium: true, requiredTier: 'Testbook Pass' }
            ]
          }
        ],
        tests: [
          { id: 'bihar_ssc', title: 'BSSC Inter-Level Full Practice Mock Paper', questionsCount: 150, durationMinutes: 135, maxMarks: 600, isPremium: true, requiredTier: 'Testbook Pass' }
        ]
      },
      {
        id: 'rpsc_ras',
        name: 'RPSC RAS Exams',
        subSubCategories: [
          {
            id: 'rpsc_ras_prelims_series',
            name: 'RPSC RAS Prelims Series',
            tests: [
              { id: 'rpsc_ras_prelims_full_1', title: 'RPSC RAS Prelims Full Test - 1', questionsCount: 150, durationMinutes: 180, maxMarks: 200, isPremium: false, requiredTier: 'None' }
            ]
          }
        ],
        tests: [
          { id: 'rpsc_ras_prelims_full_1', title: 'RPSC RAS Prelims Full Test - 1', questionsCount: 10, durationMinutes: 1, maxMarks: 20, isPremium: false, requiredTier: 'None' }
        ]
      }
    ]
  },
  {
    id: 'banking',
    name: 'Banking Exams',
    isPopular: true,
    description: 'SBI PO, Clerk, IBPS PO, Clerk',
    countText: '40+ Tests',
    subCategories: [
      {
        id: 'sbi_po',
        name: 'SBI PO Exams',
        subSubCategories: [
          {
            id: 'sbi_po_series',
            name: 'SBI PO Exams Series',
            tests: [
              { id: 'sbi_po_prelims', title: 'SBI PO Preliminary Exam Full Length Mock Test', questionsCount: 100, durationMinutes: 60, maxMarks: 100, isPremium: true, requiredTier: 'Testbook Pass Pro' }
            ]
          }
        ],
        tests: [
          { id: 'sbi_po_prelims', title: 'SBI PO Preliminary Exam Full Length Mock Test', questionsCount: 100, durationMinutes: 60, maxMarks: 100, isPremium: true, requiredTier: 'Testbook Pass Pro' }
        ]
      },
      {
        id: 'ibps_clerk',
        name: 'IBPS Clerk Exams',
        subSubCategories: [
          {
            id: 'ibps_clerk_series',
            name: 'IBPS Clerk Exams Series',
            tests: [
              { id: 'ibps_clerk', title: 'IBPS Clerk Preliminary Practice Mock Paper', questionsCount: 100, durationMinutes: 60, maxMarks: 100, isPremium: false, requiredTier: 'None' }
            ]
          }
        ],
        tests: [
          { id: 'ibps_clerk', title: 'IBPS Clerk Preliminary Practice Mock Paper', questionsCount: 100, durationMinutes: 60, maxMarks: 100, isPremium: false, requiredTier: 'None' }
        ]
      }
    ]
  },
  {
    id: 'upsc',
    name: 'UPSC CSE Exams',
    isPopular: true,
    description: 'IAS, IPS, IFS, Civil Services GS',
    countText: '50+ Tests',
    subCategories: [
      {
        id: 'upsc_prelims',
        name: 'UPSC Prelims Exams',
        subSubCategories: [
          {
            id: 'upsc_prelims_series',
            name: 'UPSC Prelims Exams Series',
            tests: [
              { id: 'upsc_prelims_mock', title: 'UPSC Civil Services Prelims Mock Test', questionsCount: 100, durationMinutes: 120, maxMarks: 200, isPremium: true, requiredTier: 'Testbook Pass Pro' }
            ]
          }
        ],
        tests: [
          { id: 'upsc_prelims_mock', title: 'UPSC Civil Services Prelims Mock Test', questionsCount: 100, durationMinutes: 120, maxMarks: 200, isPremium: true, requiredTier: 'Testbook Pass Pro' }
        ]
      }
    ]
  },
  {
    id: 'defence',
    name: 'Defence Exams',
    isPopular: true,
    description: 'NDA, CDS, AFCAT, CAPF',
    countText: '25+ Tests',
    subCategories: [
      {
        id: 'defence_exams',
        name: 'Defence Mock Exams',
        subSubCategories: [
          {
            id: 'defence_exams_series',
            name: 'Defence Mock Exams Series',
            tests: [
              { id: 'nda_mock', title: 'NDA General Ability Practice Test', questionsCount: 120, durationMinutes: 150, maxMarks: 300, isPremium: true, requiredTier: 'Testbook Pass' }
            ]
          }
        ],
        tests: [
          { id: 'nda_mock', title: 'NDA General Ability Practice Test', questionsCount: 120, durationMinutes: 150, maxMarks: 300, isPremium: true, requiredTier: 'Testbook Pass' }
        ]
      }
    ]
  },
  {
    id: 'engineering',
    name: 'Engineering Exams',
    isPopular: true,
    description: 'GATE, AE/JE Civil/Mech/EE',
    countText: '40+ Tests',
    subCategories: [
      {
        id: 'gate_cs',
        name: 'GATE Computer Science',
        subSubCategories: [
          {
            id: 'gate_cs_series',
            name: 'GATE Computer Science Series',
            tests: [
              { id: 'gate_cs_mock', title: 'GATE CS & IT Mock Exam', questionsCount: 65, durationMinutes: 180, maxMarks: 100, isPremium: true, requiredTier: 'Testbook Pass Pro' }
            ]
          }
        ],
        tests: [
          { id: 'gate_cs_mock', title: 'GATE CS & IT Mock Exam', questionsCount: 65, durationMinutes: 180, maxMarks: 100, isPremium: true, requiredTier: 'Testbook Pass Pro' }
        ]
      }
    ]
  },
  {
    id: 'mba',
    name: 'MBA Entrance Exams',
    isPopular: true,
    description: 'CAT, XAT, SNAP, NMAT',
    countText: '15+ Tests',
    subCategories: [
      {
        id: 'mba_exams',
        name: 'MBA Entrance Exams',
        subSubCategories: [
          {
            id: 'mba_exams_series',
            name: 'MBA Entrance Exams Series',
            tests: [
              { id: 'cat_mock', title: 'CAT Quantitative & Verbal Mock Test', questionsCount: 66, durationMinutes: 120, maxMarks: 198, isPremium: true, requiredTier: 'Testbook Pass Pro' }
            ]
          }
        ],
        tests: [
          { id: 'cat_mock', title: 'CAT Quantitative & Verbal Mock Test', questionsCount: 66, durationMinutes: 120, maxMarks: 198, isPremium: true, requiredTier: 'Testbook Pass Pro' }
        ]
      }
    ]
  }
];

const INITIAL_USERS: MockUser[] = [
  {
    id: 'u_admin',
    candidateCode: 'ADMIN_001',
    name: 'Administrator',
    email: 'admin@mocktest.com',
    mobile: '9999999999',
    referralCode: 'TB-ADMIN-1111',
    referredBy: null,
    referralsCount: 0,
    role: 'ADMIN',
    subscriptionTier: 'None',
    subscriptionPurchasedAt: null,
    subscriptionExpiresAt: null,
    registeredDate: '2026-01-01',
    testSessions: [],
    password: 'password123',
    isBlocked: false,
    coins: 0,
    referralCoinsCredited: false
  },
  {
    id: 'u1',
    candidateCode: 'CGL_9029',
    name: 'Rahul Sharma',
    email: 'rahul.sharma@example.com',
    mobile: '9988776655',
    referralCode: 'TB-RAHUL-1029',
    referredBy: null,
    referralsCount: 0,
    role: 'STUDENT',
    subscriptionTier: 'Testbook Pass Pro',
    subscriptionPurchasedAt: '2026-03-15',
    subscriptionExpiresAt: '2027-03-15',
    registeredDate: '2026-01-10',
    testSessions: [
      { id: 'ts1', testId: 'ssc_cgl_tier1', title: 'SSC CGL 2026 - Combined Graduate Level (Tier-I) Exam', score: 162.5, maxScore: 200, accuracy: 81.25, durationSeconds: 2520, status: 'COMPLETED', violations: 0, date: '2026-06-20' },
      { id: 'ts2', testId: 'sbi_po_prelims', title: 'SBI PO Full Length Mock Test Series', score: 48.0, maxScore: 100, accuracy: 55.0, durationSeconds: 3480, status: 'AUTO_SUBMITTED', violations: 3, date: '2026-06-22' }
    ],
    password: 'password123',
    isBlocked: false,
    coins: 0,
    referralCoinsCredited: false
  },
  {
    id: 'u2',
    candidateCode: 'CGL_4812',
    name: 'Priya Patel',
    email: 'priya.patel@example.com',
    mobile: '9876543210',
    referralCode: 'TB-PRIYA-4812',
    referredBy: null,
    referralsCount: 0,
    role: 'STUDENT',
    subscriptionTier: 'Testbook Pass',
    subscriptionPurchasedAt: '2025-12-01',
    subscriptionExpiresAt: '2026-12-01',
    registeredDate: '2026-05-18',
    testSessions: [
      { id: 'ts3', testId: 'ssc_cgl_tier1', title: 'SSC CGL 2026 - Combined Graduate Level (Tier-I) Exam', score: 138.0, maxScore: 200, accuracy: 72.5, durationSeconds: 3000, status: 'COMPLETED', violations: 1, date: '2026-06-24' }
    ],
    password: 'password123',
    isBlocked: false,
    coins: 0,
    referralCoinsCredited: false
  },
  {
    id: 'u3',
    candidateCode: 'CGL_2291',
    name: 'Vikram Singh',
    email: 'vikram.singh@example.com',
    mobile: '9123456789',
    referralCode: 'TB-VIKRAM-2291',
    referredBy: null,
    referralsCount: 0,
    role: 'TEST_CREATOR',
    subscriptionTier: 'None',
    subscriptionPurchasedAt: null,
    subscriptionExpiresAt: null,
    registeredDate: '2025-12-15',
    testSessions: [],
    password: 'password123',
    isBlocked: false,
    coins: 0,
    referralCoinsCredited: false
  },
  {
    id: 'u4',
    candidateCode: 'CGL_3034',
    name: 'Amit Verma',
    email: 'amit.verma@example.com',
    mobile: '9555666777',
    referralCode: 'TB-AMIT-3034',
    referredBy: null,
    referralsCount: 0,
    role: 'STUDENT',
    subscriptionTier: 'None',
    subscriptionPurchasedAt: null,
    subscriptionExpiresAt: null,
    registeredDate: '2026-06-12',
    testSessions: [
      { id: 'ts4', testId: 'rrb_ntpc_stage1', title: 'RRB NTPC Free Sectional Tests', score: 28.0, maxScore: 40, accuracy: 80.0, durationSeconds: 900, status: 'COMPLETED', violations: 0, date: '2026-06-25' }
    ],
    password: 'password123',
    isBlocked: false,
    coins: 0,
    referralCoinsCredited: false
  }
];

const DEFAULT_NOTICES: Notice[] = [
  { id: 'n1', title: 'SSC CGL 2026 Tier 1 Exam Dates Announced', date: '25 June 2026', publishDate: '2026-06-25', type: 'EXAM DATE', category: 'notice', url: 'https://ssc.gov.in', lastDate: '10 July 2026' },
  { id: 'n2', title: 'RRB NTPC Application Window Extended to July 10', date: '24 June 2026', publishDate: '2026-06-24', type: 'ADMISSION', category: 'notice', url: 'https://indianrailways.gov.in', lastDate: '10 July 2026' },
  { id: 'n3', title: 'UPPSC Prelims 2026 Exam Postponed. New Schedule Soon', date: '20 June 2026', publishDate: '2026-06-20', type: 'NOTIFICATION', category: 'notice', url: 'https://uppsc.up.nic.in' },
  
  { id: 'r1', title: 'CTET 2026 Answer Key & Response Sheet Released', date: '22 June 2026', publishDate: '2026-06-22', type: 'RESULT', category: 'result', url: 'https://ctet.nic.in' },
  { id: 'r2', title: 'SSC CHSL 2025 Final Merit List & Cutoff PDF Out', date: '21 June 2026', publishDate: '2026-06-21', type: 'MERIT LIST', category: 'result', url: 'https://ssc.gov.in' },
  { id: 'r3', title: 'SBI PO 2026 Prelims Scorecard & Cutoff Decided', date: '18 June 2026', publishDate: '2026-06-18', type: 'SCORECARD', category: 'result', url: 'https://sbi.co.in' },

  { id: 'a1', title: 'UGC NET June 2026 Admit Card Download Link Active', date: '23 June 2026', publishDate: '2026-06-23', type: 'ADMIT CARD', category: 'admit_card', url: 'https://ugcnet.nta.ac.in' },
  { id: 'a2', title: 'RRB ALP 2026 Stage 1 City Intimation Released', date: '22 June 2026', publishDate: '2026-06-22', type: 'CITY INFO', category: 'admit_card', url: 'https://indianrailways.gov.in' },
  { id: 'a3', title: 'IBPS Clerk 2026 Prelims Call Letter Available', date: '19 June 2026', publishDate: '2026-06-19', type: 'CALL LETTER', category: 'admit_card', url: 'https://ibps.in' }
];

const CACHE_KEY_CATALOG = 'mth_catalog_v2';

/** The server sends an exam's tests only inside its series; the pages also read them as `sub.tests`. */
function expandCatalog(catalog: TestCategory[] | null | undefined): TestCategory[] {
  return (catalog || []).map((cat: any) => ({
    ...cat,
    subCategories: (cat.subCategories || []).map((sub: any) =>
      Array.isArray(sub.tests) ? sub : { ...sub, tests: (sub.subSubCategories || []).flatMap((ss: any) => ss.tests || []) }),
  }));
}
const CACHE_KEY_NOTICES = 'mth_notices_v2';
const CACHE_KEY_USER = 'mth_user_v1';
const STAFF_ROLE_NAMES: string[] = ['ADMIN', 'TEST_CREATOR', 'SUPPORT_TEAM', 'NOTICES_MANAGER'];
const CACHE_KEY_ETAG = 'mth_catalog_etag';

// PERF: Per-type TTLs — catalog rarely changes (admin-driven), notices change daily,
// user session data must always be fresh.
const CATALOG_CACHE_TTL_MS = 60 * 60 * 1000;  // 1 hour
const NOTICES_CACHE_TTL_MS = 15 * 60 * 1000;  // 15 minutes
const USER_CACHE_TTL_MS    =  5 * 60 * 1000;  // 5 minutes

function readCache<T>(key: string, ttlMs?: number): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const { data, ts } = JSON.parse(raw);
    const effectiveTtl = ttlMs ?? CATALOG_CACHE_TTL_MS;
    if (Date.now() - ts > effectiveTtl) return null; // expired
    return data as T;
  } catch { return null; }
}

function writeCache(key: string, data: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify({ data, ts: Date.now() })); return true; } catch { /* quota exceeded */ return false; }
}

function readETag(): string | null {
  try { return localStorage.getItem(CACHE_KEY_ETAG); } catch { return null; }
}
function writeETag(etag: string) {
  try { localStorage.setItem(CACHE_KEY_ETAG, etag); } catch {}
}
function clearETag() {
  try { localStorage.removeItem(CACHE_KEY_ETAG); } catch {}
}

export const AuthProvider: React.FC<{ children: React.ReactNode; initialUserProfile?: string | null }> = ({ children, initialUserProfile }) => {
  const [usersList, setUsersList] = useState<MockUser[]>([]);
  
  const syncUserCookieAndCache = (user: MockUser | null) => {
    if (typeof window === 'undefined') return;
    if (user) {
      try {
        // the old-app session id is a login secret: never kept in the browser
        const { currentSessionId: _appSession, ...cacheable } = user;
        void _appSession;
        localStorage.setItem(CACHE_KEY_USER, JSON.stringify(cacheable));
        const simplifiedUser = {
          id: user.id,
          candidateCode: user.candidateCode,
          name: user.name,
          email: user.email,
          mobile: user.mobile,
          role: user.role,
          subscriptionTier: user.subscriptionTier,
          coins: user.coins
        };
        document.cookie = "tb_user_id=" + user.id + ";path=/;max-age=31536000";
        document.cookie = "tb_user_profile=" + encodeURIComponent(JSON.stringify(simplifiedUser)) + ";path=/;max-age=31536000";
      } catch {}
    } else {
      try {
        localStorage.removeItem(CACHE_KEY_USER);
        document.cookie = "tb_user_id=;path=/;max-age=0";
        document.cookie = "tb_user_profile=;path=/;max-age=0";
      } catch {}
    }
  };
  // Pre-populate currentUser from localStorage (first priority for full testSessions) or server cookie
  const [currentUser, setCurrentUser] = useState<MockUser | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(CACHE_KEY_USER);
        if (raw) {
          const parsed = JSON.parse(raw) as MockUser;
          if (parsed && parsed.id) return { ...parsed, testSessions: Array.isArray(parsed.testSessions) ? parsed.testSessions : [] };
        }
      } catch {}
    }
    if (initialUserProfile) {
      // The cookie profile is only name/email/role; the full account (test history etc.)
      // arrives from the server a moment later, so start with an empty history
      try {
        const profile = JSON.parse(decodeURIComponent(initialUserProfile)) as MockUser;
        return { ...profile, testSessions: Array.isArray(profile.testSessions) ? profile.testSessions : [] };
      } catch (e) {}
    }
    return null;
  });
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  // Pre-populate from localStorage so the UI renders immediately from cache
  const [noticesList, setNoticesList] = useState<Notice[]>(() => {
    if (typeof window === 'undefined') return [];
    return readCache<Notice[]>(CACHE_KEY_NOTICES, NOTICES_CACHE_TTL_MS) || [];
  });
  const [language, setLanguageState] = useState<'en' | 'hi'>('en');
  const [examCatalog, setExamCatalog] = useState<TestCategory[]>(() => {
    if (typeof window === 'undefined') return [];
    return expandCatalog(readCache<TestCategory[]>(CACHE_KEY_CATALOG, CATALOG_CACHE_TTL_MS));
  });
  const [reportedQuestionsList, setReportedQuestionsList] = useState<ReportedQuestion[]>([]);

  const sortNotices = (list: Notice[]) => {
    return [...list].sort((a, b) => {
      const dateA = a.publishDate || '';
      const dateB = b.publishDate || '';
      if (dateA !== dateB) {
        return dateB.localeCompare(dateA);
      }
      return b.id.localeCompare(a.id);
    });
  };

  const userCheckRetries = useRef(0);
  const fetchUsersList = async () => {
    try {
      const getCookie = (name: string) => {
        const value = `; ${document.cookie}`;
        const parts = value.split(`; ${name}=`);
        if (parts.length === 2) return parts.pop()?.split(';').shift();
        return null;
      };
      let savedUserId = getCookie('tb_user_id');
      if (!savedUserId && typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem(CACHE_KEY_USER);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.id) savedUserId = parsed.id;
          }
        } catch {}
      }
      if (!savedUserId && currentUser?.id) {
        savedUserId = currentUser.id;
      }

      // PERF: Send stored ETag so server can return 304 Not Modified if catalog unchanged.
      // 304 has zero body — this completely eliminates egress on repeat visits.
      // A 304 only makes sense when the browser still holds a usable copy of both lists.
      // If either saved copy expired, was evicted or never saved (storage full), ask for the
      // full payload instead — otherwise the server says "not modified" and the page stays empty.
      const cachedNotices = readCache<Notice[]>(CACHE_KEY_NOTICES, NOTICES_CACHE_TTL_MS);
      const cachedCatalog = readCache<TestCategory[]>(CACHE_KEY_CATALOG, CATALOG_CACHE_TTL_MS);
      const hasUsableCache = !!(cachedNotices && cachedNotices.length && cachedCatalog && cachedCatalog.length);
      const storedETag = hasUsableCache ? readETag() : null;
      if (!hasUsableCache) clearETag();

      const requestBootstrap = (etag: string | null) => {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (etag) headers['If-None-Match'] = etag;
        return fetch('/api/db', {
          method: 'POST',
          headers,
          // no-store: the browser's own HTTP cache must not answer for us; freshness is
          // decided by the ETag check above against our localStorage copy.
          cache: 'no-store',
          body: JSON.stringify({
            action: 'bootstrap',
            ...(savedUserId ? { userId: savedUserId } : {})
          })
        });
      };

      // 🚀 Fire bootstrap + user fetch IN PARALLEL — eliminates the serial waterfall
      const bootstrapRes = requestBootstrap(storedETag);

      // The HTTP status is kept: only a 401 means the login is really over (see below)
      const userPromise: Promise<{ status: number; json: any } | null> = savedUserId
        ? fetch('/api/db', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'get-user-details', data: { userId: savedUserId } })
          }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }), () => ({ status: 0, json: null }))
        : Promise.resolve(null);

      let [bootstrapRaw, userRes] = await Promise.all([bootstrapRes, userPromise]);
      const userData = userRes?.json;

      // PERF: 304 = catalog/notices haven't changed — use cached data, save 100% egress
      if (bootstrapRaw.status === 304 && hasUsableCache) {
        setNoticesList(prev => (prev.length ? prev : sortNotices(cachedNotices!)));
        setExamCatalog(prev => (prev.length ? prev : expandCatalog(cachedCatalog)));
      } else {
        if (bootstrapRaw.status === 304) {
          // Defensive: never accept a 304 without a usable local copy
          clearETag();
          bootstrapRaw = await requestBootstrap(null);
        }
        const data = await bootstrapRaw.json();
        // Store new ETag for next request
        const newETag = bootstrapRaw.headers.get('ETag');
        if (newETag) writeETag(newETag);   // cleared again below if saving the data fails

        if (data.success) {
          const freshNotices = sortNotices(data.noticesList || []);
          const freshCatalog = data.examCatalog || [];
          setNoticesList(freshNotices);
          setExamCatalog(expandCatalog(freshCatalog));
          // 💾 Persist to localStorage so the NEXT page load is instant. The ETag is kept
          // only when both copies were actually saved, so a later 304 is always backed by data.
          const savedNotices = writeCache(CACHE_KEY_NOTICES, freshNotices);
          const savedCatalog = writeCache(CACHE_KEY_CATALOG, freshCatalog);
          if (!(savedNotices && savedCatalog)) clearETag();
        }
      }

      if (userData && userData.success && userData.user) {
        if (userData.user.isBlocked) {
          document.cookie = "tb_user_id=;path=/;max-age=0";
          setCurrentUser(null);
          syncUserCookieAndCache(null);
        } else {
          setCurrentUser(userData.user);
          syncUserCookieAndCache(userData.user);
        }
      } else if (savedUserId && userRes && (userRes.status === 401 || userData?.code === 'AUTH_REQUIRED')) {
        // The server says the login has expired or was revoked: signed out
        document.cookie = "tb_user_id=;path=/;max-age=0";
        setCurrentUser(null);
        syncUserCookieAndCache(null);
      } else if (savedUserId) {
        // Server error, timeout, busy or no internet (common for a minute after a new version
        // goes live): stay signed in with the saved details and check again shortly. Before,
        // any of these signed the student out.
        if (userCheckRetries.current < 3) {
          userCheckRetries.current += 1;
          setTimeout(() => { fetchUsersList(); }, 20_000);
        }
      }
      if (userData?.success) userCheckRetries.current = 0;
    } catch (err) {
      console.error("Fetch data error:", err);
    }
  };

  /**
   * Refreshes ONLY the current user's testSessions from DB.
   * Called on tab-focus so app attempts (mobile) instantly appear on web, and vice versa.
   */
  const refreshUserSessions = async (userId?: string) => {
    const uid = userId || currentUser?.id;
    if (!uid) return;
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'get-user-details', data: { userId: uid } })
      });
      const data = await res.json();
      if (data.success && data.user && !data.user.isBlocked) {
        setCurrentUser(prev => {
          if (prev && JSON.stringify(prev) === JSON.stringify(data.user)) {
            return prev;
          }
          return data.user;
        });
        syncUserCookieAndCache(data.user);
      }
    } catch {
      // Silent fail — stale data still shown from localStorage
    }
  };

  const refreshCatalog = async () => {
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'refresh-catalog' })
      });
      const data = await res.json();
      if (data.success && data.examCatalog) {
        setExamCatalog(expandCatalog(data.examCatalog));
      }
    } catch (err) {
      console.error('Refresh catalog error:', err);
    }
  };

  const fetchAdminData = async (adminId?: string) => {
    const uid = adminId || currentUser?.id;
    if (!uid) return;
    // staff only (the role may be missing while the saved profile is still loading)
    if (!currentUser || !STAFF_ROLE_NAMES.includes(currentUser.role)) return;
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'admin-data',
          data: { userId: uid }
        })
      });
      const data = await res.json();
      if (data.success) {
        setUsersList(data.usersList || []);
        if (data.reportedQuestionsList) {
          setReportedQuestionsList(data.reportedQuestionsList);
        }
      }
    } catch (err) {
      console.error("Fetch admin data error:", err);
    }
  };

  // Load initial data from DB and set up cross-platform session sync
  useEffect(() => {
    fetchUsersList();

    // Re-fetch fresh user sessions from DB when user returns to the tab.
    // This ensures test attempts from other platforms (mobile app) immediately
    // appear on the website without requiring a full page reload.
    let lastFocusRefreshAt = Date.now(); // the page load itself just fetched the account
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        // 🛡️ Do NOT trigger background session reload while student is taking an active exam or on any typing test page
        if (
          typeof window !== 'undefined' && (
            window.location.pathname.includes('/typing-test') ||
            (window.location.pathname.startsWith('/exam/') && !window.location.pathname.includes('/analysis'))
          )
        ) {
          return;
        }
        const getCookieInner = (name: string) => {
          const value = `; ${document.cookie}`;
          const parts = value.split(`; ${name}=`);
          if (parts.length === 2) return parts.pop()?.split(';').shift();
          return null;
        };
        const uid = getCookieInner('tb_user_id');
        // EGRESS-OPT: switching tabs fires both "visibilitychange" and "focus", and students
        // switch often; refresh the account at most once a minute
        const now = Date.now();
        if (uid && now - lastFocusRefreshAt >= 60_000) {
          lastFocusRefreshAt = now;
          refreshUserSessions(uid);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load theme and language from cookies on mount
  useEffect(() => {
    const getCookie = (name: string) => {
      const value = `; ${document.cookie}`;
      const parts = value.split(`; ${name}=`);
      if (parts.length === 2) return parts.pop()?.split(';').shift();
      return null;
    };
    const savedTheme = getCookie('tb_theme') as 'light' | 'dark';
    if (savedTheme) {
      setTheme(savedTheme);
    } else {
      setTheme('light');
    }

    const savedLang = getCookie('tb_lang') as 'en' | 'hi';
    if (savedLang && ['en', 'hi'].includes(savedLang)) {
      setLanguageState(savedLang);
    } else {
      setLanguageState('en');
    }
  }, []);

  // Presence (online / what the student is doing) is reported by components/PresenceReporter

  // Load admin data only if the logged-in user is an administrator/staff
  useEffect(() => {
    if (currentUser && STAFF_ROLE_NAMES.includes(currentUser.role)) {
      fetchAdminData();
    } else {
      setUsersList([]);
      setReportedQuestionsList([]);
    }
  }, [currentUser?.id, currentUser?.role]);

  // Sync theme changes with DOM node class selectors
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    } else {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    document.cookie = "tb_theme=" + nextTheme + ";path=/;max-age=31536000";
  };

  const addNotice = (title: string, type: string, category: Notice['category'], dateInput?: string, url?: string, lastDateInput?: string, imageUrl?: string, titleHi?: string) => {
    let dateStr = '';
    const publishDateRaw = dateInput || new Date().toISOString().split('T')[0];

    if (dateInput) {
      const d = new Date(dateInput);
      const day = d.getDate();
      const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const monthStr = months[d.getMonth()];
      const year = d.getFullYear();
      dateStr = `${day} ${monthStr} ${year}`;
    } else {
      const d = new Date();
      const day = d.getDate();
      const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const monthStr = months[d.getMonth()];
      const year = d.getFullYear();
      dateStr = `${day} ${monthStr} ${year}`;
    }

    let lastDateStr = '';
    if (lastDateInput && lastDateInput.trim() !== '') {
      // Initials for testimonials don't need date parsing
      if (category === 'testimonial') {
        lastDateStr = lastDateInput.trim();
      } else {
        const d = new Date(lastDateInput);
        const day = d.getDate();
        const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const monthStr = months[d.getMonth()];
        const year = d.getFullYear();
        lastDateStr = `${day} ${monthStr} ${year}`;
      }
    }

    const newId = 'nt_' + Math.random().toString(36).substring(2, 9);
    const newNotice: Notice = {
      id: newId,
      title,
      titleHi: titleHi?.trim() || undefined,
      type: category === 'testimonial' ? type : type.toUpperCase(),
      category,
      date: dateStr,
      publishDate: publishDateRaw,
      url: url?.trim() || undefined,
      lastDate: lastDateStr || undefined,
      imageUrl: imageUrl?.trim() || undefined
    };

    const updated = sortNotices([newNotice, ...noticesList]);
    setNoticesList(updated);
    try { localStorage.removeItem(CACHE_KEY_NOTICES); } catch {}

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add-notice',
        data: newNotice
      })
    }).catch(err => console.error("Add notice error:", err));
  };

  const deleteNotice = (id: string) => {
    const updated = sortNotices(noticesList.filter(n => n.id !== id));
    setNoticesList(updated);
    try { localStorage.removeItem(CACHE_KEY_NOTICES); } catch {}

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete-notice',
        data: { id }
      })
    }).catch(err => console.error("Delete notice error:", err));
  };

  const editNotice = (id: string, title: string, type: string, category: Notice['category'], dateInput?: string, url?: string, lastDateInput?: string, imageUrl?: string, titleHi?: string) => {
    let dateStr = '';
    const publishDateRaw = dateInput || new Date().toISOString().split('T')[0];

    if (dateInput) {
      const d = new Date(dateInput);
      const day = d.getDate();
      const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const monthStr = months[d.getMonth()];
      const year = d.getFullYear();
      dateStr = isNaN(d.getTime()) ? dateInput : `${day} ${monthStr} ${year}`;
    } else {
      const d = new Date();
      const day = d.getDate();
      const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const monthStr = months[d.getMonth()];
      const year = d.getFullYear();
      dateStr = `${day} ${monthStr} ${year}`;
    }

    let lastDateStr = '';
    if (lastDateInput && lastDateInput.trim() !== '') {
      if (category === 'testimonial') {
        lastDateStr = lastDateInput.trim();
      } else {
        const d = new Date(lastDateInput);
        if (!isNaN(d.getTime())) {
          const day = d.getDate();
          const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
          const monthStr = months[d.getMonth()];
          const year = d.getFullYear();
          lastDateStr = `${day} ${monthStr} ${year}`;
        } else {
          lastDateStr = lastDateInput.trim();
        }
      }
    }

    const updatedList = noticesList.map(n => {
      if (n.id === id) {
        return {
          ...n,
          title,
          titleHi: titleHi?.trim() || undefined,
          type: category === 'testimonial' ? type : type.toUpperCase(),
          category,
          date: dateStr,
          publishDate: publishDateRaw,
          url: url?.trim() || undefined,
          lastDate: lastDateStr || undefined,
          imageUrl: imageUrl?.trim() || undefined,
        };
      }
      return n;
    });

    setNoticesList(sortNotices(updatedList));
    try { localStorage.removeItem(CACHE_KEY_NOTICES); } catch {}

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'edit-notice',
        data: {
          id,
          title,
          titleHi: titleHi?.trim() || undefined,
          type: category === 'testimonial' ? type : type.toUpperCase(),
          category,
          date: dateStr,
          publishDate: publishDateRaw,
          url: url?.trim() || undefined,
          lastDate: lastDateStr || undefined,
          imageUrl: imageUrl?.trim() || undefined,
        }
      })
    }).catch(err => console.error("Edit notice error:", err));
  };

  const addCategory = (name: string, logoUrl?: string, isPopular?: boolean, description?: string, countText?: string, nameHi?: string) => {
    const newId = name.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Math.random().toString(36).substring(2, 6);
    const newCategory: TestCategory = {
      id: newId,
      name,
      nameHi: nameHi ?? '',
      logoUrl,
      isPopular: isPopular ?? false,
      description: description ?? '',
      countText: countText ?? '',
      subCategories: []
    };
    const updated = [...examCatalog, newCategory];
    setExamCatalog(updated);
    try { localStorage.removeItem(CACHE_KEY_CATALOG); } catch {}

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add-category',
        data: { id: newId, name, nameHi: nameHi ?? '', logoUrl, isPopular, description, countText }
      })
    }).catch(err => console.error("Add category error:", err));
  };

  const deleteCategory = (categoryId: string) => {
    const updated = examCatalog.filter(c => c.id !== categoryId);
    setExamCatalog(updated);
    try { localStorage.removeItem(CACHE_KEY_CATALOG); } catch {}

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete-category',
        data: { categoryId }
      })
    }).catch(err => console.error("Delete category error:", err));
  };

  const editCategory = (categoryId: string, name: string, logoUrl?: string, isPopular?: boolean, description?: string, countText?: string, nameHi?: string) => {
    const updated = examCatalog.map(c => c.id === categoryId ? { ...c, name, nameHi: nameHi !== undefined ? nameHi : c.nameHi, logoUrl, isPopular, description, countText } : c);
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'edit-category',
        data: { categoryId, name, nameHi, logoUrl, isPopular, description, countText }
      })
    }).catch(err => console.error("Edit category error:", err));
  };

  const addSubCategory = (categoryId: string, name: string, nameHi?: string) => {
    const newId = name.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Math.random().toString(36).substring(2, 6);
    const defaultSubSubId = newId + '_series';
    const newSubSub: TestSubSubCategory = {
      id: defaultSubSubId,
      name: name + ' Series',
      nameHi: (nameHi ? nameHi + ' सीरीज' : ''),
      tests: []
    };
    const newSub: TestSubCategory = {
      id: newId,
      name,
      nameHi: nameHi ?? '',
      subSubCategories: [newSubSub],
      tests: []
    };
    const updated = examCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: [...c.subCategories, newSub]
        };
      }
      return c;
    });
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add-subcategory',
        data: { id: newId, categoryId, name, nameHi: nameHi ?? '' }
      })
    }).catch(err => console.error("Add subcategory error:", err));
  };

  const deleteSubCategory = (categoryId: string, subCategoryId: string) => {
    const updated = examCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: c.subCategories.filter(s => s.id !== subCategoryId)
        };
      }
      return c;
    });
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete-subcategory',
        data: { subCategoryId }
      })
    }).catch(err => console.error("Delete subcategory error:", err));
  };

  const editSubCategory = (categoryId: string, subCategoryId: string, name: string, nameHi?: string) => {
    const updated = examCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: c.subCategories.map(s => s.id === subCategoryId ? { ...s, name, nameHi: nameHi !== undefined ? nameHi : s.nameHi } : s)
        };
      }
      return c;
    });
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'edit-subcategory',
        data: { subCategoryId, name, nameHi }
      })
    }).catch(err => console.error("Edit subcategory error:", err));
  };

  const addSubSubCategory = (categoryId: string, subCategoryId: string, name: string, nameHi?: string) => {
    const newId = name.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Math.random().toString(36).substring(2, 6);
    const newSubSub: TestSubSubCategory = {
      id: newId,
      name,
      nameHi: nameHi ?? '',
      titleHi: nameHi ?? '',
      tests: []
    };
    const updated = examCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: c.subCategories.map(s => {
            if (s.id === subCategoryId) {
              return {
                ...s,
                subSubCategories: [...(s.subSubCategories || []), newSubSub]
              };
            }
            return s;
          })
        };
      }
      return c;
    });
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add-subsubcategory',
        data: { id: newId, subCategoryId, name, nameHi: nameHi ?? '' }
      })
    }).catch(err => console.error("Add sub-subcategory error:", err));
  };

  const deleteSubSubCategory = (categoryId: string, subCategoryId: string, subSubCategoryId: string) => {
    const updated = examCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: c.subCategories.map(s => {
            if (s.id === subCategoryId) {
              return {
                ...s,
                subSubCategories: (s.subSubCategories || []).filter(ss => ss.id !== subSubCategoryId)
              };
            }
            return s;
          })
        };
      }
      return c;
    });
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete-subsubcategory',
        data: { subSubCategoryId }
      })
    }).catch(err => console.error("Delete sub-subcategory error:", err));
  };

  const editSubSubCategory = (categoryId: string, subCategoryId: string, subSubCategoryId: string, name: string, nameHi?: string) => {
    const updated = examCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: c.subCategories.map(s => {
            if (s.id === subCategoryId) {
              return {
                ...s,
                subSubCategories: (s.subSubCategories || []).map(ss => ss.id === subSubCategoryId ? { ...ss, name, nameHi: nameHi !== undefined ? nameHi : ss.nameHi, titleHi: nameHi !== undefined ? nameHi : ss.titleHi } : ss)
              };
            }
            return s;
          })
        };
      }
      return c;
    });
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'edit-subsubcategory',
        data: { subSubCategoryId, name, nameHi }
      })
    }).catch(err => console.error("Edit sub-subcategory error:", err));
  };

  const addMockTest = (categoryId: string, subCategoryId: string, subSubCategoryId: string, test: Omit<MockTestItem, 'id'>) => {
    const newId = test.title.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Math.random().toString(36).substring(2, 6);
    const newTest: MockTestItem = {
      ...test,
      id: newId
    };
    setExamCatalog(prevCatalog => prevCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: c.subCategories.map(s => {
            if (s.id === subCategoryId) {
              return {
                ...s,
                subSubCategories: (s.subSubCategories || []).map(ss => {
                  if (ss.id === subSubCategoryId) {
                    return {
                      ...ss,
                      tests: [...ss.tests, newTest]
                    };
                  }
                  return ss;
                }),
                tests: [...(s.tests || []), newTest]
              };
            }
            return s;
          })
        };
      }
      return c;
    }));

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add-mocktest',
        data: {
          categoryId,
          subCategoryId,
          subSubCategoryId,
          id: newId,
          ...test,
          hasSectionalTiming: test.hasSectionalTiming ?? false,
          sectionalTimings: test.sectionalTimings ?? null,
          lockSectionOnSubmit: test.lockSectionOnSubmit ?? false
        }
      })
    }).catch(err => console.error("Add mocktest error:", err));
  };

  const deleteMockTest = (categoryId: string, subCategoryId: string, testId: string) => {
    const updated = examCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: c.subCategories.map(s => {
            if (s.id === subCategoryId) {
              return {
                ...s,
                subSubCategories: (s.subSubCategories || []).map(ss => {
                  return {
                    ...ss,
                    tests: ss.tests.filter(t => t.id !== testId)
                  };
                }),
                tests: (s.tests || []).filter(t => t.id !== testId)
              };
            }
            return s;
          })
        };
      }
      return c;
    });
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete-mocktest',
        data: { testId }
      })
    }).catch(err => console.error("Delete mocktest error:", err));
  };

  const editMockTestTitle = (
    categoryId: string,
    subCategoryId: string,
    subSubCategoryId: string,
    testId: string,
    title: string,
    stats?: {
      testbookTotalUsers?: number;
      testbookTopperScore?: number;
      testbookAverageScore?: number;
      testbookCutoffScore?: number;
      positiveMarks?: number;
      negativeMarks?: number;
      durationMinutes?: number;
      questionsCount?: number;
      maxMarks?: number;
      requiredTier?: 'None' | 'Testbook Pass' | 'Testbook Pass Pro';
      requiredTierName?: string;
      isPremium?: boolean;
      hasSectionalTiming?: boolean;
      sectionalTimings?: number[];
      lockSectionOnSubmit?: boolean;
    }
  ) => {
    const updated = examCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: c.subCategories.map(s => {
            if (s.id === subCategoryId) {
              return {
                ...s,
                subSubCategories: (s.subSubCategories || []).map(ss => {
                  if (ss.id === subSubCategoryId) {
                    return {
                      ...ss,
                      tests: ss.tests.map(t => t.id === testId ? { ...t, title, ...(stats || {}) } : t)
                    };
                  }
                  return ss;
                }),
                tests: (s.tests || []).map(t => t.id === testId ? { ...t, title, ...(stats || {}) } : t)
              };
            }
            return s;
          })
        };
      }
      return c;
    });
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'edit-mocktest-title',
        data: { testId, title, ...(stats || {}) }
      })
    }).catch(err => console.error("Edit mocktest title error:", err));
  };

  const reorderCategories = (orderedCategories: TestCategory[]) => {
    setExamCatalog(orderedCategories);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reorder-categories',
        data: {
          orderedIds: orderedCategories.map(c => c.id)
        }
      })
    }).catch(err => console.error("Reorder categories error:", err));
  };

  const reorderSubCategories = (categoryId: string, orderedSubCategories: TestSubCategory[]) => {
    const updated = examCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: orderedSubCategories
        };
      }
      return c;
    });
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reorder-subcategories',
        data: {
          orderedIds: orderedSubCategories.map(s => s.id)
        }
      })
    }).catch(err => console.error("Reorder subcategories error:", err));
  };

  const reorderSubSubCategories = (categoryId: string, subCategoryId: string, orderedSubSubCategories: TestSubSubCategory[]) => {
    const updated = examCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: c.subCategories.map(s => {
            if (s.id === subCategoryId) {
              return {
                ...s,
                subSubCategories: orderedSubSubCategories
              };
            }
            return s;
          })
        };
      }
      return c;
    });
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reorder-subsubcategories',
        data: {
          orderedIds: orderedSubSubCategories.map(ss => ss.id)
        }
      })
    }).catch(err => console.error("Reorder sub-subcategories error:", err));
  };

  const reorderMockTests = (categoryId: string, subCategoryId: string, subSubCategoryId: string, orderedTests: MockTestItem[]) => {
    const updated = examCatalog.map(c => {
      if (c.id === categoryId) {
        return {
          ...c,
          subCategories: c.subCategories.map(s => {
            if (s.id === subCategoryId) {
              return {
                ...s,
                subSubCategories: (s.subSubCategories || []).map(ss => {
                  if (ss.id === subSubCategoryId) {
                    return {
                      ...ss,
                      tests: orderedTests
                    };
                  }
                  return ss;
                }),
                tests: s.tests ? s.tests.map(t => {
                  const matchingNew = orderedTests.find(nt => nt.id === t.id);
                  return matchingNew || t;
                }).sort((a, b) => orderedTests.findIndex(ot => ot.id === a.id) - orderedTests.findIndex(ot => ot.id === b.id)) : []
              };
            }
            return s;
          })
        };
      }
      return c;
    });
    setExamCatalog(updated);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reorder-mocktests',
        data: {
          orderedIds: orderedTests.map(t => t.id)
        }
      })
    }).catch(err => console.error("Reorder mocktests error:", err));
  };

  const setLanguage = (lang: 'en' | 'hi') => {
    setLanguageState(lang);
    document.cookie = "tb_lang=" + lang + ";path=/;max-age=31536000";
  };
  const login = async (email: string, password?: string): Promise<{ success: boolean; user?: MockUser; error?: string }> => {
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login',
          data: { email, password }
        })
      });
      const data = await res.json();
      if (data.success && data.user) {
        setCurrentUser(data.user);
        syncUserCookieAndCache(data.user);
        document.cookie = "tb_user_id=" + data.user.id + ";path=/;max-age=31536000";
        return { success: true, user: data.user };
      }
      return { success: false, error: data.error || 'Login failed' };
    } catch (e: any) {
      console.error("Login API error:", e);
      return { success: false, error: e.message || 'Connection error' };
    }
  };

  const signup = async (
    name: string, 
    email: string, 
    mobile: string, 
    password?: string, 
    referralCodeInput?: string, 
    honeypot?: string, 
    turnstileToken?: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'signup',
          data: { name, email, mobile, password, referralCodeInput, honeypot, turnstileToken }
        })
      });
      const data = await res.json();
      if (data.success && data.user) {
        setCurrentUser(data.user);
        syncUserCookieAndCache(data.user);
        setUsersList(prev => [data.user, ...prev]);
        document.cookie = "tb_user_id=" + data.user.id + ";path=/;max-age=31536000";
        return { success: true };
      }
      return { success: false, error: data.error || 'Signup failed' };
    } catch (e: any) {
      console.error("Signup API error:", e);
      return { success: false, error: e.message || 'Connection error' };
    }
  };

  // accessToken: the Google token, which the server verifies with Google (the email alone is not trusted)
  const loginWithGoogle = async (email: string, name: string, profilePhoto?: string, accessToken?: string, referralCodeInput?: string): Promise<{ success: boolean; user?: MockUser; error?: string }> => {
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'google-auth',
          data: { email, name, profilePhoto, accessToken, referralCodeInput }
        })
      });
      const data = await res.json();
      if (data.success && data.user) {
        setCurrentUser(data.user);
        syncUserCookieAndCache(data.user);
        setUsersList(prev => {
          const exists = prev.some(u => u.id === data.user.id);
          return exists ? prev.map(u => u.id === data.user.id ? data.user : u) : [data.user, ...prev];
        });
        document.cookie = "tb_user_id=" + data.user.id + ";path=/;max-age=31536000";
        return { success: true, user: data.user };
      }
      return { success: false, error: data.error || 'Google sign-in failed' };
    } catch (e: any) {
      console.error("Google login API error:", e);
      return { success: false, error: e.message || 'Connection error' };
    }
  };

  const logout = () => {
    if (typeof window !== 'undefined') {
      try {
        Object.keys(sessionStorage).forEach((key) => {
          if (key.startsWith('locker_unlocked_')) {
            sessionStorage.removeItem(key);
          }
        });
      } catch (e) {
        console.error('Error clearing locker session keys on logout:', e);
      }
    }
    setCurrentUser(null);
    syncUserCookieAndCache(null);
    document.cookie = "tb_user_id=;path=/;max-age=0";
    // End the login session on the server (removes the HttpOnly login cookie)
    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' })
    }).catch(() => {});
  };

  const updateProfile = (name: string, email: string, mobile: string) => {
    if (!currentUser) return;

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();
    const trimmedMobile = mobile.trim();

    const updatedUser = { ...currentUser, name: trimmedName, email: trimmedEmail, mobile: trimmedMobile };
    setCurrentUser(updatedUser);
    syncUserCookieAndCache(updatedUser);

    const updatedList = usersList.map(u => u.id === currentUser.id ? updatedUser : u);
    setUsersList(updatedList);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update-profile',
        data: { userId: currentUser.id, name: trimmedName, email: trimmedEmail, mobile: trimmedMobile }
      })
    }).catch(err => console.error("Update profile API error:", err));
  };

  // Marks the welcome tour as finished (or skipped) for the logged-in user, locally and in the DB
  const completeTour = (tour: 'welcome' | 'notices' | 'tests' | 'typing' | 'locker' | 'profile' | 'planner' | 'friends' = 'welcome') => {
    if (!currentUser) return;
    const field = tour === 'notices' ? 'noticesTourCompletedAt' : tour === 'tests' ? 'testsTourCompletedAt' : tour === 'typing' ? 'typingTourCompletedAt' : tour === 'locker' ? 'lockerTourCompletedAt' : tour === 'profile' ? 'profileTourCompletedAt'
      : tour === 'planner' ? 'plannerTourCompletedAt' : tour === 'friends' ? 'friendsTourCompletedAt' : 'tourCompletedAt';
    if (currentUser[field]) return;
    const updatedUser = { ...currentUser, [field]: new Date().toISOString() };
    setCurrentUser(updatedUser);
    syncUserCookieAndCache(updatedUser);
    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'complete-tour', data: { userId: currentUser.id, tour } })
    }).catch(err => console.error('Save tour status error:', err));
  };

  const saveTargetExams = async (examIds: string[]): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) return { success: false, error: 'Please log in first' };
    const exams = cleanTargetExamIds(examIds);
    const previous = currentUser.targetExams;
    const updatedUser = { ...currentUser, targetExams: exams };
    setCurrentUser(updatedUser);
    syncUserCookieAndCache(updatedUser);
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'set-target-exams', data: { userId: currentUser.id, exams } })
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) throw new Error(json.error || 'Could not save your exams');
      return { success: true };
    } catch (err: any) {
      // A skipped pop-up stays skipped on this device; a real choice is put back so it can be retried
      if (exams.length) {
        setCurrentUser(prev => (prev ? { ...prev, targetExams: previous } : prev));
      }
      return { success: false, error: err?.message || 'Could not save your exams' };
    }
  };

  const updateTrackedJobs = (trackedJobs: TrackedJob[]) => {
    if (!currentUser) return;

    const updatedUser = { ...currentUser, trackedJobs };
    setCurrentUser(updatedUser);
    syncUserCookieAndCache(updatedUser);

    const updatedList = usersList.map(u => u.id === currentUser.id ? updatedUser : u);
    setUsersList(updatedList);

    // Sync to database only for cross-device access
    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update-tracked-jobs',
        data: { userId: currentUser.id, trackedJobs }
      })
    }).catch(err => console.error("Sync tracked jobs to DB error:", err));
  };

  // The server checks the current password (the browser never holds it)
  const updatePassword = async (oldPass: string, newPass: string): Promise<{ success: boolean; error?: string }> => {
    if (!currentUser) return { success: false, error: 'Not logged in' };
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update-password',
          data: { userId: currentUser.id, oldPass, newPass }
        })
      });
      const data = await res.json();
      return data.success ? { success: true } : { success: false, error: data.error };
    } catch (err: any) {
      console.error("Update password API error:", err);
      return { success: false, error: err?.message || 'Connection error' };
    }
  };

  const addAttempt = (
    testId: string,
    title: string,
    score: number,
    maxScore: number,
    accuracy: number,
    durationSeconds: number,
    violations: number,
    responses?: Record<string, { selectedOptionIndex: number | null; numericValue?: string | null; elapsedSeconds: number; answeredAt?: number; }>,
    extra?: { lang1?: string; lang2?: string }
  ) => {
    if (!currentUser) return;

    const newRecord: MockTestRecord = {
      id: 'ts_' + Math.random().toString(36).substring(2, 9),
      testId,
      title,
      score,
      maxScore,
      accuracy,
      durationSeconds,
      status: 'COMPLETED',
      violations,
      date: new Date().toISOString().split('T')[0],
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      responses
    };

    const filteredSessions = currentUser.testSessions.filter(
      s => !(s.testId === testId && s.status === 'ONGOING')
    );
    const otherSessions = filteredSessions.filter(s => s.testId !== testId);
    const thisTestSessions = filteredSessions.filter(s => s.testId === testId);
    const prunedThisTestSessions = [newRecord, ...thisTestSessions].slice(0, 3);
    const updatedSessions = [...prunedThisTestSessions, ...otherSessions];
    const updatedUser = { ...currentUser, testSessions: updatedSessions };
    setCurrentUser(updatedUser);
    try { localStorage.setItem(CACHE_KEY_USER, JSON.stringify(updatedUser)); } catch {}

    const updatedList = usersList.map(u => u.id === currentUser.id ? updatedUser : u);
    setUsersList(updatedList);

    const isMobileView = typeof window !== 'undefined' && window.innerWidth <= 768;
    const source = isMobileView ? 'mobile_web' : 'web';

    // The server scores the attempt with its own answer key; its result replaces the
    // provisional one shown here. Pages wait for this (waitForAttemptSave) before analysis.
    pendingAttemptRef.current = fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add-attempt',
        data: {
          userId: currentUser.id,
          testId,
          title,
          score,
          maxScore,
          accuracy,
          durationSeconds,
          violations,
          responses,
          source,
          ...(extra || {}),
        }
      })
    })
      .then(res => res.json())
      .then(resData => {
        if (resData.success) {
          if (resData.result) {
            const r = resData.result;
            setCurrentUser(prev => prev ? {
              ...prev,
              testSessions: prev.testSessions.map(s => s.id === newRecord.id
                ? { ...s, id: resData.sessionId || s.id, score: r.score, maxScore: r.maxScore ?? s.maxScore, accuracy: r.accuracy }
                : s),
            } : prev);
          }
          if (resData.coins !== undefined) {
            setCurrentUser(prev => prev ? {
              ...prev,
              coins: resData.coins,
              referralCoinsCredited: resData.referralCoinsCredited
            } : null);
          }
          refreshUserSessions(currentUser.id);
        }
      })
      .catch(err => console.error("Add attempt API error:", err));
  };

  const pendingAttemptRef = React.useRef<Promise<unknown> | null>(null);
  const waitForAttemptSave = async () => {
    const pending = pendingAttemptRef.current;
    if (!pending) return;
    await Promise.race([pending.catch(() => {}), new Promise(r => setTimeout(r, 10000))]);
  };

  const saveOngoingSession = (
    testId: string,
    title: string,
    timeRemaining: number,
    violations: number,
    responses: any,
    currentSectionIndex?: number,
    currentQuestionIndex?: number,
    // localOnly: only update this tab's copy (the web exam page saves to the server itself,
    // through save-exam-progress)
    options?: { localOnly?: boolean }
  ) => {
    if (!currentUser) return;

    const existingIndex = currentUser.testSessions.findIndex(
      s => s.testId === testId && s.status === 'ONGOING'
    );

    const record: MockTestRecord = {
      id: existingIndex >= 0 ? currentUser.testSessions[existingIndex].id : 'ts_' + Math.random().toString(36).substring(2, 9),
      testId,
      title,
      score: 0,
      maxScore: 0,
      accuracy: 0,
      durationSeconds: 0,
      status: 'ONGOING',
      violations,
      date: new Date().toISOString().split('T')[0],
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      responses,
      timeRemaining,
      currentSectionIndex,
      currentQuestionIndex
    };

    let updatedSessions = [...currentUser.testSessions];
    if (existingIndex >= 0) {
      updatedSessions[existingIndex] = record;
    } else {
      updatedSessions = [record, ...updatedSessions];
    }

    const updatedUser = { ...currentUser, testSessions: updatedSessions };
    setCurrentUser(updatedUser);

    const updatedList = usersList.map(u => u.id === currentUser.id ? updatedUser : u);
    setUsersList(updatedList);

    if (options?.localOnly) return;

    const isMobileView = typeof window !== 'undefined' && window.innerWidth <= 768;
    const source = isMobileView ? 'mobile_web' : 'web';

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save-ongoing-session',
        data: {
          userId: currentUser.id,
          testId,
          title,
          timeRemaining,
          violations,
          responses,
          currentSectionIndex,
          currentQuestionIndex,
          source
        }
      })
    }).catch(err => console.error("Save ongoing session error:", err));
  };

  // Resolves once the server copy is deleted, so the exam page opened next can't load it
  const clearOngoingSession = (testId: string): Promise<void> => {
    // Reset: also drop this browser's saved progress, or the test would resume from it
    clearLocalProgress(testId, currentUser?.id);
    if (!currentUser) return Promise.resolve();
    const updatedSessions = currentUser.testSessions.filter(
      s => !(s.testId === testId && s.status === 'ONGOING')
    );
    const updatedUser = { ...currentUser, testSessions: updatedSessions };
    setCurrentUser(updatedUser);

    const updatedList = usersList.map(u => u.id === currentUser.id ? updatedUser : u);
    setUsersList(updatedList);

    return fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'clear-ongoing-session',
        data: { userId: currentUser.id, testId }
      })
    }).then(() => undefined).catch(err => console.error("Clear ongoing session error:", err));
  };

  // Keep the saved copy of the user in step with bookmark changes, so a page opened
  // without internet (Windows app) shows the latest bookmarks
  const cachedBookmarks = currentUser?.bookmarkedQuestions;
  useEffect(() => {
    if (!currentUser?.id || !cachedBookmarks) return;
    try {
      const raw = localStorage.getItem(CACHE_KEY_USER);
      const saved = raw ? JSON.parse(raw) : null;
      if (saved?.id === currentUser.id) localStorage.setItem(CACHE_KEY_USER, JSON.stringify({ ...saved, bookmarkedQuestions: cachedBookmarks }));
    } catch { /* storage full */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cachedBookmarks]);

  // Bookmarks made offline in the Windows app were uploaded: show the account's list
  useEffect(() => {
    const onUploaded = (e: Event) => {
      const list = (e as CustomEvent<{ testId: string; questionId: string }[]>).detail;
      if (Array.isArray(list)) setCurrentUser(prev => (prev ? { ...prev, bookmarkedQuestions: list } : prev));
    };
    window.addEventListener(ACCOUNT_BOOKMARKS, onUploaded);
    return () => window.removeEventListener(ACCOUNT_BOOKMARKS, onUploaded);
  }, []);

  const toggleBookmark = (testId: string, questionId: string) => {
    if (!currentUser) return;
    const userId = currentUser.id;
    const isSame = (b: { testId: string; questionId: string }) => b.testId === testId && b.questionId === questionId;
    const bookmarked = !(currentUser.bookmarkedQuestions || []).some(isSame);

    // Apply one change on top of the latest list (functional updates, so quick clicks don't overwrite each other)
    const apply = (list: { testId: string; questionId: string }[] | undefined, add: boolean) => {
      const rest = (list || []).filter(b => !isSame(b));
      return add ? [...rest, { testId, questionId }] : rest;
    };
    const setBookmarks = (fn: (list: { testId: string; questionId: string }[] | undefined) => { testId: string; questionId: string }[]) => {
      setCurrentUser(prev => (prev && prev.id === userId ? { ...prev, bookmarkedQuestions: fn(prev.bookmarkedQuestions) } : prev));
      setUsersList(prev => prev.map(u => (u.id === userId ? { ...u, bookmarkedQuestions: fn(u.bookmarkedQuestions) } : u)));
    };

    setBookmarks(list => apply(list, bookmarked));
    // Windows app: download this question for the offline Bookmarks page right away
    bookmarkChanged(userId, testId, questionId, bookmarked);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle-bookmark',
        data: { userId, testId, questionId, bookmarked }
      })
    })
      .then(res => res.json())
      .then(result => {
        if (!result?.success) throw new Error(result?.error || 'Bookmark not saved');
      })
      .catch(err => {
        // No internet in the Windows app: keep the bookmark and send it when back online
        const noInternet = isDesktopApp() && (err instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine));
        bookmarkNotSaved(userId, testId, questionId, bookmarked, noInternet);
        if (noInternet) return;
        console.error("Toggle bookmark error:", err);
        // Not saved on the server: undo the change on screen
        setBookmarks(list => apply(list, !bookmarked));
      });
  };

  const resetAttempt = (userId: string, sessionId: string) => {
    const updatedList = usersList.map(u => {
      if (u.id === userId) {
        const cleanedSessions = (u.testSessions || []).filter(s => s.id !== sessionId);
        const updatedU = { ...u, testSessions: cleanedSessions };
        return updatedU;
      }
      return u;
    });

    if (currentUser && currentUser.id === userId) {
      const currentCleaned = (currentUser.testSessions || []).filter(s => s.id !== sessionId);
      setCurrentUser({
        ...currentUser,
        testSessions: currentCleaned
      });
    }

    setUsersList(updatedList);

    fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'reset-attempt',
        data: { userId, sessionId }
      })
    }).catch(err => console.error("Reset attempt API error:", err));
  };

  const saveUserProfileByAdmin = (
    userId: string,
    name: string,
    email: string,
    mobile: string,
    referralCode: string,
    referredBy: string | null,
    referralsCount: number,
    role: MockUser['role'],
    tier: MockUser['subscriptionTier'],
    purchasedAt: string | null,
    expiry: string | null,
    password?: string,
    isBlocked?: boolean,
    coins?: number,
    adminConfirmPassword?: string
  ) => {
    const updatedList = usersList.map(u => {
      if (u.id === userId) {
        const updatedU = {
          ...u,
          name,
          email,
          mobile,
          referralCode,
          referredBy,
          referralsCount,
          role,
          subscriptionTier: tier,
          subscriptionPurchasedAt: purchasedAt,
          subscriptionExpiresAt: expiry,
          isBlocked: isBlocked ?? u.isBlocked ?? false,
          coins: coins !== undefined ? coins : u.coins ?? 0
        };
        return updatedU;
      }
      return u;
    });

    if (currentUser && currentUser.id === userId) {
      const updatedSelf: MockUser = {
        ...currentUser,
        name,
        email,
        mobile,
        referralCode,
        referredBy,
        referralsCount,
        role,
        subscriptionTier: tier,
        subscriptionPurchasedAt: purchasedAt,
        subscriptionExpiresAt: expiry,
        isBlocked: isBlocked ?? currentUser.isBlocked ?? false,
        coins: coins !== undefined ? coins : currentUser.coins ?? 0,
        testSessions: currentUser.testSessions || []
      };
      setCurrentUser(updatedSelf);
      syncUserCookieAndCache(updatedSelf);
    }

    return fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save-profile-admin',
        data: {
          userId,
          name,
          email,
          mobile,
          referralCode,
          referredBy,
          referralsCount,
          role,
          tier,
          purchasedAt,
          expiry,
          password,
          isBlocked,
          coins,
          adminConfirmPassword
        }
      })
    })
    .then(res => res.json())
    .then(resData => {
      if (resData.success) {
        setUsersList(updatedList);
        fetchAdminData();
      }
      return resData;
    })
    .catch(err => {
      console.error("Save profile admin error:", err);
      return { success: false, error: err.message };
    });
  };

  const claimPassPro = async (userId: string, tier = 'Testbook Pass Pro', coins?: number, expiry?: string) => {
    const purchasedAt = new Date().toISOString().split('T')[0];
    const expiryDate = new Date();
    expiryDate.setFullYear(expiryDate.getFullYear() + 1);
    const defaultExpiry = expiryDate.toISOString().split('T')[0];
    const finalExpiry = expiry || defaultExpiry;

    const updatedList = usersList.map(u => {
      if (u.id === userId) {
        return {
          ...u,
          subscriptionTier: tier as MockUser['subscriptionTier'],
          subscriptionPurchasedAt: purchasedAt,
          subscriptionExpiresAt: finalExpiry,
          coins: coins !== undefined ? coins : u.coins ?? 0,
        };
      }
      return u;
    });

    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'claim-pass-pro',
          data: {
            userId,
            tier,
            coins,
            expiry: finalExpiry,
            sessionId: currentUser?.currentSessionId
          }
        })
      });
      const resData = await res.json();
      if (resData.success) {
        setUsersList(updatedList);
        if (currentUser && currentUser.id === userId) {
          const updatedCurrentUser: MockUser = {
            ...currentUser,
            subscriptionTier: tier as MockUser['subscriptionTier'],
            subscriptionPurchasedAt: purchasedAt,
            subscriptionExpiresAt: finalExpiry,
            coins: coins !== undefined ? coins : currentUser.coins ?? 0,
          };
          setCurrentUser(updatedCurrentUser);
          syncUserCookieAndCache(updatedCurrentUser);
        }
      } else {
        console.error("Claim pass pro API returned error:", resData.error);
      }
      return resData;
    } catch (err: any) {
      console.error("Claim pass pro error:", err);
      return { success: false, error: err.message || 'Claim failed' };
    }
  };

  // Merge lazily-loaded sessions into a user entry in usersList (no API call)
  const mergeUserSessions = (userId: string, sessions: MockUser['testSessions']) => {
    setUsersList(prev => prev.map(u =>
      u.id === userId ? { ...u, testSessions: sessions } : u
    ));
  };

  const reportQuestion = async (
    questionId: string,
    message: string,
    questionText?: string,
    mockTestId?: string,
    mockTestTitle?: string,
    details?: ReportDetails
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'report-question',
          data: {
            questionId,
            message,
            questionText,
            mockTestId,
            mockTestTitle,
            ...(details || {}),
          },
        }),
      });
      const data = await res.json();
      if (data.success && data.reported) {
        setReportedQuestionsList(prev => [data.reported, ...prev.filter(r => r.id !== data.reported.id)]);
        return { success: true };
      }
      return { success: false, error: data.error || 'Failed to submit report' };
    } catch (e: any) {
      console.error("Report question API error:", e);
      return { success: false, error: e.message || 'Connection error' };
    }
  };

  const deleteReportedQuestion = async (
    id: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete-reported-question',
          data: { id }
        })
      });
      const data = await res.json();
      if (data.success) {
        setReportedQuestionsList(prev => prev.filter(rq => rq.id !== id));
        return { success: true };
      }
      return { success: false, error: data.error || 'Failed to delete reported question log' };
    } catch (e: any) {
      console.error("Delete reported question log error:", e);
      return { success: false, error: e.message || 'Connection error' };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        usersList,
        theme,
        toggleTheme,
        login,
        signup,
        loginWithGoogle,
        logout,
        updateProfile,
        updatePassword,
        updateTrackedJobs,
        completeTour,
        saveTargetExams,
        addAttempt,
        waitForAttemptSave,
        toggleBookmark,
        resetAttempt,
        saveOngoingSession,
        clearOngoingSession,
        noticesList,
        addNotice,
        editNotice,
        deleteNotice,
        language,
        setLanguage,
        saveUserProfileByAdmin,
        claimPassPro,
        examCatalog,
        addCategory,
        editCategory,
        deleteCategory,
        addSubCategory,
        editSubCategory,
        deleteSubCategory,
        addSubSubCategory,
        editSubSubCategory,
        deleteSubSubCategory,
        addMockTest,
        editMockTestTitle,
        deleteMockTest,
        reorderCategories,
        reorderSubCategories,
        reorderSubSubCategories,
        reorderMockTests,
        reportedQuestionsList,
        reportQuestion,
        deleteReportedQuestion,
        mergeUserSessions,
        refreshCatalog,
        refreshUsersList: fetchAdminData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
