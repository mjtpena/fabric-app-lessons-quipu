import type { ReactNode } from 'react';
import { BookOpen, CheckCircle2, Info, LineChart, PlusCircle, Sparkles, Waypoints } from 'lucide-react';

import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const ICONS: Record<string, ReactNode> = {
  '/': <Waypoints className="size-4" />,
  '/tie': <PlusCircle className="size-4" />,
  '/cords': <LineChart className="size-4" />,
  '/loom': <Sparkles className="size-4" />,
  '/untie': <CheckCircle2 className="size-4" />,
  '/yearbook': <BookOpen className="size-4" />,
  '/about': <Info className="size-4" />,
};

mountApp(
  {
    ...config,
    nav: config.nav.map((item) => ({ ...item, icon: ICONS[item.to] })),
  },
  <App />,
);
