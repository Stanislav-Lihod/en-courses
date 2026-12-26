import { NavLink, Outlet } from "react-router-dom";
import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  GraduationCap,
  MessageCircle,
  RotateCcw,
} from "lucide-react";

const navItems = [
  { to: "/", label: "Сегодня", icon: CalendarCheck, end: true },
  { to: "/course", label: "Курс", icon: BookOpen, end: false },
  { to: "/dialogues", label: "Диалоги", icon: MessageCircle, end: false },
  { to: "/review", label: "Повторение", icon: RotateCcw, end: false },
  { to: "/exams", label: "Экзамены", icon: GraduationCap, end: false },
  { to: "/progress", label: "Прогресс", icon: BarChart3, end: false },
];

export function Shell() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">En</span>
          <div>
            <div className="brand-name">English Course</div>
            <div className="brand-sub">A1 → B2</div>
          </div>
        </div>
        <nav className="nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
              >
                <Icon size={20} strokeWidth={2.2} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
        <div className="sidebar-note">
          Учись понемногу каждый день: правило, примеры, практика и повторение.
        </div>
      </aside>

      <div className="mobile-top">
        <div className="brand">
          <span className="brand-mark">En</span>
          <div className="brand-name">English Course</div>
        </div>
      </div>

      <main className="content">
        <Outlet />
      </main>

      <nav className="bottom-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `bottom-link${isActive ? " active" : ""}`}
            >
              <Icon size={21} strokeWidth={2.2} />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
