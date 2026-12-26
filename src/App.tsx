import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Shell } from "~/components/Shell";
import { TodayScreen } from "~/screens/TodayScreen";
import { CourseScreen } from "~/screens/CourseScreen";
import { DialoguesScreen } from "~/screens/DialoguesScreen";
import { DialogueScreen } from "~/screens/DialogueScreen";
import { LessonScreen } from "~/screens/LessonScreen";
import { ReviewScreen } from "~/screens/ReviewScreen";
import { ExamsScreen } from "~/screens/ExamsScreen";
import { ExamScreen } from "~/screens/ExamScreen";
import { ExamResultScreen } from "~/screens/ExamResultScreen";
import { ProgressScreen } from "~/screens/ProgressScreen";

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<TodayScreen />} />
          <Route path="course" element={<CourseScreen />} />
          <Route path="course/:levelId" element={<CourseScreen />} />
          <Route path="dialogues" element={<DialoguesScreen />} />
          <Route path="dialogues/:dialogueId" element={<DialogueScreen />} />
          <Route path="lesson/:lessonId" element={<LessonScreen />} />
          <Route path="review" element={<ReviewScreen />} />
          <Route path="exams" element={<ExamsScreen />} />
          <Route path="exam/:examId" element={<ExamScreen />} />
          <Route path="exam-result/:attemptId" element={<ExamResultScreen />} />
          <Route path="progress" element={<ProgressScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
