import { isFillAnswerCorrect } from "@/pages/publications/examParser";
import type {
  ExamPart,
  ExamQuestion,
  ExamSet,
  ExamSkill,
  McqOption,
} from "@/pages/publications/examTypes";

export interface MockExamSection {
  sectionKey: string;
  skill: ExamSkill;
  sourceExamId: string;
  sourceExamTitle: string;
  part: ExamPart;
  startNumber: number;
  endNumber: number;
}

export interface MockExamSession {
  pairLabel: string;
  listeningExam: ExamSet;
  readingExam: ExamSet;
  sections: MockExamSection[];
  totalQuestions: number;
  shuffled: boolean;
}

export interface MockExamPair {
  id: string;
  label: string;
  listeningExam: ExamSet;
  readingExam: ExamSet;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function indexToLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

function resolveCorrectOptionIndex(question: ExamQuestion, options: McqOption[]): number {
  if (question.correctLabel) {
    const target = question.correctLabel.trim().toLowerCase();
    const byLabel = options.findIndex((opt) => opt.label.trim().toLowerCase() === target);
    if (byLabel >= 0) return byLabel;
  }
  if (
    question.correctIndex !== undefined &&
    question.correctIndex >= 0 &&
    question.correctIndex < options.length
  ) {
    return question.correctIndex;
  }
  return -1;
}

function shuffleMcqQuestion(question: ExamQuestion): ExamQuestion {
  if (!question.options || question.options.length <= 1) {
    return { ...question };
  }

  const origCorrectIdx = resolveCorrectOptionIndex(question, question.options);
  const tagged = question.options.map((opt, idx) => ({
    text: opt.text,
    isCorrect: idx === origCorrectIdx,
  }));

  const shuffled = shuffleArray(tagged);
  const nextOptions: McqOption[] = shuffled.map((item, idx) => ({
    label: indexToLetter(idx),
    text: item.text,
  }));
  const nextCorrectIndex = shuffled.findIndex((item) => item.isCorrect);

  return {
    ...question,
    options: nextOptions,
    correctIndex: nextCorrectIndex >= 0 ? nextCorrectIndex : question.correctIndex,
    correctLabel:
      nextCorrectIndex >= 0 ? indexToLetter(nextCorrectIndex) : question.correctLabel,
  };
}

function shuffleGapMatchPart(part: ExamPart): ExamPart {
  const sentences = part.gapSentences;
  if (!sentences || sentences.length <= 1) {
    return {
      ...part,
      questions: part.questions.map((q) => ({ ...q })),
    };
  }

  const tagged = sentences.map((item) => ({
    origLabel: item.label.trim().toUpperCase(),
    text: item.text,
  }));
  const shuffled = shuffleArray(tagged);

  const oldToNewLabel = new Map<string, string>();
  const newLabelToIndex = new Map<string, number>();
  const nextGapSentences: McqOption[] = shuffled.map((item, idx) => {
    const newLabel = indexToLetter(idx);
    oldToNewLabel.set(item.origLabel, newLabel);
    newLabelToIndex.set(newLabel, idx);
    return {
      label: newLabel,
      text: item.text,
    };
  });

  const nextQuestions: ExamQuestion[] = part.questions.map((q) => {
    let origLabel = q.correctLabel?.trim().toUpperCase();
    if (!origLabel && q.correctIndex !== undefined && sentences[q.correctIndex]) {
      origLabel = sentences[q.correctIndex].label.trim().toUpperCase();
    }

    const mappedLabel = origLabel ? oldToNewLabel.get(origLabel) : undefined;
    const mappedIndex = mappedLabel ? newLabelToIndex.get(mappedLabel) : undefined;

    return {
      ...q,
      correctLabel: mappedLabel ?? q.correctLabel,
      correctIndex: mappedIndex ?? q.correctIndex,
    };
  });

  return {
    ...part,
    gapSentences: nextGapSentences,
    questions: nextQuestions,
  };
}

/**
 * Shuffles answer choices for choice-based parts while keeping Part 1-4 content,
 * question order, passages, and text-match (A-D) image references unchanged.
 */
export function preparePartForMockExam(part: ExamPart, shuffleAnswers: boolean): ExamPart {
  if (!shuffleAnswers) {
    return {
      ...part,
      gapSentences: part.gapSentences ? part.gapSentences.map((g) => ({ ...g })) : undefined,
      questions: part.questions.map((q) => ({
        ...q,
        options: q.options ? q.options.map((o) => ({ ...o })) : undefined,
      })),
    };
  }

  if (part.format === "mcq") {
    return {
      ...part,
      questions: part.questions.map(shuffleMcqQuestion),
    };
  }

  if (part.format === "gap-match") {
    return shuffleGapMatchPart(part);
  }

  // `text-match` (Reading Part 3) labels A-D match the printed passage image, and `fill` has no options.
  return {
    ...part,
    questions: part.questions.map((q) => ({
      ...q,
      options: q.options ? q.options.map((o) => ({ ...o })) : undefined,
    })),
  };
}

/**
 * Builds a combined Listening + Reading mock exam session with continuous
 * global question numbering (1..N) across all 8 parts.
 */
export function buildMockExamSession(
  listeningExam: ExamSet,
  readingExam: ExamSet,
  pairLabel: string,
  shuffleAnswers = true
): MockExamSession {
  const sections: MockExamSection[] = [];
  let runningNumber = 1;

  const appendExamParts = (exam: ExamSet) => {
    for (const rawPart of exam.parts) {
      const prepared = preparePartForMockExam(rawPart, shuffleAnswers);
      const startNumber = runningNumber;
      const numberedQuestions = prepared.questions.map((q) => {
        const numbered = { ...q, number: runningNumber };
        runningNumber += 1;
        return numbered;
      });
      const endNumber = Math.max(startNumber, runningNumber - 1);

      sections.push({
        sectionKey: `${exam.skill}::${prepared.id}`,
        skill: exam.skill,
        sourceExamId: exam.id,
        sourceExamTitle: exam.title,
        part: {
          ...prepared,
          questions: numberedQuestions,
        },
        startNumber,
        endNumber,
      });
    }
  };

  appendExamParts(listeningExam);
  appendExamParts(readingExam);

  return {
    pairLabel,
    listeningExam,
    readingExam,
    sections,
    totalQuestions: runningNumber - 1,
    shuffled: shuffleAnswers,
  };
}

function extractTestSuffix(exam: ExamSet): string | null {
  const match = exam.id.match(/test-(\d+)$/i) || exam.title.match(/test\s*(\d+)/i);
  return match ? match[1] : null;
}

/**
 * Pairs matching Listening and Reading exam sets (Test 1, Test 2, Test 3, Test 6, Test 7, ...).
 */
export function getMockExamPairs(exams: ExamSet[]): MockExamPair[] {
  const listeningList = exams.filter((e) => e.skill === "listening");
  const readingList = exams.filter((e) => e.skill === "reading");

  const readingBySuffix = new Map<string, ExamSet>();
  for (const r of readingList) {
    const suffix = extractTestSuffix(r);
    if (suffix && !readingBySuffix.has(suffix)) {
      readingBySuffix.set(suffix, r);
    }
  }

  const pairs: MockExamPair[] = [];
  for (const l of listeningList) {
    const suffix = extractTestSuffix(l);
    if (!suffix) continue;
    const matchedReading = readingBySuffix.get(suffix);
    if (!matchedReading) continue;
    pairs.push({
      id: `pair-test-${suffix}`,
      label: `Test ${suffix}`,
      listeningExam: l,
      readingExam: matchedReading,
    });
  }

  pairs.sort((a, b) => {
    const na = Number(a.label.replace(/\D+/g, "")) || 0;
    const nb = Number(b.label.replace(/\D+/g, "")) || 0;
    return na - nb;
  });

  return pairs;
}

export function isMockQuestionCorrect(q: ExamQuestion, val: string | undefined): boolean {
  if (!val || !val.trim()) return false;
  if (q.format === "fill") {
    return isFillAnswerCorrect(val, q.acceptedAnswers);
  }
  if (q.correctLabel) {
    return val.trim().toLowerCase() === q.correctLabel.trim().toLowerCase();
  }
  if (q.correctIndex !== undefined && q.options?.[q.correctIndex]) {
    return val.trim().toLowerCase() === q.options[q.correctIndex].label.trim().toLowerCase();
  }
  return false;
}

export function formatClockHms(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatAudioClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const safe = Math.floor(seconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
