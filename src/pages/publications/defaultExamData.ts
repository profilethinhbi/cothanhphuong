import type { ExamSet } from "./examTypes";
import { LISTENING_TEST_1 } from "./exams/listeningTest1";
import { LISTENING_TEST_2 } from "./exams/listeningTest2";
import { LISTENING_TEST_3 } from "./exams/listeningTest3";
import { LISTENING_TEST_6 } from "./exams/listeningTest6";
import { LISTENING_TEST_7 } from "./exams/listeningTest7";
import { READING_TEST_1 } from "./exams/readingTest1";
import { READING_TEST_2 } from "./exams/readingTest2";
import { READING_TEST_3 } from "./exams/readingTest3";
import { READING_TEST_6 } from "./exams/readingTest6";
import { READING_TEST_7 } from "./exams/readingTest7";

export const DEFAULT_EXAM_SETS: ExamSet[] = [
  READING_TEST_1,
  READING_TEST_2,
  READING_TEST_3,
  READING_TEST_6,
  READING_TEST_7,
  LISTENING_TEST_1,
  LISTENING_TEST_2,
  LISTENING_TEST_3,
  LISTENING_TEST_6,
  LISTENING_TEST_7,
];
