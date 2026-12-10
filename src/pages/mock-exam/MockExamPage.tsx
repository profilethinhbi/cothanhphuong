import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";

import { useAuth } from "@/features/auth/authContext";
import { DEFAULT_EXAM_SETS } from "@/pages/publications/defaultExamData";
import {
  loadAttempts,
  loadUploadedExams,
  MAX_STORED_ATTEMPTS,
  STORAGE_ATTEMPTS_KEY,
} from "@/pages/publications/examAnalytics";
import { countWords } from "@/pages/publications/examParser";
import type { AttemptRecord, ExamPart, ExamQuestion, ExamSet } from "@/pages/publications/examTypes";
import {
  buildMockExamSession,
  formatAudioClock,
  formatClockHms,
  getMockExamPairs,
  isMockQuestionCorrect,
} from "./mockExamUtils";
import type { MockExamSection, MockExamSession } from "./mockExamUtils";
import "./MockExamPage.css";

interface AudioState {
  url: string;
  name: string;
}

interface SectionScoreSummary {
  sectionKey: string;
  title: string;
  skill: "listening" | "reading";
  correct: number;
  total: number;
  pct: number;
}

interface MockExamResultSummary {
  listeningCorrect: number;
  listeningTotal: number;
  readingCorrect: number;
  readingTotal: number;
  totalCorrect: number;
  totalQuestions: number;
  pct: number;
  durationSeconds: number;
  submittedAt: string;
  sections: SectionScoreSummary[];
}

const DURATION_OPTIONS = [
  { value: 140 * 60, labelVi: "140 phút (Chuẩn 2 kỹ năng)", labelEn: "140 mins (Full exam)" },
  { value: 90 * 60, labelVi: "90 phút", labelEn: "90 mins" },
  { value: 60 * 60, labelVi: "60 phút", labelEn: "60 mins" },
  { value: 0, labelVi: "Không giới hạn thời gian", labelEn: "No time limit" },
];

export default function MockExamPage() {
  const { i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isEn = i18n.language === "en";

  const uploadedExams = useMemo(() => loadUploadedExams(), []);
  const allExams = useMemo(
    () => [...uploadedExams, ...DEFAULT_EXAM_SETS],
    [uploadedExams]
  );

  const pairs = useMemo(() => getMockExamPairs(allExams), [allExams]);
  const listeningOptions = useMemo(
    () => allExams.filter((e) => e.skill === "listening"),
    [allExams]
  );
  const readingOptions = useMemo(
    () => allExams.filter((e) => e.skill === "reading"),
    [allExams]
  );

  // Lobby setup state
  const [selectionMode, setSelectionMode] = useState<"pair" | "custom">("pair");
  const [selectedPairId, setSelectedPairId] = useState<string>(
    () => pairs[0]?.id ?? ""
  );
  const [customListeningId, setCustomListeningId] = useState<string>(
    () => listeningOptions[0]?.id ?? ""
  );
  const [customReadingId, setCustomReadingId] = useState<string>(
    () => readingOptions[0]?.id ?? ""
  );
  const [durationLimitSec, setDurationLimitSec] = useState<number>(140 * 60);
  const [shuffleAnswers, setShuffleAnswers] = useState<boolean>(true);
  const [audioByPartId, setAudioByPartId] = useState<Record<string, AudioState>>({});

  // Active exam room state
  const [session, setSession] = useState<MockExamSession | null>(null);
  const [activeSectionIndex, setActiveSectionIndex] = useState<number>(0);
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedSectionKeys, setFlaggedSectionKeys] = useState<Record<string, boolean>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [resultSummary, setResultSummary] = useState<MockExamResultSummary | null>(null);
  const [showConfirmEndModal, setShowConfirmEndModal] = useState<boolean>(false);
  const [showResultModal, setShowResultModal] = useState<boolean>(false);
  const [showExitConfirmModal, setShowExitConfirmModal] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);

  // Audio player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState<number>(0);
  const [audioDuration, setAudioDuration] = useState<number>(0);
  const [audioVolume, setAudioVolume] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  const questionRefs = useRef<Record<string, HTMLElement | null>>({});
  const mainScrollRef = useRef<HTMLDivElement | null>(null);

  const selectedListeningExam: ExamSet | undefined = useMemo(() => {
    if (selectionMode === "pair") {
      return pairs.find((p) => p.id === selectedPairId)?.listeningExam ?? pairs[0]?.listeningExam;
    }
    return listeningOptions.find((e) => e.id === customListeningId) ?? listeningOptions[0];
  }, [selectionMode, pairs, selectedPairId, listeningOptions, customListeningId]);

  const selectedReadingExam: ExamSet | undefined = useMemo(() => {
    if (selectionMode === "pair") {
      return pairs.find((p) => p.id === selectedPairId)?.readingExam ?? pairs[0]?.readingExam;
    }
    return readingOptions.find((e) => e.id === customReadingId) ?? readingOptions[0];
  }, [selectionMode, pairs, selectedPairId, readingOptions, customReadingId]);

  const selectedPairLabel = useMemo(() => {
    if (selectionMode === "pair") {
      return pairs.find((p) => p.id === selectedPairId)?.label ?? pairs[0]?.label ?? "Mock Exam";
    }
    if (selectedListeningExam && selectedReadingExam) {
      return `${selectedListeningExam.title} + ${selectedReadingExam.title}`;
    }
    return "Mock Exam";
  }, [selectionMode, pairs, selectedPairId, selectedListeningExam, selectedReadingExam]);

  const activeSection: MockExamSection | undefined = session?.sections[activeSectionIndex];
  const activePart: ExamPart | undefined = activeSection?.part;
  const activeAudio = activePart ? audioByPartId[activePart.id] : undefined;

  const finalizeExam = useCallback(() => {
    if (!session || isSubmitted) return;

    const sectionSummaries: SectionScoreSummary[] = [];
    let listeningCorrect = 0;
    let listeningTotal = 0;
    let readingCorrect = 0;
    let readingTotal = 0;

    const baseTimeMs = Date.now();
    const submissionGroupId = `mock-${baseTimeMs}`;
    const newAttemptRecords: AttemptRecord[] = [];

    session.sections.forEach((sec, idx) => {
      let correct = 0;
      const wrongIds: string[] = [];

      for (const q of sec.part.questions) {
        if (isMockQuestionCorrect(q, answers[q.id])) {
          correct += 1;
        } else {
          wrongIds.push(q.id);
        }
      }

      const total = sec.part.questions.length;
      const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
      sectionSummaries.push({
        sectionKey: sec.sectionKey,
        title: sec.part.title,
        skill: sec.skill,
        correct,
        total,
        pct,
      });

      if (sec.skill === "listening") {
        listeningCorrect += correct;
        listeningTotal += total;
      } else {
        readingCorrect += correct;
        readingTotal += total;
      }

      newAttemptRecords.push({
        examId: sec.sourceExamId,
        partId: sec.part.id,
        score: correct,
        total,
        timestamp: new Date(baseTimeMs + idx).toISOString(),
        wrongQuestionIds: wrongIds,
        mode: "exam",
        durationSeconds: idx === 0 ? elapsedSeconds : undefined,
        username: user?.username,
        submissionGroupId: `${submissionGroupId}-${sec.sourceExamId}`,
      });
    });

    const totalCorrect = listeningCorrect + readingCorrect;
    const totalQuestions = listeningTotal + readingTotal;
    const pct = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;

    try {
      const existing = loadAttempts();
      const next = [...newAttemptRecords.reverse(), ...existing].slice(0, MAX_STORED_ATTEMPTS);
      localStorage.setItem(STORAGE_ATTEMPTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }

    setIsSubmitted(true);
    setShowConfirmEndModal(false);
    setResultSummary({
      listeningCorrect,
      listeningTotal,
      readingCorrect,
      readingTotal,
      totalCorrect,
      totalQuestions,
      pct,
      durationSeconds: elapsedSeconds,
      submittedAt: new Date().toISOString(),
      sections: sectionSummaries,
    });
    setShowResultModal(true);
  }, [session, isSubmitted, answers, elapsedSeconds, user?.username]);

  const finalizeExamRef = useRef(finalizeExam);
  useEffect(() => {
    finalizeExamRef.current = finalizeExam;
  }, [finalizeExam]);

  // Countdown & elapsed timer while exam is active
  useEffect(() => {
    if (!session || isSubmitted) return;

    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (durationLimitSec > 0) {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            window.clearInterval(timer);
            window.setTimeout(() => finalizeExamRef.current(), 0);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [session, isSubmitted, durationLimitSec]);

  // Sync audio element playback properties when section/audio changes
  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    audioEl.volume = isMuted ? 0 : audioVolume;
    audioEl.playbackRate = playbackRate;
  }, [audioVolume, isMuted, playbackRate, activeAudio?.url, activeSectionIndex]);

  const resetAudioUi = () => {
    setIsPlaying(false);
    setAudioCurrentTime(0);
    setAudioDuration(0);
  };

  const handleStartExam = () => {
    if (!selectedListeningExam || !selectedReadingExam) return;

    const nextSession = buildMockExamSession(
      selectedListeningExam,
      selectedReadingExam,
      selectedPairLabel,
      shuffleAnswers
    );

    setSession(nextSession);
    setActiveSectionIndex(0);
    setActiveQuestionId(nextSession.sections[0]?.part.questions[0]?.id ?? null);
    setAnswers({});
    setFlaggedSectionKeys({});
    setElapsedSeconds(0);
    setRemainingSeconds(durationLimitSec);
    setIsSubmitted(false);
    setResultSummary(null);
    setShowConfirmEndModal(false);
    setShowResultModal(false);
    setMobileNavOpen(false);
    resetAudioUi();
  };

  const handleUploadPartAudio = (partId: string, file: File) => {
    const prev = audioByPartId[partId];
    if (prev?.url) {
      URL.revokeObjectURL(prev.url);
    }
    const nextUrl = URL.createObjectURL(file);
    setAudioByPartId((current) => ({
      ...current,
      [partId]: { url: nextUrl, name: file.name },
    }));
    resetAudioUi();
  };

  const goToSection = (index: number, targetQuestionId?: string) => {
    if (!session) return;
    const bounded = Math.max(0, Math.min(session.sections.length - 1, index));
    const targetSec = session.sections[bounded];
    const nextQId = targetQuestionId ?? targetSec?.part.questions[0]?.id ?? null;

    if (bounded !== activeSectionIndex && audioRef.current) {
      audioRef.current.pause();
      resetAudioUi();
    }

    setActiveSectionIndex(bounded);
    setActiveQuestionId(nextQId);
    setMobileNavOpen(false);

    window.requestAnimationFrame(() => {
      if (targetQuestionId && questionRefs.current[targetQuestionId]) {
        questionRefs.current[targetQuestionId]?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      } else if (mainScrollRef.current) {
        mainScrollRef.current.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  };

  const handleAnswerChange = (questionId: string, value: string) => {
    if (isSubmitted) return;
    setActiveQuestionId(questionId);
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleGapMatchSelect = (part: ExamPart, questionId: string, letter: string) => {
    if (isSubmitted) return;
    setActiveQuestionId(questionId);
    const upper = letter.toUpperCase();
    setAnswers((prev) => {
      const next = { ...prev };
      if ((next[questionId] || "").toUpperCase() === upper) {
        delete next[questionId];
        return next;
      }
      for (const q of part.questions) {
        if (q.id !== questionId && (next[q.id] || "").toUpperCase() === upper) {
          delete next[q.id];
        }
      }
      next[questionId] = upper;
      return next;
    });
  };

  const toggleFlagSection = (sectionKey: string) => {
    setFlaggedSectionKeys((prev) => ({
      ...prev,
      [sectionKey]: !prev[sectionKey],
    }));
  };

  const toggleAudioPlay = () => {
    const audioEl = audioRef.current;
    if (!audioEl) return;
    if (audioEl.paused) {
      void audioEl.play();
      setIsPlaying(true);
    } else {
      audioEl.pause();
      setIsPlaying(false);
    }
  };

  const answeredCount = useMemo(() => {
    if (!session) return 0;
    let count = 0;
    for (const sec of session.sections) {
      for (const q of sec.part.questions) {
        if ((answers[q.id] || "").trim()) {
          count += 1;
        }
      }
    }
    return count;
  }, [session, answers]);

  const gapUsedMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!activePart || activePart.format !== "gap-match") return map;
    for (const q of activePart.questions) {
      const val = (answers[q.id] || "").trim().toUpperCase();
      if (val) map.set(val, q.number);
    }
    return map;
  }, [activePart, answers]);

  const getCorrectDisplayText = (part: ExamPart, q: ExamQuestion): string => {
    if (q.format === "fill") {
      return q.acceptedAnswers?.join(" / ") || "—";
    }
    if (q.format === "gap-match") {
      const label = q.correctLabel?.toUpperCase() || "";
      const sentence = part.gapSentences?.find((s) => s.label.toUpperCase() === label);
      return sentence ? `${label} — ${sentence.text}` : label || "—";
    }
    const targetLabel =
      q.correctLabel?.toUpperCase() ||
      (q.correctIndex !== undefined ? q.options?.[q.correctIndex]?.label.toUpperCase() : "");
    const matchedOpt = q.options?.find((o) => o.label.toUpperCase() === targetLabel);
    return matchedOpt ? `${matchedOpt.label}. ${matchedOpt.text}` : targetLabel || "—";
  };

  // ============================================================================
  // VIEW 1: LOBBY / EXAM CONFIGURATOR
  // ============================================================================
  if (!session) {
    return (
      <div className="mock-lobby-page">
        <div className="mock-lobby-container">
          <header className="mock-lobby-header">
            <div>
              <span className="mock-lobby-kicker">
                {isEn
                  ? "SIMULATED CBT EXAM • LISTENING & READING"
                  : "PHÒNG THI THỬ CHUẨN • 2 KỸ NĂNG LISTENING & READING"}
              </span>
              <h1 className="mock-lobby-title">
                {isEn
                  ? "Full 2-Skill Mock Exam (Listening + Reading)"
                  : "Thi thử 2 kỹ năng Listening & Reading"}
              </h1>
              <p className="mock-lobby-subtitle">
                {isEn
                  ? "Combines Listening (Parts 1–4) and Reading (Parts 1–4) into a single timed CBT test. Answer options in choice parts are automatically shuffled on every attempt while Part 1–4 contents stay unchanged."
                  : "Ghép trọn bộ Listening (Part 1–4) và Reading (Part 1–4) trong một bài thi liên hoàn có đồng hồ đếm ngược. Các part chọn đáp án được đảo thứ tự đáp án mỗi lần thi, nội dung Part 1–4 giữ nguyên."}
              </p>
            </div>
            <button
              type="button"
              className="mock-btn mock-btn--outline"
              onClick={() => navigate("/on-thi")}
            >
              {isEn ? "← Back to Practice" : "← Về trang Ôn thi từng phần"}
            </button>
          </header>

          <div className="mock-lobby-grid">
            <section className="mock-lobby-card">
              <div className="mock-card-head">
                <h2>{isEn ? "1. Select Exam Set" : "1. Chọn bộ đề thi thử"}</h2>
                <div className="mock-mode-pills">
                  <button
                    type="button"
                    className={`mock-pill-btn ${selectionMode === "pair" ? "is-active" : ""}`}
                    onClick={() => setSelectionMode("pair")}
                  >
                    {isEn ? "Standard Pairs" : "Bộ đề đồng bộ (Test 1–7)"}
                  </button>
                  <button
                    type="button"
                    className={`mock-pill-btn ${selectionMode === "custom" ? "is-active" : ""}`}
                    onClick={() => setSelectionMode("custom")}
                  >
                    {isEn ? "Mix & Match" : "Ghép đề tuỳ chọn"}
                  </button>
                </div>
              </div>

              {selectionMode === "pair" ? (
                <div className="mock-pair-grid">
                  {pairs.map((pair) => {
                    const lCount = pair.listeningExam.parts.reduce(
                      (sum, p) => sum + p.questions.length,
                      0
                    );
                    const rCount = pair.readingExam.parts.reduce(
                      (sum, p) => sum + p.questions.length,
                      0
                    );
                    const isSelected = selectedPairId === pair.id;
                    return (
                      <button
                        key={pair.id}
                        type="button"
                        className={`mock-pair-card ${isSelected ? "is-selected" : ""}`}
                        onClick={() => setSelectedPairId(pair.id)}
                      >
                        <div className="mock-pair-top">
                          <strong>{pair.label}</strong>
                          <span className="mock-pair-badge">
                            {lCount + rCount} {isEn ? "questions" : "câu"}
                          </span>
                        </div>
                        <p className="mock-pair-desc">
                          {isEn
                            ? `Listening (${lCount}Q) • Reading (${rCount}Q)`
                            : `Listening (${lCount} câu) • Reading (${rCount} câu)`}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mock-custom-selects">
                  <label className="mock-field">
                    <span>{isEn ? "Listening Test (Parts 1–4)" : "Đề Listening (Part 1–4)"}</span>
                    <select
                      value={customListeningId}
                      onChange={(e) => setCustomListeningId(e.target.value)}
                    >
                      {listeningOptions.map((exam) => (
                        <option key={exam.id} value={exam.id}>
                          {exam.title}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="mock-field">
                    <span>{isEn ? "Reading Test (Parts 1–4)" : "Đề Reading (Part 1–4)"}</span>
                    <select
                      value={customReadingId}
                      onChange={(e) => setCustomReadingId(e.target.value)}
                    >
                      {readingOptions.map((exam) => (
                        <option key={exam.id} value={exam.id}>
                          {exam.title}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <div className="mock-settings-row">
                <label className="mock-field">
                  <span>{isEn ? "Exam Duration" : "Thời gian làm bài"}</span>
                  <select
                    value={durationLimitSec}
                    onChange={(e) => setDurationLimitSec(Number(e.target.value))}
                  >
                    {DURATION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {isEn ? opt.labelEn : opt.labelVi}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="mock-checkbox-card">
                  <input
                    type="checkbox"
                    checked={shuffleAnswers}
                    onChange={(e) => setShuffleAnswers(e.target.checked)}
                  />
                  <div>
                    <strong>
                      {isEn
                        ? "Shuffle answer choices (A/B/C...)"
                        : "Đảo đáp án các part chọn đáp án"}
                    </strong>
                    <small>
                      {isEn
                        ? "Shuffles Listening Parts 1, 2, 4 & Reading Parts 1, 2. Keeps Part 1–4 prompts, passages, and Text A–D unchanged."
                        : "Đảo ngẫu nhiên đáp án ở Listening Part 1, 2, 4 & Reading Part 1, 2. Giữ nguyên nội dung câu hỏi và bài đọc Part 1–4."}
                    </small>
                  </div>
                </label>
              </div>
            </section>

            <section className="mock-lobby-card">
              <div className="mock-card-head">
                <h2>{isEn ? "2. Audio Files (Optional)" : "2. File nghe MP3/WAV (Tuỳ chọn)"}</h2>
              </div>
              <p className="mock-audio-note">
                {isEn
                  ? "You can attach MP3/WAV files for Listening Parts 1–4 here or directly inside the exam room."
                  : "Bạn có thể chọn sẵn file nghe cho Listening Part 1–4 ngay tại đây hoặc tải bổ sung ngay trong phòng thi."}
              </p>

              <div className="mock-audio-upload-list">
                {selectedListeningExam?.parts.map((p) => {
                  const uploaded = audioByPartId[p.id];
                  return (
                    <div key={p.id} className="mock-audio-upload-row">
                      <div>
                        <strong>{p.title}</strong>
                        <small>
                          {uploaded
                            ? uploaded.name
                            : isEn
                              ? "No audio attached yet"
                              : "Chưa gắn file nghe"}
                        </small>
                      </div>
                      <label className="mock-btn mock-btn--sm mock-btn--outline">
                        {uploaded ? (isEn ? "Change" : "Đổi file") : isEn ? "Upload MP3" : "Chọn MP3"}
                        <input
                          type="file"
                          accept="audio/*"
                          hidden
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleUploadPartAudio(p.id, file);
                          }}
                        />
                      </label>
                    </div>
                  );
                })}
              </div>

              <div className="mock-start-box">
                <div className="mock-start-summary">
                  <span>
                    {isEn ? "Selected:" : "Bộ đề đã chọn:"} <strong>{selectedPairLabel}</strong>
                  </span>
                  <span>
                    {isEn ? "Mode:" : "Chế độ:"}{" "}
                    <strong>
                      {shuffleAnswers
                        ? isEn
                          ? "Shuffled options"
                          : "Đảo đáp án"
                        : isEn
                          ? "Original order"
                          : "Giữ nguyên đáp án"}
                    </strong>
                  </span>
                </div>
                <button
                  type="button"
                  className="mock-btn mock-btn--primary mock-start-btn"
                  onClick={handleStartExam}
                  disabled={!selectedListeningExam || !selectedReadingExam}
                >
                  {isEn ? "Start Mock Exam →" : "Bắt đầu vào phòng thi thử →"}
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // VIEW 2: FULL CBT MOCK EXAM ROOM (MATCHING SCREENSHOT)
  // ============================================================================
  const listeningSections = session.sections.filter((s) => s.skill === "listening");
  const readingSections = session.sections.filter((s) => s.skill === "reading");
  const hasPassagePane = Boolean(
    activePart &&
      (activePart.passageImage ||
        activePart.passageBody ||
        (activePart.matchingTexts && activePart.matchingTexts.length > 0))
  );

  return (
    <div className="cbt-shell">
      {/* Top Header Bar */}
      <header className="cbt-topbar">
        <div className="cbt-topbar-left">
          <button
            type="button"
            className="cbt-mobile-menu-btn"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="Toggle question navigation"
          >
            ☰
          </button>
          <div className="cbt-brand">
            <span className="cbt-brand-icon" aria-hidden="true">
              TP
            </span>
            <span className="cbt-brand-text">Cô Thanh Phương</span>
            <span className="cbt-brand-tag">{session.pairLabel}</span>
          </div>
          <button
            type="button"
            className="cbt-exit-btn"
            onClick={() => {
              if (isSubmitted) {
                setSession(null);
              } else {
                setShowExitConfirmModal(true);
              }
            }}
          >
            {isEn ? "Exit" : "Thoát"}
          </button>
        </div>

        <div className="cbt-topbar-center">
          {activeSection?.skill === "listening" ? "Listening" : "Reading"}
        </div>

        <div className="cbt-topbar-right">
          <div
            className={`cbt-timer-box ${
              durationLimitSec > 0 && remainingSeconds <= 300 && !isSubmitted ? "is-urgent" : ""
            }`}
          >
            {isSubmitted
              ? isEn
                ? `Done • ${formatClockHms(elapsedSeconds)}`
                : `Đã nộp • ${formatClockHms(elapsedSeconds)}`
              : durationLimitSec > 0
                ? formatClockHms(remainingSeconds)
                : formatClockHms(elapsedSeconds)}
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="cbt-workspace">
        {/* Left Navigation Sidebar */}
        <aside className={`cbt-sidebar ${mobileNavOpen ? "is-open" : ""}`}>
          <div className="cbt-skill-group">
            <div className="cbt-skill-banner">Listening</div>
            {listeningSections.map((sec) => {
              const secIdx = session.sections.findIndex((s) => s.sectionKey === sec.sectionKey);
              const isActiveSec = secIdx === activeSectionIndex;
              const isFlagged = Boolean(flaggedSectionKeys[sec.sectionKey]);

              return (
                <div key={sec.sectionKey} className="cbt-part-nav-block">
                  <div className="cbt-part-nav-row">
                    <button
                      type="button"
                      className={`cbt-part-nav-btn ${isActiveSec ? "is-active" : ""}`}
                      onClick={() => goToSection(secIdx)}
                    >
                      <span className="cbt-part-chevron">{isActiveSec ? "⌄" : "›"}</span>
                      <span className="cbt-part-title">{sec.part.title}</span>
                    </button>
                    <span className="cbt-part-qcount">
                      {sec.part.questions.length} {isEn ? "questions" : "câu"}
                    </span>
                    <button
                      type="button"
                      className={`cbt-flag-btn ${isFlagged ? "is-flagged" : ""}`}
                      title={isEn ? "Flag part for review" : "Đánh dấu xem lại Part này"}
                      onClick={() => toggleFlagSection(sec.sectionKey)}
                    >
                      ⚑
                    </button>
                  </div>

                  <div className="cbt-q-pill-grid">
                    {sec.part.questions.map((q) => {
                      const val = answers[q.id];
                      const isAnswered = Boolean(val && val.trim());
                      const isCurrent = activeQuestionId === q.id && isActiveSec;
                      const correct = isSubmitted ? isMockQuestionCorrect(q, val) : false;

                      let pillClass = "";
                      if (isSubmitted) {
                        pillClass = correct ? "is-review-correct" : "is-review-wrong";
                      } else if (isCurrent) {
                        pillClass = "is-current";
                      } else if (isAnswered) {
                        pillClass = "is-answered";
                      }

                      return (
                        <button
                          key={q.id}
                          type="button"
                          className={`cbt-q-pill ${pillClass}`}
                          onClick={() => goToSection(secIdx, q.id)}
                        >
                          {q.number}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="cbt-skill-group">
            <div className="cbt-skill-banner">Reading</div>
            {readingSections.map((sec) => {
              const secIdx = session.sections.findIndex((s) => s.sectionKey === sec.sectionKey);
              const isActiveSec = secIdx === activeSectionIndex;
              const isFlagged = Boolean(flaggedSectionKeys[sec.sectionKey]);

              return (
                <div key={sec.sectionKey} className="cbt-part-nav-block">
                  <div className="cbt-part-nav-row">
                    <button
                      type="button"
                      className={`cbt-part-nav-btn ${isActiveSec ? "is-active" : ""}`}
                      onClick={() => goToSection(secIdx)}
                    >
                      <span className="cbt-part-chevron">{isActiveSec ? "⌄" : "›"}</span>
                      <span className="cbt-part-title">{sec.part.title}</span>
                    </button>
                    <span className="cbt-part-qcount">
                      {sec.part.questions.length} {isEn ? "questions" : "câu"}
                    </span>
                    <button
                      type="button"
                      className={`cbt-flag-btn ${isFlagged ? "is-flagged" : ""}`}
                      title={isEn ? "Flag part for review" : "Đánh dấu xem lại Part này"}
                      onClick={() => toggleFlagSection(sec.sectionKey)}
                    >
                      ⚑
                    </button>
                  </div>

                  <div className="cbt-q-pill-grid">
                    {sec.part.questions.map((q) => {
                      const val = answers[q.id];
                      const isAnswered = Boolean(val && val.trim());
                      const isCurrent = activeQuestionId === q.id && isActiveSec;
                      const correct = isSubmitted ? isMockQuestionCorrect(q, val) : false;

                      let pillClass = "";
                      if (isSubmitted) {
                        pillClass = correct ? "is-review-correct" : "is-review-wrong";
                      } else if (isCurrent) {
                        pillClass = "is-current";
                      } else if (isAnswered) {
                        pillClass = "is-answered";
                      }

                      return (
                        <button
                          key={q.id}
                          type="button"
                          className={`cbt-q-pill ${pillClass}`}
                          onClick={() => goToSection(secIdx, q.id)}
                        >
                          {q.number}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Right Main Content */}
        <section className="cbt-main">
          {/* Sub-toolbar: Audio player (if Listening) + Previous / Next */}
          <div className="cbt-subbar">
            <div className="cbt-subbar-left">
              {session.shuffled && (
                <span className="cbt-shuffle-pill">
                  {isEn ? "Shuffled options" : "Đã đảo đáp án"}
                </span>
              )}
            </div>

            <div className="cbt-subbar-center">
              {activeSection?.skill === "listening" && activePart && (
                <div className="cbt-audio-card">
                  {activeAudio ? (
                    <>
                      <audio
                        ref={audioRef}
                        src={activeAudio.url}
                        onTimeUpdate={(e) => setAudioCurrentTime(e.currentTarget.currentTime)}
                        onLoadedMetadata={(e) => setAudioDuration(e.currentTarget.duration)}
                        onEnded={() => setIsPlaying(false)}
                      />
                      <button
                        type="button"
                        className="cbt-audio-play-btn"
                        onClick={toggleAudioPlay}
                        aria-label={isPlaying ? "Pause audio" : "Play audio"}
                      >
                        {isPlaying ? "❚❚" : "▶"}
                      </button>
                      <input
                        type="range"
                        className="cbt-audio-slider"
                        min={0}
                        max={audioDuration || 100}
                        value={Math.min(audioCurrentTime, audioDuration || 100)}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          if (audioRef.current) audioRef.current.currentTime = next;
                          setAudioCurrentTime(next);
                        }}
                      />
                      <span className="cbt-audio-time">
                        -{formatAudioClock(Math.max(0, audioDuration - audioCurrentTime))}
                      </span>
                      <button
                        type="button"
                        className="cbt-audio-mute-btn"
                        onClick={() => setIsMuted((v) => !v)}
                        title={isMuted ? "Unmute" : "Mute"}
                      >
                        {isMuted || audioVolume === 0 ? "🔇" : "🔊"}
                      </button>
                      <input
                        type="range"
                        className="cbt-audio-vol"
                        min={0}
                        max={1}
                        step={0.05}
                        value={isMuted ? 0 : audioVolume}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setIsMuted(v === 0);
                          setAudioVolume(v);
                        }}
                      />
                      <button
                        type="button"
                        className="cbt-audio-rate-btn"
                        onClick={() =>
                          setPlaybackRate((prev) =>
                            prev === 1 ? 1.25 : prev === 1.25 ? 0.85 : 1
                          )
                        }
                        title={isEn ? "Playback speed" : "Tốc độ phát"}
                      >
                        {playbackRate}x
                      </button>
                      <label className="cbt-audio-change-btn" title={activeAudio.name}>
                        ♫
                        <input
                          type="file"
                          accept="audio/*"
                          hidden
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleUploadPartAudio(activePart.id, file);
                          }}
                        />
                      </label>
                    </>
                  ) : (
                    <div className="cbt-audio-empty">
                      <span>
                        {isEn
                          ? `No audio attached for ${activePart.title}`
                          : `Chưa có file nghe cho ${activePart.title}`}
                      </span>
                      <label className="cbt-audio-upload-pill">
                        {isEn ? "♫ Attach MP3/WAV" : "♫ Tải MP3/WAV"}
                        <input
                          type="file"
                          accept="audio/*"
                          hidden
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleUploadPartAudio(activePart.id, file);
                          }}
                        />
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="cbt-subbar-right">
              <button
                type="button"
                className="cbt-nav-action-btn"
                disabled={activeSectionIndex === 0}
                onClick={() => goToSection(activeSectionIndex - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                className="cbt-nav-action-btn"
                disabled={activeSectionIndex >= session.sections.length - 1}
                onClick={() => goToSection(activeSectionIndex + 1)}
              >
                Next
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div ref={mainScrollRef} className="cbt-main-scroll">
            {activePart && (
              <>
                <div className="cbt-part-instruction-box">
                  <h2>{activePart.title}</h2>
                  <p>{activePart.instruction}</p>
                </div>

                <div className={`cbt-part-body ${hasPassagePane ? "cbt-part-body--split" : ""}`}>
                  {hasPassagePane && (
                    <aside className="cbt-passage-pane">
                      {activePart.passageTitle && (
                        <h3 className="cbt-passage-title">{activePart.passageTitle}</h3>
                      )}

                      {activePart.passageImage && (
                        <div className="cbt-passage-img-wrap">
                          <img
                            src={activePart.passageImage}
                            alt={activePart.passageTitle || activePart.title}
                            className="cbt-passage-img"
                            onClick={() => setZoomImageUrl(activePart.passageImage!)}
                          />
                          <button
                            type="button"
                            className="cbt-zoom-btn"
                            onClick={() => setZoomImageUrl(activePart.passageImage!)}
                          >
                            {isEn ? "🔍 Zoom passage" : "🔍 Phóng to ảnh đề"}
                          </button>
                        </div>
                      )}

                      {activePart.passageBody && (
                        <div className="cbt-passage-text">
                          {activePart.passageBody.split("\n\n").map((para, i) => (
                            <p key={i}>{para}</p>
                          ))}
                        </div>
                      )}

                      {activePart.matchingTexts && activePart.matchingTexts.length > 0 && (
                        <div className="cbt-matching-list">
                          {activePart.matchingTexts.map((item) => (
                            <div key={item.label} className="cbt-matching-card">
                              <span className="cbt-matching-badge">Text {item.label}</span>
                              <p>{item.content}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </aside>
                  )}

                  <div className="cbt-questions-col">
                    {/* Shuffled sentence bank for Reading Part 2 (gap-match) */}
                    {activePart.format === "gap-match" &&
                      activePart.gapSentences &&
                      activePart.gapSentences.length > 0 && (
                        <div className="cbt-gap-bank">
                          <div className="cbt-gap-bank-title">
                            {isEn
                              ? "Sentence Options (A–G) — Click a letter in each gap below"
                              : "Danh sách câu lựa chọn (A–G) — Bấm chọn chữ cái ở từng câu bên dưới"}
                          </div>
                          <div className="cbt-gap-bank-list">
                            {activePart.gapSentences.map((item) => {
                              const letter = item.label.toUpperCase();
                              const usedInQuestion = gapUsedMap.get(letter);
                              return (
                                <div
                                  key={letter}
                                  className={`cbt-gap-bank-item ${
                                    usedInQuestion ? "is-used" : ""
                                  }`}
                                >
                                  <span className="cbt-gap-letter">{letter}</span>
                                  <span className="cbt-gap-sentence">{item.text}</span>
                                  {usedInQuestion && (
                                    <span className="cbt-gap-used-tag">
                                      #{usedInQuestion}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                    {/* Questions */}
                    {activePart.questions.map((q) => {
                      const userVal = answers[q.id] ?? "";
                      const isCorrect = isSubmitted ? isMockQuestionCorrect(q, userVal) : false;

                      return (
                        <article
                          key={q.id}
                          ref={(el) => {
                            questionRefs.current[q.id] = el;
                          }}
                          className={`cbt-q-card ${
                            activeQuestionId === q.id ? "is-active-q" : ""
                          } ${
                            isSubmitted
                              ? isCorrect
                                ? "is-review-correct"
                                : "is-review-wrong"
                              : ""
                          }`}
                          onClick={() => setActiveQuestionId(q.id)}
                        >
                          <div className="cbt-q-head">
                            <span className="cbt-q-num">{q.number}</span>
                            <div className="cbt-q-text">
                              {q.groupLabel && (
                                <div className="cbt-q-group">{q.groupLabel}</div>
                              )}
                              <div className="cbt-q-prompt">{q.prompt}</div>
                            </div>
                          </div>

                          {(q.format === "mcq" || q.format === "text-match") && q.options && (
                            <div className="cbt-options-list">
                              {q.options.map((opt) => {
                                const isSelected =
                                  userVal.trim().toLowerCase() ===
                                  opt.label.trim().toLowerCase();
                                const isOptCorrect =
                                  (q.correctLabel &&
                                    opt.label.trim().toLowerCase() ===
                                      q.correctLabel.trim().toLowerCase()) ||
                                  (q.correctIndex !== undefined &&
                                    q.options?.[q.correctIndex]?.label === opt.label);

                                let optStateClass = "";
                                if (isSubmitted) {
                                  if (isOptCorrect) optStateClass = "is-correct";
                                  else if (isSelected) optStateClass = "is-wrong";
                                } else if (isSelected) {
                                  optStateClass = "is-selected";
                                }

                                return (
                                  <button
                                    key={opt.label}
                                    type="button"
                                    disabled={isSubmitted}
                                    className={`cbt-option-row ${optStateClass}`}
                                    onClick={() => handleAnswerChange(q.id, opt.label)}
                                  >
                                    <span className="cbt-option-letter">
                                      {opt.label.toUpperCase()}
                                    </span>
                                    <span className="cbt-option-text">{opt.text}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {q.format === "gap-match" && activePart.gapSentences && (
                            <div className="cbt-gap-picker-wrap">
                              <div className="cbt-gap-picker-row">
                                {activePart.gapSentences.map((opt) => {
                                  const letter = opt.label.toUpperCase();
                                  const isSelected = userVal.trim().toUpperCase() === letter;
                                  const isOptCorrect =
                                    q.correctLabel?.trim().toUpperCase() === letter;

                                  let chipClass = "";
                                  if (isSubmitted) {
                                    if (isOptCorrect) chipClass = "is-correct";
                                    else if (isSelected) chipClass = "is-wrong";
                                  } else if (isSelected) {
                                    chipClass = "is-selected";
                                  }

                                  return (
                                    <button
                                      key={letter}
                                      type="button"
                                      disabled={isSubmitted}
                                      className={`cbt-gap-pick-btn ${chipClass}`}
                                      onClick={() =>
                                        handleGapMatchSelect(activePart, q.id, letter)
                                      }
                                    >
                                      {letter}
                                    </button>
                                  );
                                })}
                              </div>
                              {userVal && (
                                <div className="cbt-gap-selected-preview">
                                  <strong>{userVal.toUpperCase()}:</strong>{" "}
                                  {activePart.gapSentences.find(
                                    (s) => s.label.toUpperCase() === userVal.trim().toUpperCase()
                                  )?.text || ""}
                                </div>
                              )}
                            </div>
                          )}

                          {q.format === "fill" && (
                            <div className="cbt-fill-row">
                              <input
                                type="text"
                                className="cbt-fill-input"
                                disabled={isSubmitted}
                                placeholder={
                                  isEn
                                    ? "Type your short answer (1–5 words)..."
                                    : "Nhập câu trả lời ngắn (1–5 từ)..."
                                }
                                value={userVal}
                                onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                              />
                              <span
                                className={`cbt-fill-count ${
                                  countWords(userVal) > (q.maxWords || 5) ? "is-over" : ""
                                }`}
                              >
                                {countWords(userVal)}/{q.maxWords || 5} {isEn ? "words" : "từ"}
                              </span>
                            </div>
                          )}

                          {isSubmitted && (
                            <div
                              className={`cbt-review-note ${
                                isCorrect ? "is-correct" : "is-wrong"
                              }`}
                            >
                              {isCorrect
                                ? isEn
                                  ? "✓ Correct"
                                  : "✓ Chính xác"
                                : isEn
                                  ? `✕ Correct answer: ${getCorrectDisplayText(activePart, q)}`
                                  : `✕ Đáp án đúng: ${getCorrectDisplayText(activePart, q)}`}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Bottom Action Bar */}
          <footer className="cbt-bottombar">
            <div className="cbt-bottombar-left">
              <span className="cbt-progress-text">
                {isEn
                  ? `Answered: ${answeredCount}/${session.totalQuestions}`
                  : `Đã trả lời: ${answeredCount}/${session.totalQuestions} câu`}
              </span>
              {isSubmitted && resultSummary && (
                <>
                  <span className="cbt-score-pill">
                    {resultSummary.totalCorrect}/{resultSummary.totalQuestions} ({resultSummary.pct}%)
                  </span>
                  <button
                    type="button"
                    className="cbt-secondary-btn"
                    onClick={handleStartExam}
                  >
                    {isEn ? "Retry (Reshuffle)" : "Thi lại (Đảo đáp án mới)"}
                  </button>
                  <button
                    type="button"
                    className="cbt-secondary-btn"
                    onClick={() => setSession(null)}
                  >
                    {isEn ? "Change Test" : "Chọn bộ đề khác"}
                  </button>
                </>
              )}
            </div>

            <div className="cbt-bottombar-right">
              {isSubmitted ? (
                <button
                  type="button"
                  className="cbt-end-exam-btn"
                  onClick={() => setShowResultModal(true)}
                >
                  {isEn ? "View Score Report" : "Xem bảng điểm"}
                </button>
              ) : (
                <button
                  type="button"
                  className="cbt-end-exam-btn"
                  onClick={() => setShowConfirmEndModal(true)}
                >
                  End Exam
                </button>
              )}
            </div>
          </footer>
        </section>
      </div>

      {/* Confirm End Exam Modal */}
      {showConfirmEndModal && (
        <div className="cbt-modal-backdrop" onClick={() => setShowConfirmEndModal(false)}>
          <div className="cbt-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{isEn ? "Submit & End Exam?" : "Xác nhận nộp bài thi?"}</h3>
            <p>
              {isEn
                ? `You have answered ${answeredCount} out of ${session.totalQuestions} questions.`
                : `Bạn đã trả lời ${answeredCount} / ${session.totalQuestions} câu hỏi.`}
              {answeredCount < session.totalQuestions && (
                <>
                  {" "}
                  <strong>
                    {isEn
                      ? `${session.totalQuestions - answeredCount} questions are still unanswered.`
                      : `Vẫn còn ${session.totalQuestions - answeredCount} câu chưa trả lời.`}
                  </strong>
                </>
              )}
            </p>
            <div className="cbt-modal-actions">
              <button
                type="button"
                className="cbt-secondary-btn"
                onClick={() => setShowConfirmEndModal(false)}
              >
                {isEn ? "Continue Exam" : "Làm bài tiếp"}
              </button>
              <button type="button" className="cbt-end-exam-btn" onClick={finalizeExam}>
                {isEn ? "Submit Now" : "Nộp bài & Chấm điểm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Exit Modal */}
      {showExitConfirmModal && (
        <div className="cbt-modal-backdrop" onClick={() => setShowExitConfirmModal(false)}>
          <div className="cbt-modal" onClick={(e) => e.stopPropagation()}>
            <h3>{isEn ? "Leave this mock exam?" : "Thoát phòng thi thử?"}</h3>
            <p>
              {isEn
                ? "Your current answers have not been submitted yet."
                : "Bài làm hiện tại chưa được nộp. Nếu thoát, các đáp án đang chọn sẽ bị mất."}
            </p>
            <div className="cbt-modal-actions">
              <button
                type="button"
                className="cbt-secondary-btn"
                onClick={() => setShowExitConfirmModal(false)}
              >
                {isEn ? "Stay" : "Ở lại làm tiếp"}
              </button>
              <button
                type="button"
                className="cbt-end-exam-btn"
                onClick={() => {
                  setShowExitConfirmModal(false);
                  setSession(null);
                }}
              >
                {isEn ? "Exit Exam" : "Thoát về chọn đề"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Score Result Summary Modal */}
      {showResultModal && resultSummary && (
        <div className="cbt-modal-backdrop" onClick={() => setShowResultModal(false)}>
          <div className="cbt-modal cbt-modal--wide" onClick={(e) => e.stopPropagation()}>
            <div className="cbt-result-head">
              <div>
                <span className="cbt-result-kicker">
                  {session.pairLabel} • {isEn ? "MOCK EXAM RESULT" : "KẾT QUẢ THI THỬ"}
                </span>
                <h3>
                  {resultSummary.totalCorrect} / {resultSummary.totalQuestions}{" "}
                  {isEn ? "correct" : "câu đúng"} ({resultSummary.pct}%)
                </h3>
              </div>
              <span className="cbt-result-time">
                {isEn ? "Time:" : "Thời gian:"} {formatClockHms(resultSummary.durationSeconds)}
              </span>
            </div>

            <div className="cbt-result-skills">
              <div className="cbt-skill-score-card">
                <span>Listening</span>
                <strong>
                  {resultSummary.listeningCorrect} / {resultSummary.listeningTotal}
                </strong>
              </div>
              <div className="cbt-skill-score-card">
                <span>Reading</span>
                <strong>
                  {resultSummary.readingCorrect} / {resultSummary.readingTotal}
                </strong>
              </div>
            </div>

            <div className="cbt-result-parts-grid">
              {resultSummary.sections.map((sec) => (
                <div key={sec.sectionKey} className="cbt-result-part-box">
                  <span className="cbt-result-part-name">{sec.title}</span>
                  <strong>
                    {sec.correct}/{sec.total} ({sec.pct}%)
                  </strong>
                </div>
              ))}
            </div>

            <div className="cbt-modal-actions">
              <button
                type="button"
                className="cbt-secondary-btn"
                onClick={() => setShowResultModal(false)}
              >
                {isEn ? "Review Answers" : "Xem lại bài & đáp án"}
              </button>
              <button
                type="button"
                className="cbt-secondary-btn"
                onClick={handleStartExam}
              >
                {isEn ? "Retry (Reshuffle)" : "Thi lại (Đảo đáp án mới)"}
              </button>
              <button
                type="button"
                className="cbt-end-exam-btn"
                onClick={() => setSession(null)}
              >
                {isEn ? "Choose Another Test" : "Chọn bộ đề khác"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Zoom Passage Image Modal */}
      {zoomImageUrl && (
        <div className="cbt-modal-backdrop" onClick={() => setZoomImageUrl(null)}>
          <div className="cbt-zoom-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="cbt-zoom-close"
              onClick={() => setZoomImageUrl(null)}
              aria-label="Close"
            >
              ×
            </button>
            <img src={zoomImageUrl} alt="Zoomed passage" className="cbt-zoom-img" />
          </div>
        </div>
      )}
    </div>
  );
}
