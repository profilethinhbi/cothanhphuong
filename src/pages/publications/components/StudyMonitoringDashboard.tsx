import { useMemo, useState } from "react";

import type { ExamAccount } from "@/features/auth/accounts";
import {
  formatDateTime,
  formatDuration,
  getScoreTier,
} from "../examAnalytics";
import type { AttemptRecord, ExamSet, ExamSkill } from "../examTypes";
import FullExamResultsTable from "./FullExamResultsTable";
import "./StudyMonitoringDashboard.css";

interface StudyMonitoringDashboardProps {
  exams: ExamSet[];
  attempts: AttemptRecord[];
  accounts: ExamAccount[];
  isAdmin: boolean;
  currentUsername?: string;
  onJumpToPart: (examId: string, partIndex: number) => void;
  onClearAttempts: () => void;
  onClose: () => void;
}

type DashboardSkillFilter = "all" | ExamSkill;

interface EnrichedAttempt {
  record: AttemptRecord;
  examTitle: string;
  skill: ExamSkill;
  partNumber: 1 | 2 | 3 | 4;
  partTitle: string;
  partIndex: number;
  pct: number;
}

/** Interactive charts and progress matrix for tracking Reading & Listening exam prep. */
export default function StudyMonitoringDashboard({
  exams,
  attempts,
  accounts,
  isAdmin,
  currentUsername,
  onJumpToPart,
  onClearAttempts,
  onClose,
}: StudyMonitoringDashboardProps) {
  const [skillFilter, setSkillFilter] = useState<DashboardSkillFilter>("all");
  const [onlyMyAttempts, setOnlyMyAttempts] = useState<boolean>(!isAdmin);
  const [selectedTrendIndex, setSelectedTrendIndex] = useState<number | null>(null);

  const partLookup = useMemo(() => {
    const map = new Map<
      string,
      {
        exam: ExamSet;
        partIndex: number;
        partNumber: 1 | 2 | 3 | 4;
        partTitle: string;
      }
    >();
    for (const exam of exams) {
      exam.parts.forEach((part, idx) => {
        map.set(`${exam.id}::${part.id}`, {
          exam,
          partIndex: idx,
          partNumber: part.partNumber,
          partTitle: part.title,
        });
      });
    }
    return map;
  }, [exams]);

  const effectiveOnlyMine = !isAdmin || onlyMyAttempts;

  const enrichedAttempts = useMemo<EnrichedAttempt[]>(() => {
    const list: EnrichedAttempt[] = [];
    for (const record of attempts) {
      if (
        effectiveOnlyMine &&
        currentUsername &&
        record.username?.trim().toLowerCase() !== currentUsername.trim().toLowerCase()
      ) {
        continue;
      }
      const meta = partLookup.get(`${record.examId}::${record.partId}`);
      if (!meta) continue;
      if (skillFilter !== "all" && meta.exam.skill !== skillFilter) continue;

      const pct =
        record.total > 0 ? Math.round((record.score / record.total) * 100) : 0;
      list.push({
        record,
        examTitle: meta.exam.title,
        skill: meta.exam.skill,
        partNumber: meta.partNumber,
        partTitle: meta.partTitle,
        partIndex: meta.partIndex,
        pct,
      });
    }
    return list;
  }, [attempts, effectiveOnlyMine, currentUsername, partLookup, skillFilter]);

  const summary = useMemo(() => {
    let correct = 0;
    let totalQ = 0;
    let readingCorrect = 0;
    let readingTotal = 0;
    let listeningCorrect = 0;
    let listeningTotal = 0;
    let durationSum = 0;
    let durationCount = 0;

    const coveredPartKeys = new Set<string>();

    for (const item of enrichedAttempts) {
      correct += item.record.score;
      totalQ += item.record.total;
      coveredPartKeys.add(`${item.record.examId}::${item.record.partId}`);

      if (item.skill === "reading") {
        readingCorrect += item.record.score;
        readingTotal += item.record.total;
      } else {
        listeningCorrect += item.record.score;
        listeningTotal += item.record.total;
      }

      if (typeof item.record.durationSeconds === "number" && item.record.durationSeconds > 0) {
        durationSum += item.record.durationSeconds;
        durationCount++;
      }
    }

    const visibleExams =
      skillFilter === "all" ? exams : exams.filter((e) => e.skill === skillFilter);
    const totalAvailableParts = visibleExams.reduce((s, e) => s + e.parts.length, 0);

    return {
      accuracyPct: totalQ > 0 ? Math.round((correct / totalQ) * 100) : null,
      correct,
      totalQ,
      coveredParts: coveredPartKeys.size,
      totalAvailableParts,
      coveragePct:
        totalAvailableParts > 0
          ? Math.round((coveredPartKeys.size / totalAvailableParts) * 100)
          : 0,
      readingPct:
        readingTotal > 0 ? Math.round((readingCorrect / readingTotal) * 100) : null,
      listeningPct:
        listeningTotal > 0
          ? Math.round((listeningCorrect / listeningTotal) * 100)
          : null,
      avgDuration: durationCount > 0 ? Math.round(durationSum / durationCount) : undefined,
    };
  }, [enrichedAttempts, exams, skillFilter]);

  // Last 12 chronological attempts for the SVG trend line
  const trendPoints = useMemo(() => {
    return enrichedAttempts.slice(0, 12).reverse();
  }, [enrichedAttempts]);

  const activeTrendPoint = useMemo(() => {
    if (trendPoints.length === 0) return null;
    if (selectedTrendIndex !== null && trendPoints[selectedTrendIndex]) {
      return trendPoints[selectedTrendIndex];
    }
    return trendPoints[trendPoints.length - 1];
  }, [trendPoints, selectedTrendIndex]);

  // Part 1..4 breakdown for Reading vs Listening
  const partBreakdown = useMemo(() => {
    const parts: (1 | 2 | 3 | 4)[] = [1, 2, 3, 4];
    return parts.map((partNum) => {
      const calc = (skill: ExamSkill) => {
        const subset = enrichedAttempts.filter(
          (a) => a.skill === skill && a.partNumber === partNum
        );
        const s = subset.reduce((acc, cur) => acc + cur.record.score, 0);
        const t = subset.reduce((acc, cur) => acc + cur.record.total, 0);
        return {
          count: subset.length,
          pct: t > 0 ? Math.round((s / t) * 100) : null,
        };
      };
      return {
        partNumber: partNum,
        reading: calc("reading"),
        listening: calc("listening"),
      };
    });
  }, [enrichedAttempts]);

  const weakestInsight = useMemo(() => {
    const candidates: { label: string; pct: number }[] = [];
    for (const row of partBreakdown) {
      if (row.reading.pct !== null) {
        candidates.push({ label: `Reading Part ${row.partNumber}`, pct: row.reading.pct });
      }
      if (row.listening.pct !== null) {
        candidates.push({
          label: `Listening Part ${row.partNumber}`,
          pct: row.listening.pct,
        });
      }
    }
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.pct - b.pct);
    return candidates[0];
  }, [partBreakdown]);

  // Exam matrix (best score per part for each exam set)
  const examMatrix = useMemo(() => {
    const visibleExams =
      skillFilter === "all" ? exams : exams.filter((e) => e.skill === skillFilter);

    return visibleExams.map((exam) => {
      const partCells = exam.parts.map((part, partIdx) => {
        const subset = enrichedAttempts.filter(
          (a) => a.record.examId === exam.id && a.record.partId === part.id
        );
        if (subset.length === 0) {
          return {
            partId: part.id,
            partNumber: part.partNumber,
            partIdx,
            bestPct: null as number | null,
            bestScoreLabel: "Chưa làm",
            attemptsCount: 0,
          };
        }
        const best = subset.reduce((prev, cur) => (cur.pct > prev.pct ? cur : prev));
        return {
          partId: part.id,
          partNumber: part.partNumber,
          partIdx,
          bestPct: best.pct,
          bestScoreLabel: `${best.record.score}/${best.record.total}`,
          attemptsCount: subset.length,
        };
      });

      const completedCells = partCells.filter((c) => c.bestPct !== null);
      const avgBestPct =
        completedCells.length > 0
          ? Math.round(
              completedCells.reduce((sum, c) => sum + (c.bestPct ?? 0), 0) /
                completedCells.length
            )
          : null;

      return { exam, partCells, completedCount: completedCells.length, avgBestPct };
    });
  }, [exams, skillFilter, enrichedAttempts]);

  // SVG Chart geometry
  const svgW = 540;
  const svgH = 200;
  const padL = 38;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const coords = trendPoints.map((pt, idx) => {
    const x =
      trendPoints.length === 1
        ? padL + plotW / 2
        : padL + (idx / (trendPoints.length - 1)) * plotW;
    const y = padT + ((100 - pt.pct) / 100) * plotH;
    return { x, y, pt, idx };
  });

  const polylineStr = coords.map((c) => `${c.x},${c.y}`).join(" ");
  const areaStr =
    coords.length > 0
      ? `${coords[0].x},${padT + plotH} ${polylineStr} ${coords[coords.length - 1].x},${padT + plotH}`
      : "";
  const target70Y = padT + (0.3 * plotH);

  return (
    <section className="monitor-panel" aria-label="Bảng biểu đồ giám sát ôn thi">
      <div className="monitor-head">
        <div>
          <span className="monitor-kicker">Exam Analytics & Progress</span>
          <h2 className="monitor-title">Bảng biểu đồ giám sát ôn thi</h2>
          <p className="monitor-sub">
            Theo dõi xu hướng điểm số, độ phủ 4 Part và điểm yếu cần ưu tiên luyện tập.
          </p>
        </div>

        <div className="monitor-head-controls">
          <div className="monitor-filter-pills">
            {(
              [
                { id: "all", label: "Tất cả" },
                { id: "reading", label: "Reading" },
                { id: "listening", label: "Listening" },
              ] as { id: DashboardSkillFilter; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`monitor-pill ${skillFilter === item.id ? "is-active" : ""}`}
                onClick={() => {
                  setSkillFilter(item.id);
                  setSelectedTrendIndex(null);
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          {isAdmin && currentUsername && (
            <button
              type="button"
              className={`monitor-pill ${onlyMyAttempts ? "is-active" : ""}`}
              onClick={() => setOnlyMyAttempts((v) => !v)}
              title="Lọc theo tài khoản đang đăng nhập trên trình duyệt này"
            >
              {onlyMyAttempts ? `Tài khoản: ${currentUsername}` : "Mọi tài khoản"}
            </button>
          )}

          {attempts.length > 0 && (
            <button
              type="button"
              className="exam-btn exam-btn--ghost"
              onClick={onClearAttempts}
            >
              Xoá lịch sử
            </button>
          )}

          <button
            type="button"
            className="exam-btn exam-btn--outline"
            onClick={onClose}
          >
            Thu gọn
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="monitor-kpi-grid">
        <div className="monitor-kpi-card">
          <span className="monitor-kpi-label">Độ chính xác trung bình</span>
          <strong className="monitor-kpi-value">
            {summary.accuracyPct !== null ? `${summary.accuracyPct}%` : "—"}
          </strong>
          <span className="monitor-kpi-meta">
            {summary.totalQ > 0
              ? `${summary.correct}/${summary.totalQ} câu đúng (${enrichedAttempts.length} lượt)`
              : "Chưa có dữ liệu làm bài"}
          </span>
        </div>

        <div className="monitor-kpi-card">
          <span className="monitor-kpi-label">Độ phủ kho đề</span>
          <strong className="monitor-kpi-value">
            {summary.coveredParts}/{summary.totalAvailableParts} Part
          </strong>
          <span className="monitor-kpi-meta">
            Hoàn thành {summary.coveragePct}% số phần thi
          </span>
        </div>

        <div className="monitor-kpi-card">
          <span className="monitor-kpi-label">So sánh Reading / Listening</span>
          <strong className="monitor-kpi-value monitor-kpi-value--split">
            <span>R: {summary.readingPct !== null ? `${summary.readingPct}%` : "—"}</span>
            <span>L: {summary.listeningPct !== null ? `${summary.listeningPct}%` : "—"}</span>
          </strong>
          <span className="monitor-kpi-meta">
            {weakestInsight
              ? `Cần cải thiện: ${weakestInsight.label} (${weakestInsight.pct}%)`
              : "Làm cả 2 kỹ năng để so sánh"}
          </span>
        </div>

        <div className="monitor-kpi-card">
          <span className="monitor-kpi-label">Thời gian TB / lượt Thi thử</span>
          <strong className="monitor-kpi-value">
            {formatDuration(summary.avgDuration)}
          </strong>
          <span className="monitor-kpi-meta">
            Đo tự động khi bật chế độ Thi thử
          </span>
        </div>
      </div>

      {/* Charts Row */}
      <div className="monitor-charts-grid">
        {/* Line Chart: Score Trend */}
        <article className="monitor-card">
          <div className="monitor-card-head">
            <div>
              <h3>Xu hướng điểm số gần đây</h3>
              <p>12 lượt làm bài gần nhất (Thi thử & Chấm bài Luyện tập)</p>
            </div>
            <div className="monitor-legend">
              <span className="monitor-legend-item">
                <i className="dot dot--reading" /> Reading
              </span>
              <span className="monitor-legend-item">
                <i className="dot dot--listening" /> Listening
              </span>
            </div>
          </div>

          {trendPoints.length === 0 ? (
            <div className="monitor-chart-empty">
              Chưa có lượt nộp bài nào. Hãy chọn chế độ <strong>Thi thử → Nộp bài</strong>{" "}
              hoặc nhấn <strong>Chấm tất cả câu trong Part này</strong> ở chế độ Luyện tập
              để biểu đồ bắt đầu ghi nhận.
            </div>
          ) : (
            <>
              <div className="monitor-svg-wrap">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="monitor-svg"
                  role="img"
                  aria-label="Biểu đồ xu hướng điểm số"
                >
                  <defs>
                    <linearGradient id="monitorAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#003c39" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#003c39" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>

                  {[0, 25, 50, 75, 100].map((tick) => {
                    const y = padT + ((100 - tick) / 100) * plotH;
                    return (
                      <g key={tick}>
                        <line
                          x1={padL}
                          x2={svgW - padR}
                          y1={y}
                          y2={y}
                          stroke="#e6e0d4"
                          strokeWidth="1"
                        />
                        <text
                          x={padL - 8}
                          y={y + 4}
                          textAnchor="end"
                          className="monitor-axis-label"
                        >
                          {tick}%
                        </text>
                      </g>
                    );
                  })}

                  <line
                    x1={padL}
                    x2={svgW - padR}
                    y1={target70Y}
                    y2={target70Y}
                    stroke="#c89b4b"
                    strokeDasharray="4 4"
                    strokeWidth="1.2"
                  />
                  <text
                    x={svgW - padR}
                    y={target70Y - 4}
                    textAnchor="end"
                    className="monitor-target-label"
                  >
                    Mục tiêu 70%
                  </text>

                  {coords.length > 1 && (
                    <>
                      <polygon points={areaStr} fill="url(#monitorAreaGrad)" />
                      <polyline
                        fill="none"
                        stroke="#003c39"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={polylineStr}
                      />
                    </>
                  )}

                  {coords.map(({ x, y, pt, idx }) => {
                    const isSelected =
                      activeTrendPoint?.record.timestamp === pt.record.timestamp &&
                      activeTrendPoint?.record.partId === pt.record.partId;
                    return (
                      <g
                        key={`${pt.record.timestamp}-${idx}`}
                        className="monitor-svg-point"
                        onMouseEnter={() => setSelectedTrendIndex(idx)}
                        onClick={() => setSelectedTrendIndex(idx)}
                      >
                        <circle
                          cx={x}
                          cy={y}
                          r={isSelected ? 7 : 5}
                          fill={pt.skill === "reading" ? "#003c39" : "#c89b4b"}
                          stroke="#ffffff"
                          strokeWidth="2"
                        />
                        <text
                          x={x}
                          y={svgH - 6}
                          textAnchor="middle"
                          className="monitor-axis-label"
                        >
                          #{idx + 1}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {activeTrendPoint && (
                <div className="monitor-point-detail">
                  <span
                    className={`exam-skill-badge exam-skill-badge--${activeTrendPoint.skill}`}
                  >
                    {activeTrendPoint.skill.toUpperCase()}
                  </span>
                  <strong>
                    {activeTrendPoint.examTitle} • {activeTrendPoint.partTitle}
                  </strong>
                  <span>
                    {activeTrendPoint.record.score}/{activeTrendPoint.record.total} câu (
                    {activeTrendPoint.pct}%)
                  </span>
                  <span className="monitor-point-meta">
                    {activeTrendPoint.record.mode === "practice" ? "Luyện tập" : "Thi thử"} •{" "}
                    {formatDateTime(activeTrendPoint.record.timestamp)}
                  </span>
                </div>
              )}
            </>
          )}
        </article>

        {/* Grouped Bar Chart: Part 1-4 Breakdown */}
        <article className="monitor-card">
          <div className="monitor-card-head">
            <div>
              <h3>Hiệu suất theo từng Part (1 → 4)</h3>
              <p>So sánh tỷ lệ làm đúng trung bình ở mỗi dạng bài</p>
            </div>
          </div>

          <div className="monitor-bars-list">
            {partBreakdown.map((row) => (
              <div className="monitor-part-row" key={row.partNumber}>
                <div className="monitor-part-label">Part {row.partNumber}</div>
                <div className="monitor-part-tracks">
                  {skillFilter !== "listening" && (
                    <div className="monitor-bar-item">
                      <span className="monitor-bar-tag">Reading</span>
                      <div className="monitor-bar-track">
                        <div
                          className="monitor-bar-fill monitor-bar-fill--reading"
                          style={{ width: `${row.reading.pct ?? 0}%` }}
                        />
                      </div>
                      <span className="monitor-bar-val">
                        {row.reading.pct !== null
                          ? `${row.reading.pct}% (${row.reading.count})`
                          : "—"}
                      </span>
                    </div>
                  )}

                  {skillFilter !== "reading" && (
                    <div className="monitor-bar-item">
                      <span className="monitor-bar-tag">Listening</span>
                      <div className="monitor-bar-track">
                        <div
                          className="monitor-bar-fill monitor-bar-fill--listening"
                          style={{ width: `${row.listening.pct ?? 0}%` }}
                        />
                      </div>
                      <span className="monitor-bar-val">
                        {row.listening.pct !== null
                          ? `${row.listening.pct}% (${row.listening.count})`
                          : "—"}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>

      {/* Full 4-Part Chronological Results Table */}
      <FullExamResultsTable
        exams={exams}
        attempts={attempts}
        accounts={accounts}
        isAdmin={isAdmin}
        currentUsername={currentUsername}
        onJumpToExam={(examId) => onJumpToPart(examId, 0)}
      />

      {/* Exam Coverage Matrix */}
      <article className="monitor-card monitor-matrix-card">
        <div className="monitor-card-head">
          <div>
            <h3>Ma trận tiến độ từng bộ đề</h3>
            <p>
              Hiển thị điểm cao nhất ở mỗi Part — bấm trực tiếp vào ô Part để mở và luyện ngay.
            </p>
          </div>
          <div className="monitor-legend">
            <span className="monitor-legend-item">
              <i className="swatch swatch--high" /> ≥ 80%
            </span>
            <span className="monitor-legend-item">
              <i className="swatch swatch--mid" /> 60–79%
            </span>
            <span className="monitor-legend-item">
              <i className="swatch swatch--low" /> &lt; 60%
            </span>
            <span className="monitor-legend-item">
              <i className="swatch swatch--empty" /> Chưa làm
            </span>
          </div>
        </div>

        <div className="monitor-matrix-list">
          {examMatrix.map(({ exam, partCells, completedCount, avgBestPct }) => (
            <div className="monitor-matrix-row" key={exam.id}>
              <div className="monitor-matrix-info">
                <span className={`exam-skill-badge exam-skill-badge--${exam.skill}`}>
                  {exam.skill === "reading" ? "READING" : "LISTENING"}
                </span>
                <div>
                  <strong>{exam.title}</strong>
                  <small>
                    {completedCount}/{partCells.length} Part
                    {avgBestPct !== null ? ` • TB tốt nhất: ${avgBestPct}%` : ""}
                  </small>
                </div>
              </div>

              <div className="monitor-matrix-cells">
                {partCells.map((cell) => {
                  const tier = getScoreTier(cell.bestPct);
                  return (
                    <button
                      key={cell.partId}
                      type="button"
                      className={`monitor-cell monitor-cell--${tier}`}
                      onClick={() => onJumpToPart(exam.id, cell.partIdx)}
                      title={`Mở ${exam.title} - Part ${cell.partNumber}`}
                    >
                      <span className="monitor-cell-part">P{cell.partNumber}</span>
                      <span className="monitor-cell-score">
                        {cell.bestPct !== null ? `${cell.bestScoreLabel} (${cell.bestPct}%)` : "Chưa làm"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </article>

      {/* Recent Attempts Table */}
      {enrichedAttempts.length > 0 && (
        <article className="monitor-card monitor-history-card">
          <div className="monitor-card-head">
            <div>
              <h3>Lịch sử làm bài gần đây</h3>
              <p>Hiển thị tối đa 8 lượt làm bài mới nhất theo bộ lọc hiện tại</p>
            </div>
          </div>

          <div className="monitor-table-wrap">
            <table className="monitor-table">
              <thead>
                <tr>
                  <th>Thời gian</th>
                  <th>Bộ đề & Phần</th>
                  <th>Chế độ</th>
                  <th>Thời lượng</th>
                  <th>Kết quả</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {enrichedAttempts.slice(0, 8).map((item, i) => {
                  const tier = getScoreTier(item.pct);
                  return (
                    <tr key={`${item.record.timestamp}-${item.record.partId}-${i}`}>
                      <td>{formatDateTime(item.record.timestamp)}</td>
                      <td>
                        <strong>{item.examTitle}</strong> • {item.partTitle}
                      </td>
                      <td>
                        <span className="monitor-mode-tag">
                          {item.record.mode === "practice" ? "Luyện tập" : "Thi thử"}
                        </span>
                      </td>
                      <td>{formatDuration(item.record.durationSeconds)}</td>
                      <td>
                        <span className={`monitor-score-badge monitor-score-badge--${tier}`}>
                          {item.record.score}/{item.record.total} ({item.pct}%)
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="monitor-jump-btn"
                          onClick={() => onJumpToPart(item.record.examId, item.partIndex)}
                        >
                          Mở lại
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </article>
      )}
    </section>
  );
}
