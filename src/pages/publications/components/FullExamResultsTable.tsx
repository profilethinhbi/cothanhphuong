import { useMemo, useState } from "react";

import type { ExamAccount } from "@/features/auth/accounts";
import {
  buildFullExamResults,
  formatDateTime,
  formatDuration,
  getScoreTier,
} from "../examAnalytics";
import type { FullExamResult } from "../examAnalytics";
import type { AttemptRecord, ExamSet, ExamSkill } from "../examTypes";
import "./FullExamResultsTable.css";

interface FullExamResultsTableProps {
  exams: ExamSet[];
  attempts: AttemptRecord[];
  accounts: ExamAccount[];
  isAdmin: boolean;
  currentUsername?: string;
  onJumpToExam?: (examId: string) => void;
  title?: string;
  subtitle?: string;
  compactHeader?: boolean;
}

type StatusView = "completed" | "in_progress" | "all";
type SortOrder = "newest" | "oldest";

function formatModeLabel(mode: FullExamResult["modeSummary"]): string {
  if (mode === "exam") return "Thi thử";
  if (mode === "practice") return "Luyện tập";
  return "Kết hợp";
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Chronological summary table tracking students after they finish all 4 parts
 * of an exam (plus an optional filter to view in-progress 1-3 part exams).
 */
export default function FullExamResultsTable({
  exams,
  attempts,
  accounts,
  isAdmin,
  currentUsername,
  onJumpToExam,
  title = "Bảng kết quả tổng hợp theo thời gian (Đủ 4 Part)",
  subtitle = "Tự động tổng hợp ngay khi học viên làm xong đủ 4/4 Part của một bộ đề.",
  compactHeader = false,
}: FullExamResultsTableProps) {
  const [statusView, setStatusView] = useState<StatusView>("completed");
  const [skillFilter, setSkillFilter] = useState<"all" | ExamSkill>("all");
  const [studentFilter, setStudentFilter] = useState<string>("all");
  const [examFilter, setExamFilter] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");

  const normalizedSelf = currentUsername?.trim().toLowerCase();

  const { completed, inProgress } = useMemo(
    () => buildFullExamResults(attempts, exams, accounts),
    [attempts, exams, accounts]
  );

  // Scope visible rows: non-admins only view their own results
  const scopedCompleted = useMemo(() => {
    if (isAdmin || !normalizedSelf) return completed;
    return completed.filter((row) => row.username === normalizedSelf);
  }, [completed, isAdmin, normalizedSelf]);

  const scopedInProgress = useMemo(() => {
    if (isAdmin || !normalizedSelf) return inProgress;
    return inProgress.filter((row) => row.username === normalizedSelf);
  }, [inProgress, isAdmin, normalizedSelf]);

  const studentOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of accounts) {
      map.set(acc.username.trim().toLowerCase(), acc.displayName);
    }
    for (const row of [...scopedCompleted, ...scopedInProgress]) {
      if (!map.has(row.username)) {
        map.set(row.username, row.displayName);
      }
    }
    return Array.from(map.entries()).map(([username, displayName]) => ({
      username,
      displayName,
    }));
  }, [accounts, scopedCompleted, scopedInProgress]);

  const filteredRows = useMemo(() => {
    const base =
      statusView === "completed"
        ? scopedCompleted
        : statusView === "in_progress"
          ? scopedInProgress
          : [...scopedCompleted, ...scopedInProgress];

    const list = base.filter((row) => {
      if (skillFilter !== "all" && row.skill !== skillFilter) return false;
      if (examFilter !== "all" && row.examId !== examFilter) return false;
      if (isAdmin && studentFilter !== "all" && row.username !== studentFilter) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const ta = new Date(a.completedAt).getTime();
      const tb = new Date(b.completedAt).getTime();
      const diff = (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
      return sortOrder === "newest" ? diff : -diff;
    });
  }, [
    statusView,
    scopedCompleted,
    scopedInProgress,
    skillFilter,
    examFilter,
    isAdmin,
    studentFilter,
    sortOrder,
  ]);

  const summary = useMemo(() => {
    const completedRows = filteredRows.filter((r) => r.status === "completed");
    const uniqueStudents = new Set(completedRows.map((r) => r.username));
    const totalScore = completedRows.reduce((s, r) => s + r.totalScore, 0);
    const totalQ = completedRows.reduce((s, r) => s + r.totalQuestions, 0);
    const avgPct = totalQ > 0 ? Math.round((totalScore / totalQ) * 100) : null;
    const passed70Count = completedRows.filter((r) => r.pct >= 70).length;

    return {
      completedCount: completedRows.length,
      uniqueStudentsCount: uniqueStudents.size,
      avgPct,
      passed70Count,
    };
  }, [filteredRows]);

  const handleExportCsv = () => {
    const header = [
      "Thoi gian hoan thanh",
      "Tai khoan",
      "Ho ten",
      "Ky nang",
      "Bo de",
      "Lan lam",
      "Trang thai",
      "Part 1",
      "Part 2",
      "Part 3",
      "Part 4",
      "Tong diem",
      "Ty le (%)",
      "Thoi gian lam",
      "Che do",
    ];

    const rows = filteredRows.map((row) => {
      const partLabels = [0, 1, 2, 3].map((idx) => {
        const cell = row.parts[idx];
        return cell ? `${cell.score}/${cell.total}` : "Chua lam";
      });
      return [
        formatDateTime(row.completedAt),
        row.username,
        row.displayName,
        row.skill.toUpperCase(),
        row.examTitle,
        `#${row.roundNumber}`,
        row.status === "completed"
          ? `Du ${row.completedPartsCount}/${row.totalPartsCount} Part`
          : `Dang lam ${row.completedPartsCount}/${row.totalPartsCount} Part`,
        ...partLabels,
        `${row.totalScore}/${row.totalQuestions}`,
        `${row.pct}%`,
        formatDuration(row.totalDurationSeconds),
        formatModeLabel(row.modeSummary),
      ];
    });

    const csvContent =
      "\uFEFF" +
      [header, ...rows]
        .map((line) => line.map(escapeCsvCell).join(","))
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ket-qua-tong-4-part-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="full-res-card" aria-label={title}>
      <div className={`full-res-head ${compactHeader ? "full-res-head--compact" : ""}`}>
        <div>
          <h3 className="full-res-title">{title}</h3>
          <p className="full-res-sub">{subtitle}</p>
        </div>

        <div className="full-res-head-actions">
          <button
            type="button"
            className="full-res-btn full-res-btn--ghost"
            onClick={() =>
              setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"))
            }
          >
            {sortOrder === "newest" ? "↓ Mới nhất trước" : "↑ Cũ nhất trước"}
          </button>

          {isAdmin && filteredRows.length > 0 && (
            <button
              type="button"
              className="full-res-btn full-res-btn--outline"
              onClick={handleExportCsv}
            >
              Xuất bảng điểm (.CSV)
            </button>
          )}
        </div>
      </div>

      {/* Filters Row */}
      <div className="full-res-filters">
        <div className="full-res-status-pills">
          <button
            type="button"
            className={`full-res-pill ${statusView === "completed" ? "is-active" : ""}`}
            onClick={() => setStatusView("completed")}
          >
            Đủ 4 Part ({scopedCompleted.length})
          </button>
          <button
            type="button"
            className={`full-res-pill ${statusView === "in_progress" ? "is-active" : ""}`}
            onClick={() => setStatusView("in_progress")}
          >
            Đang làm dở ({scopedInProgress.length})
          </button>
          <button
            type="button"
            className={`full-res-pill ${statusView === "all" ? "is-active" : ""}`}
            onClick={() => setStatusView("all")}
          >
            Tất cả ({scopedCompleted.length + scopedInProgress.length})
          </button>
        </div>

        <div className="full-res-selects">
          {isAdmin && (
            <select
              className="full-res-select"
              value={studentFilter}
              onChange={(e) => setStudentFilter(e.target.value)}
              aria-label="Lọc theo học viên"
            >
              <option value="all">Tất cả học viên ({studentOptions.length})</option>
              {studentOptions.map((st) => (
                <option key={st.username} value={st.username}>
                  {st.displayName} ({st.username})
                </option>
              ))}
            </select>
          )}

          <select
            className="full-res-select"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value as "all" | ExamSkill)}
            aria-label="Lọc theo kỹ năng"
          >
            <option value="all">Cả Reading & Listening</option>
            <option value="reading">Reading</option>
            <option value="listening">Listening</option>
          </select>

          <select
            className="full-res-select"
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            aria-label="Lọc theo bộ đề"
          >
            <option value="all">Tất cả bộ đề ({exams.length})</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick Summary Bar */}
      <div className="full-res-summary">
        <div className="full-res-kpi">
          <span>Số lượt đủ 4 Part</span>
          <strong>{summary.completedCount}</strong>
        </div>
        {isAdmin && (
          <div className="full-res-kpi">
            <span>Học viên hoàn thành</span>
            <strong>{summary.uniqueStudentsCount}</strong>
          </div>
        )}
        <div className="full-res-kpi">
          <span>Điểm TB trọn đề</span>
          <strong>{summary.avgPct !== null ? `${summary.avgPct}%` : "—"}</strong>
        </div>
        <div className="full-res-kpi">
          <span>Đạt mức ≥ 70%</span>
          <strong>{summary.passed70Count}</strong>
        </div>
      </div>

      {/* Table */}
      {filteredRows.length === 0 ? (
        <div className="full-res-empty">
          {statusView === "completed" ? (
            <>
              Chưa có lượt làm bài nào hoàn thành đủ <strong>4/4 Part</strong> theo bộ lọc hiện tại.
              Sau khi học viên nộp đủ Part 1 → Part 4 của một đề, kết quả tổng theo thời gian sẽ tự động xuất hiện tại đây.
            </>
          ) : (
            "Không có dữ liệu phù hợp với bộ lọc hiện tại."
          )}
        </div>
      ) : (
        <div className="full-res-table-wrap">
          <table className="full-res-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Học viên</th>
                <th>Bộ đề</th>
                <th>Part 1</th>
                <th>Part 2</th>
                <th>Part 3</th>
                <th>Part 4</th>
                <th>Tổng kết quả</th>
                <th>Thời lượng</th>
                <th>Chế độ</th>
                {onJumpToExam && <th />}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => {
                const overallTier =
                  row.status === "completed" ? getScoreTier(row.pct) : "empty";
                return (
                  <tr
                    key={row.id}
                    className={
                      row.status === "in_progress" ? "full-res-row--partial" : ""
                    }
                  >
                    <td className="full-res-time-cell">
                      <strong>{formatDateTime(row.completedAt)}</strong>
                      {row.startedAt !== row.completedAt && (
                        <small>Bắt đầu: {formatDateTime(row.startedAt)}</small>
                      )}
                    </td>

                    <td>
                      <div className="full-res-student">
                        <strong>{row.displayName}</strong>
                        <span>@{row.username}</span>
                      </div>
                    </td>

                    <td>
                      <div className="full-res-exam-cell">
                        <span
                          className={`exam-skill-badge exam-skill-badge--${row.skill}`}
                        >
                          {row.skill === "reading" ? "READING" : "LISTENING"}
                        </span>
                        <div>
                          <strong>{row.examTitle}</strong>
                          <small>
                            {row.status === "completed"
                              ? `Đủ ${row.completedPartsCount}/${row.totalPartsCount} Part${
                                  row.roundNumber > 1 ? ` • Lần ${row.roundNumber}` : ""
                                }`
                              : `Đang làm ${row.completedPartsCount}/${row.totalPartsCount} Part`}
                          </small>
                        </div>
                      </div>
                    </td>

                    {[0, 1, 2, 3].map((idx) => {
                      const cell = row.parts[idx];
                      if (!cell) {
                        return (
                          <td key={idx}>
                            <span className="full-res-part-chip is-missing">—</span>
                          </td>
                        );
                      }
                      const tier = getScoreTier(cell.pct);
                      return (
                        <td key={idx}>
                          <span
                            className={`full-res-part-chip is-${tier}`}
                            title={`Part ${cell.partNumber}: ${cell.score}/${cell.total} (${cell.pct}%) • ${formatDateTime(cell.timestamp)}`}
                          >
                            {cell.score}/{cell.total}
                          </span>
                        </td>
                      );
                    })}

                    <td>
                      {row.status === "completed" ? (
                        <span className={`full-res-total-badge is-${overallTier}`}>
                          {row.totalScore}/{row.totalQuestions} ({row.pct}%)
                        </span>
                      ) : (
                        <span className="full-res-total-badge is-partial">
                          {row.totalScore}/{row.answeredQuestionsTotal} (tạm tính)
                        </span>
                      )}
                    </td>

                    <td className="full-res-duration">
                      {formatDuration(row.totalDurationSeconds)}
                      {row.totalDurationSeconds !== undefined &&
                        row.timedPartsCount < row.completedPartsCount && (
                          <small>
                            {row.timedPartsCount}/{row.completedPartsCount} Part bấm giờ
                          </small>
                        )}
                    </td>

                    <td>
                      <span className="monitor-mode-tag">
                        {formatModeLabel(row.modeSummary)}
                      </span>
                    </td>

                    {onJumpToExam && (
                      <td>
                        <button
                          type="button"
                          className="monitor-jump-btn"
                          onClick={() => onJumpToExam(row.examId)}
                        >
                          Mở đề
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
