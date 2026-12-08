import type { ExamAccount } from "@/features/auth/accounts";
import type { AttemptRecord, ExamSet, ExamSkill } from "./examTypes";

export const STORAGE_EXAMS_KEY = "portfolio_exam_prep_uploaded_v1";
export const STORAGE_ATTEMPTS_KEY = "portfolio_exam_prep_attempts_v1";
export const MAX_STORED_ATTEMPTS = 2000;

export function loadUploadedExams(): ExamSet[] {
  try {
    const raw = localStorage.getItem(STORAGE_EXAMS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExamSet[]) : [];
  } catch {
    return [];
  }
}

export function loadAttempts(): AttemptRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AttemptRecord[]) : [];
  } catch {
    return [];
  }
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDuration(seconds: number | undefined): string {
  if (seconds === undefined || seconds < 0) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function getScoreTier(pct: number | null): "empty" | "low" | "mid" | "high" {
  if (pct === null) return "empty";
  if (pct >= 80) return "high";
  if (pct >= 60) return "mid";
  return "low";
}

export interface PartScoreCell {
  partId: string;
  partNumber: 1 | 2 | 3 | 4;
  score: number;
  total: number;
  pct: number;
  mode: "practice" | "exam";
  durationSeconds?: number;
  timestamp: string;
}

export interface FullExamResult {
  id: string;
  username: string;
  displayName: string;
  examId: string;
  examTitle: string;
  skill: ExamSkill;
  roundNumber: number;
  status: "completed" | "in_progress";
  completedPartsCount: number;
  totalPartsCount: number;
  parts: (PartScoreCell | null)[];
  totalScore: number;
  totalQuestions: number;
  answeredQuestionsTotal: number;
  pct: number;
  totalDurationSeconds?: number;
  timedPartsCount: number;
  modeSummary: "exam" | "practice" | "mixed";
  startedAt: string;
  completedAt: string;
}

function summarizeRound(
  usernameKey: string,
  displayName: string,
  exam: ExamSet,
  roundMap: Map<string, AttemptRecord>,
  roundNumber: number,
  status: "completed" | "in_progress"
): FullExamResult {
  const parts: (PartScoreCell | null)[] = [];
  let totalScore = 0;
  let answeredQuestionsTotal = 0;
  let totalQuestions = 0;
  let durationSum = 0;
  let timedPartsCount = 0;
  let examModeCount = 0;
  let practiceModeCount = 0;
  let startedAt = "";
  let completedAt = "";
  let minMs = Number.POSITIVE_INFINITY;
  let maxMs = Number.NEGATIVE_INFINITY;

  for (const part of exam.parts) {
    totalQuestions += part.questions.length;
    const att = roundMap.get(part.id);
    if (!att) {
      parts.push(null);
      continue;
    }

    const cellPct = att.total > 0 ? Math.round((att.score / att.total) * 100) : 0;
    const mode = att.mode === "practice" ? "practice" : "exam";
    parts.push({
      partId: part.id,
      partNumber: part.partNumber,
      score: att.score,
      total: att.total,
      pct: cellPct,
      mode,
      durationSeconds: att.durationSeconds,
      timestamp: att.timestamp,
    });

    totalScore += att.score;
    answeredQuestionsTotal += att.total;

    if (typeof att.durationSeconds === "number" && att.durationSeconds >= 0) {
      durationSum += att.durationSeconds;
      timedPartsCount += 1;
    }

    if (mode === "exam") examModeCount += 1;
    else practiceModeCount += 1;

    const ms = new Date(att.timestamp).getTime();
    if (!Number.isNaN(ms)) {
      if (ms < minMs) {
        minMs = ms;
        startedAt = att.timestamp;
      }
      if (ms > maxMs) {
        maxMs = ms;
        completedAt = att.timestamp;
      }
    } else {
      if (!startedAt) startedAt = att.timestamp;
      completedAt = att.timestamp;
    }
  }

  const modeSummary: "exam" | "practice" | "mixed" =
    examModeCount > 0 && practiceModeCount > 0
      ? "mixed"
      : practiceModeCount > 0
        ? "practice"
        : "exam";

  const denominator =
    status === "completed" ? answeredQuestionsTotal || totalQuestions : answeredQuestionsTotal;
  const pct = denominator > 0 ? Math.round((totalScore / denominator) * 100) : 0;

  return {
    id: `${usernameKey}::${exam.id}::${status}::r${roundNumber}`,
    username: usernameKey,
    displayName,
    examId: exam.id,
    examTitle: exam.title,
    skill: exam.skill,
    roundNumber,
    status,
    completedPartsCount: roundMap.size,
    totalPartsCount: exam.parts.length,
    parts,
    totalScore,
    totalQuestions: status === "completed" ? answeredQuestionsTotal || totalQuestions : totalQuestions,
    answeredQuestionsTotal,
    pct,
    totalDurationSeconds: timedPartsCount > 0 ? durationSum : undefined,
    timedPartsCount,
    modeSummary,
    startedAt: startedAt || completedAt,
    completedAt,
  };
}

/**
 * Replays each student's attempts in chronological order per exam and emits a
 * FullExamResult every time all 4 parts (Part 1 -> Part 4) are completed.
 */
export function buildFullExamResults(
  attempts: AttemptRecord[],
  exams: ExamSet[],
  accounts: ExamAccount[]
): { completed: FullExamResult[]; inProgress: FullExamResult[] } {
  const examMap = new Map<string, ExamSet>();
  for (const exam of exams) {
    examMap.set(exam.id, exam);
  }

  const accountDisplayMap = new Map<string, string>();
  for (const acc of accounts) {
    accountDisplayMap.set(acc.username.trim().toLowerCase(), acc.displayName);
  }

  // Group attempts by (username, examId)
  const grouped = new Map<string, AttemptRecord[]>();
  for (const att of attempts) {
    if (!examMap.has(att.examId)) continue;
    const rawUser = att.username?.trim().toLowerCase() || "guest";
    const key = `${rawUser}::${att.examId}`;
    const bucket = grouped.get(key);
    if (bucket) {
      bucket.push(att);
    } else {
      grouped.set(key, [att]);
    }
  }

  const completed: FullExamResult[] = [];
  const inProgress: FullExamResult[] = [];

  for (const [key, list] of grouped.entries()) {
    const [usernameKey, examId] = key.split("::");
    const exam = examMap.get(examId);
    if (!exam || exam.parts.length === 0) continue;

    const displayName =
      usernameKey === "guest"
        ? "Khách / Trước đăng nhập"
        : accountDisplayMap.get(usernameKey) || usernameKey;

    const validPartIds = new Set(exam.parts.map((p) => p.id));

    const chronological = [...list].sort((a, b) => {
      const ta = new Date(a.timestamp).getTime();
      const tb = new Date(b.timestamp).getTime();
      if (Number.isNaN(ta) || Number.isNaN(tb)) return 0;
      return ta - tb;
    });

    const roundMap = new Map<string, AttemptRecord>();
    let roundNumber = 1;
    let activeGroupId: string | undefined;

    for (const att of chronological) {
      if (!validPartIds.has(att.partId)) continue;

      if (att.submissionGroupId && att.submissionGroupId !== activeGroupId) {
        // Start a clean batch for a full-exam "Nộp bài" submission so prior partial practice checks don't mix in
        roundMap.clear();
        activeGroupId = att.submissionGroupId;
      } else if (!att.submissionGroupId && activeGroupId) {
        roundMap.clear();
        activeGroupId = undefined;
      }

      roundMap.set(att.partId, att);

      if (roundMap.size === exam.parts.length) {
        completed.push(
          summarizeRound(
            usernameKey,
            displayName,
            exam,
            roundMap,
            roundNumber,
            "completed"
          )
        );
        roundNumber += 1;
        roundMap.clear();
        activeGroupId = undefined;
      }
    }

    if (roundMap.size > 0) {
      inProgress.push(
        summarizeRound(
          usernameKey,
          displayName,
          exam,
          roundMap,
          roundNumber,
          "in_progress"
        )
      );
    }
  }

  const sortByNewest = (a: FullExamResult, b: FullExamResult) => {
    const ta = new Date(a.completedAt).getTime();
    const tb = new Date(b.completedAt).getTime();
    return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
  };

  completed.sort(sortByNewest);
  inProgress.sort(sortByNewest);

  return { completed, inProgress };
}

/**
 * Returns a map of partId -> AttemptRecord for the user's current unfinished
 * round of the specified exam (used to show checkmarks on Part 1..4 tabs).
 */
export function getCurrentRoundPartProgress(
  attempts: AttemptRecord[],
  exam: ExamSet | undefined,
  username: string | undefined
): Map<string, AttemptRecord> {
  const result = new Map<string, AttemptRecord>();
  if (!exam || exam.parts.length === 0) return result;

  const targetUser = username?.trim().toLowerCase() || "guest";
  const validPartIds = new Set(exam.parts.map((p) => p.id));

  const chronological = attempts
    .filter(
      (att) =>
        att.examId === exam.id &&
        validPartIds.has(att.partId) &&
        (att.username?.trim().toLowerCase() || "guest") === targetUser
    )
    .sort((a, b) => {
      const ta = new Date(a.timestamp).getTime();
      const tb = new Date(b.timestamp).getTime();
      return (Number.isNaN(ta) ? 0 : ta) - (Number.isNaN(tb) ? 0 : tb);
    });

  for (const att of chronological) {
    result.set(att.partId, att);
    if (result.size === exam.parts.length) {
      result.clear();
    }
  }

  return result;
}
