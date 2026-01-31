'use client';

import { useEffect, useState, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Bell, Search, Menu, X, Check, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar } from '@/components/ui/avatar';

interface HeaderProps {
  onMenuClick?: () => void;
}

interface QuickNotification {
  id: string;
  title: string;
  message: string;
  type: string;
  priority: number;
  actionUrl: string | null;
  createdAt: string;
  readAt: string | null;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { data: session } = useSession();
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const [notifications, setNotifications] = useState<QuickNotification[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Fetch unread count on mount + interval
  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000); // toutes les 30s
    return () => clearInterval(interval);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchUnreadCount = async () => {
    try {
      const res = await fetch('/api/notifications/count');
      if (res.ok) {
        const data = await res.json();
        setUnreadCount(data.unread || 0);
      }
    } catch {
      // silently fail
    }
  };

  const fetchQuickNotifications = async () => {
    try {
      setLoadingNotifs(true);
      const res = await fetch('/api/notifications?limit=5&filter=unread');
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch {
      // silently fail
    } finally {
      setLoadingNotifs(false);
    }
  };

  const handleBellClick = () => {
    if (!showDropdown) {
      fetchQuickNotifications();
    }
    setShowDropdown(!showDropdown);
  };

  const handleMarkRead = async (id: string) => {
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      setNotifications(prev => prev.filter(n => n.id !== id));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch {
      // silently fail
    }
  };

  const handleViewAll = () => {
    setShowDropdown(false);
    router.push('/notifications');
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'SUBSCRIPTION_REMINDER': return '⏰';
      case 'SUBSCRIPTION_DETECTED': return '🔍';
      case 'SUBSCRIPTION_PRICE_CHANGE': return '💰';
      case 'TRIAL_ENDING': return '⏳';
      case 'CONTACT_REMINDER': return '👤';
      case 'BIRTHDAY_REMINDER': return '🎂';
      default: return '🔔';
    }
  };

  const formatTimeAgo = (date: string) => {
    const diff = Date.now() - new Date(date).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "à l'instant";
    if (minutes < 60) return `il y a ${minutes}min`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `il y a ${hours}h`;
    const days = Math.floor(hours / 24);
    return `il y a ${days}j`;
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/80 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/80 lg:px-6">
      {/* Mobile menu button */}
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onMenuClick}
      >
        <Menu className="h-5 w-5" />
      </Button>

      {/* Search */}
      <div className="hidden md:flex flex-1 max-w-md">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            type="search"
            placeholder="Rechercher..."
            className="pl-10 bg-slate-50 border-slate-200 dark:bg-slate-900 dark:border-slate-800"
          />
        </div>
      </div>

      {/* Right side */}
      <div className="flex items-center gap-3">
        {/* Notifications Bell */}
        <div className="relative" ref={dropdownRef}>
          <Button
            variant="ghost"
            size="icon"
            className="relative"
            onClick={handleBellClick}
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Button>

          {/* Dropdown */}
          {showDropdown && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-lg overflow-hidden z-50">
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Notifications
                  {unreadCount > 0 && (
                    <span className="ml-2 text-xs font-normal text-slate-400">
                      ({unreadCount} non lues)
                    </span>
                  )}
                </h3>
                <button
                  onClick={() => setShowDropdown(false)}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Liste */}
              <div className="max-h-80 overflow-y-auto">
                {loadingNotifs ? (
                  <div className="px-4 py-8 text-center">
                    <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center">
                    <Bell className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">Aucune notification</p>
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800 border-b border-slate-50 dark:border-slate-800 last:border-0"
                    >
                      <span className="text-lg flex-shrink-0 mt-0.5">
                        {getTypeIcon(notif.type)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {notif.title}
                        </p>
                        <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                          {notif.message}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] text-slate-400">
                            {formatTimeAgo(notif.createdAt)}
                          </span>
                          {notif.actionUrl && (
                            <button
                              onClick={() => {
                                handleMarkRead(notif.id);
                                router.push(notif.actionUrl!);
                                setShowDropdown(false);
                              }}
                              className="text-[10px] text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-0.5"
                            >
                              <ExternalLink className="h-2.5 w-2.5" />
                              Voir
                            </button>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => handleMarkRead(notif.id)}
                        className="text-slate-300 hover:text-green-500 flex-shrink-0 mt-1"
                        title="Marquer comme lu"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              <div className="border-t border-slate-100 dark:border-slate-800 px-4 py-2.5">
                <button
                  onClick={handleViewAll}
                  className="w-full text-center text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                >
                  Voir toutes les notifications →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User */}
        <div className="flex items-center gap-3">
          <Avatar
            src={session?.user?.image}
            fallback={session?.user?.name || session?.user?.email || '?'}
            size="md"
          />
          <div className="hidden md:block">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {session?.user?.name || 'Utilisateur'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {session?.user?.email}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
