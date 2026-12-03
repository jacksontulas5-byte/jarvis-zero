import React from 'react';
import { Brain, Home, MessageSquareText, Settings } from 'lucide-react';

export type BottomNavTab = 'home' | 'chats' | 'memory' | 'settings';

interface BottomNavBarProps {
  activeTab: BottomNavTab | null;
  onSelectHome: () => void;
  onSelectChats: () => void;
  onSelectMemory: () => void;
  onSelectSettings: () => void;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onSelectHome,
  onSelectChats,
  onSelectMemory,
  onSelectSettings,
}) => {
  const items: Array<{
    id: BottomNavTab;
    label: string;
    icon: React.ReactNode;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: 'Home',
      icon: <Home className="w-5 h-5" />,
      onClick: onSelectHome,
    },
    {
      id: 'chats',
      label: 'Chats',
      icon: <MessageSquareText className="w-5 h-5" />,
      onClick: onSelectChats,
    },
    {
      id: 'memory',
      label: 'Memory',
      icon: <Brain className="w-5 h-5" />,
      onClick: onSelectMemory,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <Settings className="w-5 h-5" />,
      onClick: onSelectSettings,
    },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="shrink-0 z-30 border-t border-slate-200 dark:border-sky-400/25 bg-white dark:bg-[#040a16] shadow-[0_-8px_24px_rgba(2,6,23,0.12)] dark:shadow-[0_-10px_28px_rgba(2,6,23,0.85)] pb-safe"
    >
      <div className="mx-auto max-w-2xl grid grid-cols-4 items-stretch h-[58px]">
        {items.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-h-[48px] px-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 ${
                isActive
                  ? 'text-sky-600 dark:text-[#38BDF8]'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 -translate-x-1/2 h-[2.5px] w-11 rounded-b-full bg-sky-500 dark:bg-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.85)]"
                />
              )}
              <span
                className={
                  isActive
                    ? 'dark:drop-shadow-[0_0_10px_rgba(56,189,248,0.7)]'
                    : ''
                }
              >
                {item.icon}
              </span>
              <span className="text-[11px] font-medium tracking-tight whitespace-nowrap leading-none">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
