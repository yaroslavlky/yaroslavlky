import type { Language } from '../i18n';

interface Project {
  name: string;
  description: Record<Language, string>;
  href: string;
  docs?: Record<Language, string>;
  tags: string[];
}

export const projects: Project[] = [
  {
    name: 'Threadly',
    description: {
      en: 'Typed worker tasks for browsers and Node.js, with bounded concurrency, cancellation, and explicit memory ownership.',
      ru: 'Типизированные задачи для воркеров в браузере и Node.js с контролем параллелизма, отменой и управлением владением памятью.',
    },
    href: 'https://github.com/yaroslavlky/threadlyjs',
    docs: {
      en: 'https://yaroslavlky.github.io/threadlyjs/',
      ru: 'https://yaroslavlky.github.io/threadlyjs/ru/',
    },
    tags: ['TypeScript', 'Node.js', 'Web Workers'],
  },
  {
    name: 'Erivo',
    description: {
      en: 'Self-hosted error tracking and observability with Sentry SDK compatibility, traces, logs, and MCP.',
      ru: 'Self-hosted платформа для отслеживания ошибок и observability с поддержкой Sentry SDK, трассировок, логов и MCP.',
    },
    href: 'https://github.com/yaroslavlky/erivo',
    docs: {
      en: 'https://yaroslavlky.github.io/erivo/docs/',
      ru: 'https://yaroslavlky.github.io/erivo/docs/',
    },
    tags: ['Python', 'FastAPI', 'React', 'PostgreSQL'],
  },
  {
    name: 'Mink',
    description: {
      en: 'A cross-platform terminal command palette for discovering repository tasks, running typed pipelines, and managing local services.',
      ru: 'Кроссплатформенная палитра команд в терминале: поиск задач репозитория, запуск типизированных пайплайнов и управление локальными сервисами.',
    },
    href: 'https://github.com/yaroslavlky/mink',
    docs: {
      en: 'https://yaroslavlky.github.io/mink/',
      ru: 'https://yaroslavlky.github.io/mink/ru/',
    },
    tags: ['Node.js', 'CLI', 'DevTools', 'MCP'],
  },
  {
    name: 'Chromium Frame Seek Optimization',
    description: {
      en: 'A Chromium performance patch that reduced median per-frame transition time from 6.8 ms to 0.3 ms in a prepared benchmark. Presented at PiterJS #92.',
      ru: 'Патч для Chromium: медианное время перехода между кадрами на подготовленном бенчмарке снизилось с 6,8 до 0,3 мс. Представлен на PiterJS #92.',
    },
    href: 'https://github.com/yaroslavlky/chromium-frame-seek-optimization',
    tags: ['Chromium', 'Performance', 'C++'],
  },
];

export const experience = [
  { company: 'Yandex', role: 'Frontend Engineer', period: '2026', detail: { en: 'B2B device management, typed API integration, Playwright E2E infrastructure, and release automation.', ru: 'B2B-интерфейсы управления устройствами, типизированная интеграция API, E2E-тесты на Playwright и автоматизация релизов.' } },
  { company: 'Skazkisomnoi', role: 'Frontend / Full-Stack Developer', period: '2025–2026', detail: { en: 'Checkout and payments, Nuxt BFF, production diagnostics, and a fix for an SSR memory leak.', ru: 'Оформление заказов и платежи, Nuxt BFF, диагностика продакшена и устранение утечки памяти SSR.' } },
  { company: 'Artlogo', role: 'Frontend Engineer', period: '2024–2025', detail: { en: 'Storefront performance, AI product prototyping, and component library development.', ru: 'Производительность интернет-магазина, прототипирование AI-продукта и развитие библиотеки компонентов.' } },
];
