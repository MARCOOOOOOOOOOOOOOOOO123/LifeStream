'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import {
  Bell,
  CheckCheck,
  Trash2,
  RefreshCw,
  Zap,
  Filter,
  ExternalLink,
  Check,
  X,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

// ============================================================================
// TYPES
// ============================================================================

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  status: string;
  channel: string;
  priority: number;
  actionUrl: string | null;
  actionLabel: string | null;
  metadata: any;
  scheduledAt: string | null;
  sentAt: string | null;
  readAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

// ============================================================================
// HELPERS
// ============================================================================

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) return "À l'instant";
  if (minutes < 60) return `Il y a ${minutes} min`;
  if (hours < 24) return `Il y a ${hours}h`;
  if (days === 1) return 'Hier';
  if (days < 7) return `Il y a ${days} jours`;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

const TYPE_CONFIG: Record<string, { icon: string; label: string; color: string }> = {
  SUBSCRIPTION_REMINDER: { icon: '⏰', label: 'Rappel prélèvement', color: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300' },
  SUBSCRIPTION_DETECTED: { icon: '🔍', label: 'Abonnement détecté', color: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300' },
  SUBSCRIPTION_PRICE_CHANGE: { icon: '💰', label: 'Changement de prix', color: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' },
  TRIAL_ENDING: { icon: '⏳', label: 'Fin essai', color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300' },
  CONTACT_REMINDER: { icon: '👤', label: 'Rappel contact', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300' },
  BIRTHDAY_REMINDER: { icon: '🎂', label: 'Anniversaire', color: 'bg-pink-100 text-pink-700 dark:bg-pink-900 dark:text-pink-300' },
  SYSTEM: { icon: '⚙️', label: 'Système', color: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
};

const PRIORITY_LABELS: Record<number, { label: string; color: string }> = {
  0: { label: 'Basse', color: 'text-slate-400' },
  1: { label: 'Normale', color: 'text-slate-600' },
  2: { label: 'Haute', color: 'text-orange-600' },
  3: { label: 'Urgente', color: 'text-red-600' },
};

// ============================================================================
// PAGE
// ============================================================================

export default function NotificationsPage() {
  const { status } = useSession();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [unreadCount, setUnreadCount] = useState(0);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [generateResult, setGenerateResult] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'authenticated') {
      fetchNotifications();
    }
  }, [status, filter, page]);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '15',
        filter,
      });
      const res = await fetch(`/api/notifications?${params}`);
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 0);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (error) {
      console.error('Erreur chargement notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, readAt: new Date().toISOString(), status: 'READ' } : n)
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Erreur mark read:', error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await fetch('/api/notifications/read-all', { method: 'POST' });
      setNotifications(prev =>
        prev.map(n => ({ ...n, readAt: new Date().toISOString(), status: 'READ' }))
      );
      setUnreadCount(0);
    } catch (error) {
      console.error('Erreur mark all read:', error);
    }
  };

  const handleGenerateAlerts = async () => {
    try {
      setGenerating(true);
      setGenerateResult(null);
      const res = await fetch('/api/notifications/generate', { method: 'POST' });
      const data = await res.json();

      if (data.success) {
        setGenerateResult(
          data.notificationsCreated > 0
            ? `✅ ${data.notificationsCreated} alerte(s) créée(s) !`
            : '✅ Aucune nouvelle alerte à créer. Tout est à jour !'
        );
        fetchNotifications(); // Refresh
      } else {
        setGenerateResult('❌ Erreur lors de la génération');
      }
    } catch (error) {
      setGenerateResult('❌ Erreur serveur');
    } finally {
      setGenerating(false);
    }
  };

  if (status === 'loading' || loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex gap-3 animate-pulse">
                  <div className="w-10 h-10 bg-slate-200 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-slate-200 rounded w-1/3" />
                    <div className="h-3 bg-slate-100 rounded w-2/3" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Notifications
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            {unreadCount > 0
              ? `${unreadCount} notification${unreadCount > 1 ? 's' : ''} non lue${unreadCount > 1 ? 's' : ''}`
              : 'Toutes tes alertes et rappels'}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleGenerateAlerts}
            disabled={generating}
          >
            {generating ? (
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Zap className="mr-2 h-4 w-4" />
            )}
            Générer les alertes
          </Button>
          {unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
              <CheckCheck className="mr-2 h-4 w-4" />
              Tout marquer lu
            </Button>
          )}
        </div>
      </div>

      {/* Résultat génération */}
      {generateResult && (
        <div className={`p-3 rounded-lg border text-sm ${
          generateResult.startsWith('✅')
            ? 'bg-green-50 border-green-200 text-green-700 dark:bg-green-900/20 dark:border-green-800 dark:text-green-400'
            : 'bg-red-50 border-red-200 text-red-700 dark:bg-red-900/20 dark:border-red-800 dark:text-red-400'
        }`}>
          {generateResult}
        </div>
      )}

      {/* Filtres */}
      <div className="flex gap-2">
        {[
          { key: 'all', label: 'Toutes', count: total },
          { key: 'unread', label: 'Non lues', count: unreadCount },
          { key: 'read', label: 'Lues', count: total - unreadCount },
        ].map((f) => (
          <button
            key={f.key}
            onClick={() => { setFilter(f.key); setPage(1); }}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
              filter === f.key
                ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {f.label}
            {f.count > 0 && (
              <span className="ml-1 text-xs opacity-70">({f.count})</span>
            )}
          </button>
        ))}
      </div>

      {/* Liste */}
      {notifications.length === 0 ? (
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="rounded-full bg-slate-100 p-4 dark:bg-slate-800">
                <Bell className="h-8 w-8 text-slate-400" />
              </div>
              <h3 className="mt-4 text-lg font-semibold">
                {filter === 'unread' ? 'Aucune notification non lue' : 'Aucune notification'}
              </h3>
              <p className="mt-2 text-sm text-slate-500 max-w-sm">
                {filter === 'unread'
                  ? 'Toutes vos notifications ont été lues !'
                  : 'Les alertes de prélèvement et rappels apparaîtront ici. Cliquez sur "Générer les alertes" pour créer des notifications.'}
              </p>
              {filter === 'all' && (
                <Button className="mt-4" onClick={handleGenerateAlerts} disabled={generating}>
                  <Zap className="mr-2 h-4 w-4" />
                  Générer les alertes
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {notifications.map((notif) => {
            const typeConfig = TYPE_CONFIG[notif.type] || TYPE_CONFIG.SYSTEM;
            const priorityConfig = PRIORITY_LABELS[notif.priority] || PRIORITY_LABELS[1];
            const isUnread = !notif.readAt;

            return (
              <Card
                key={notif.id}
                className={`transition-all ${
                  isUnread
                    ? 'border-l-4 border-l-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/10'
                    : 'opacity-75'
                }`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-4">
                    {/* Icône */}
                    <div className="text-2xl flex-shrink-0 mt-0.5">
                      {typeConfig.icon}
                    </div>

                    {/* Contenu */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className={`text-sm font-semibold ${isUnread ? 'text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'}`}>
                            {notif.title}
                          </p>
                          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                            {notif.message}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {isUnread && (
                            <button
                              onClick={() => handleMarkRead(notif.id)}
                              className="p-1 text-slate-400 hover:text-green-500 rounded transition-colors"
                              title="Marquer comme lu"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Meta */}
                      <div className="flex items-center gap-3 mt-2 flex-wrap">
                        <Badge variant="secondary" className={`text-[10px] ${typeConfig.color}`}>
                          {typeConfig.label}
                        </Badge>

                        {notif.priority >= 2 && (
                          <span className={`text-[10px] font-semibold ${priorityConfig.color}`}>
                            ● {priorityConfig.label}
                          </span>
                        )}

                        <span className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatDate(notif.createdAt)}
                        </span>

                        {notif.actionUrl && (
                          <button
                            onClick={() => {
                              handleMarkRead(notif.id);
                              router.push(notif.actionUrl!);
                            }}
                            className="text-[10px] text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-0.5"
                          >
                            <ExternalLink className="h-3 w-3" />
                            {notif.actionLabel || 'Voir'}
                          </button>
                        )}

                        {isUnread && (
                          <span className="w-2 h-2 bg-indigo-500 rounded-full" />
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page <= 1}
          >
            ← Précédent
          </Button>
          <span className="text-sm text-slate-400">
            Page {page} sur {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
          >
            Suivant →
          </Button>
        </div>
      )}
    </div>
  );
}
