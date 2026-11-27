import { Route, Routes } from 'react-router-dom';

import { AboutPage } from './pages/AboutPage';
import { HomePage } from './pages/HomePage';
import { LessonLoomPage } from './pages/LessonLoomPage';
import { ReadCordsPage } from './pages/ReadCordsPage';
import { TieKnotPage } from './pages/TieKnotPage';
import { UntiePage } from './pages/UntiePage';
import { YearBookPage } from './pages/YearBookPage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/tie" element={<TieKnotPage />} />
      <Route path="/cords" element={<ReadCordsPage />} />
      <Route path="/loom" element={<LessonLoomPage />} />
      <Route path="/untie" element={<UntiePage />} />
      <Route path="/yearbook" element={<YearBookPage />} />
      <Route path="/about" element={<AboutPage />} />
    </Routes>
  );
}
