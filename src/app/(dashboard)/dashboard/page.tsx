'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  CreditCard,
  Users,
  Bell,
  TrendingUp,
  Calendar,
  ArrowRight,
  Zap,
  Mail,
  RefreshCw,
  Search,
  AlertCircle,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

// ============================================================================
// TYPES
// ============================================================================

interface DashboardSummary {
  connections: {
    total: number;
    active: number;
    lastSync: string | null;
    gmailEmail: string | null;
  };
  emails: {
    total: number;
    subscriptions: number;
    receipts: number;
    newsletters: number;
    unprocessed: number;
    recent: RecentEmail[];
  };
  subscriptions: {
    total: number;
    totalMonthly: number;
    totalYearly: number;
    unconfirmed: number;
    upcoming: UpcomingSubscription[];
    upcomingTotal: number;
    upcomingCount: number;
    byCategory: Record<string, { count: number; amount: number }>;
  };
  contacts: {
    total: number;
    important: number;
  };
  notifications: {
    unread: number;
  };
}

interface RecentEmail {
  id: string;
  fromEmail: string;
  fromName: string | null;
  subject: string;
  snippet: string | null;
  receivedAt: string;
  isSubscription: boolean;
  isReceipt: boolean;
  isNewsletter: boolean;
}

interface UpcomingSubscription {
  id: string;
  name: string;
  provider: string;
  amount: number;
  currency: string;
  nextBillingDate: string;
  category: string;
  logoUrl: string | null;
  daysUntil: number;
}

// ============================================================================
// HELPERS
// ============================================================================

function formatCurrency(amount: number, currency: string = 'EUR'): string {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(amount);
}

function formatRelativeDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / (1000 * 60));
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));

  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  if (hours < 24) return `il y a ${hours}h`;
  if (days === 1) return 'Hier';
  if (days < 7) return `il y a ${days} jours`;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function getInitials(name: string | null, email: string): string {
  if (name) return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  return email[0].toUpperCase();
}

const AVATAR_COLORS = [
  'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-orange-500',
  'bg-pink-500', 'bg-teal-500', 'bg-indigo-500', 'bg-red-500',
];

function getAvatarColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

const CATEGORY_LABELS: Record<string, { emoji: string; label: string }> = {
  STREAMING: { emoji: '🎬', label: 'Streaming' },
  SOFTWARE: { emoji: '💻', label: 'Logiciels' },
  GAMING: { emoji: '🎮', label: 'Gaming' },
  NEWS_MEDIA: { emoji: '📰', label: 'Presse' },
  CLOUD_STORAGE: { emoji: '☁️', label: 'Cloud' },
  FINANCE: { emoji: '🏦', label: 'Finance' },
  TELECOM: { emoji: '📱', label: 'Télécom' },
  UTILITIES: { emoji: '⚡', label: 'Énergie' },
  HEALTH_FITNESS: { emoji: '💪', label: 'Sport' },
  EDUCATION: { emoji: '📚', label: 'Éducation' },
  SHOPPING: { emoji: '🛒', label: 'Shopping' },
  FOOD_DELIVERY: { emoji: '🍕', label: 'Livraison' },
  TRANSPORTATION: { emoji: '🚆', label: 'Transport' },
  OTHER: { emoji: '📦', label: 'Autre' },
};

// ============================================================================
// PAGE
// ============================================================================

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'authenticated') {
      fetchSummary();
    }
  }, [status]);

  const fetchSummary = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch('/api/dashboard/summary');
      if (!res.ok) throw new Error('Erreur serveur');
      const data = await res.json();
      setSummary(data.summary);
    } catch (err) {
      console.error('Erreur dashboard:', err);
      setError('Impossible de charger le tableau de bord');
    } finally {
      setLoading(false);
    }
  };

  const firstName = session?.user?.name?.split(' ')[0] || 'là';

  // Loading skeleton
  if (status === 'loading' || loading) {
    return (
      <div className="space-y-6">
        <div>
          <div className="h-8 w-56 bg-slate-200 rounded animate-pulse" />
          <div className="h-4 w-40 bg-slate-100 rounded mt-2 animate-pulse" />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="pt-6">
                <div className="h-4 w-20 bg-slate-200 rounded mb-3 animate-pulse" />
                <div className="h-8 w-16 bg-slate-200 rounded animate-pulse" />
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card><CardContent className="h-64 animate-pulse" /></Card>
          <Card><CardContent className="h-64 animate-pulse" /></Card>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <AlertCircle className="h-12 w-12 text-red-400 mb-4" />
        <p className="text-slate-600 mb-4">{error}</p>
        <Button onClick={fetchSummary} variant="outline">
          <RefreshCw className="mr-2 h-4 w-4" />
          Réessayer
        </Button>
      </div>
    );
  }

  if (!summary) return null;

  const greeting = (() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Bonjour';
    if (hour < 18) return 'Bon après-midi';
    return 'Bonsoir';
  })();

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {greeting}, {firstName} 👋
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Voici un aperçu de ta vie numérique
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={fetchSummary}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Actualiser
          </Button>
          <Button asChild>
            <Link href="/connections">
              <Zap className="mr-2 h-4 w-4" />
              Connecter un service
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats Cards - DONNÉES RÉELLES */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.push('/messages')}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">
              Emails synchronisés
            </CardTitle>
            <Mail className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.emails.total}</div>
            <p className="text-xs text-slate-500">
              {summary.connections.lastSync
                ? `Sync: ${formatRelativeDate(summary.connections.lastSync)}`
                : 'Non synchronisé'}
            </p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.push('/subscriptions')}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">
              Abonnements actifs
            </CardTitle>
            <CreditCard className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary.subscriptions.total}</div>
            <p className="text-xs text-slate-500">
              {summary.subscriptions.unconfirmed > 0
                ? `${summary.subscriptions.unconfirmed} à confirmer`
                : summary.subscriptions.total > 0 ? 'Tous confirmés' : 'actifs ce mois'}
            </p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.push('/subscriptions')}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">
              Dépenses mensuelles
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(summary.subscriptions.totalMonthly)}
            </div>
            <p className="text-xs text-slate-500">
              {formatCurrency(summary.subscriptions.totalYearly)}/an
            </p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => router.push('/subscriptions')}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">
              À venir (7 jours)
            </CardTitle>
            <Calendar className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summary.subscriptions.upcomingCount > 0
                ? formatCurrency(summary.subscriptions.upcomingTotal)
                : '0€'}
            </div>
            <p className="text-xs text-slate-500">
              {summary.subscriptions.upcomingCount} prélèvement{summary.subscriptions.upcomingCount !== 1 ? 's' : ''}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Emails récents */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-indigo-600" />
              Emails récents
            </CardTitle>
            <Link href="/messages" className="text-sm text-indigo-600 hover:underline">
              Voir tout
            </Link>
          </CardHeader>
          <CardContent>
            {summary.emails.recent.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="rounded-full bg-slate-100 p-3 dark:bg-slate-800">
                  <Mail className="h-6 w-6 text-slate-400" />
                </div>
                <p className="mt-3 text-sm text-slate-500">Aucun email synchronisé</p>
                <p className="mt-1 text-xs text-slate-400">
                  Connecte Gmail pour voir tes emails ici
                </p>
                <Button variant="outline" size="sm" className="mt-4" asChild>
                  <Link href="/connections">
                    Connecter Gmail
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {summary.emails.recent.map((email) => (
                  <div
                    key={email.id}
                    className="flex items-start gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                    onClick={() => router.push('/messages')}
                  >
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0 ${getAvatarColor(email.fromEmail)}`}>
                      {getInitials(email.fromName, email.fromEmail)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium truncate">
                          {email.fromName || email.fromEmail}
                        </p>
                        <span className="text-xs text-slate-400 whitespace-nowrap">
                          {formatRelativeDate(email.receivedAt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{email.subject}</p>
                      {(email.isSubscription || email.isReceipt || email.isNewsletter) && (
                        <div className="flex gap-1 mt-1">
                          {email.isSubscription && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300">
                              Abonnement
                            </Badge>
                          )}
                          {email.isReceipt && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">
                              Reçu
                            </Badge>
                          )}
                          {email.isNewsletter && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300">
                              Newsletter
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Prochains prélèvements */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-indigo-600" />
              Prochains prélèvements
            </CardTitle>
            <Link href="/subscriptions" className="text-sm text-indigo-600 hover:underline">
              Voir tout
            </Link>
          </CardHeader>
          <CardContent>
            {summary.subscriptions.upcoming.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="rounded-full bg-slate-100 p-3 dark:bg-slate-800">
                  <CreditCard className="h-6 w-6 text-slate-400" />
                </div>
                <p className="mt-3 text-sm text-slate-500">
                  Aucun prélèvement dans les 7 prochains jours
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {summary.subscriptions.total === 0
                    ? 'Détecte tes abonnements depuis tes emails'
                    : 'Tout est calme pour le moment !'}
                </p>
                {summary.subscriptions.total === 0 && (
                  <Button variant="outline" size="sm" className="mt-4" asChild>
                    <Link href="/subscriptions">
                      Détecter les abonnements
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 p-2 bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg mb-3">
                  <AlertCircle className="h-4 w-4 text-orange-500 flex-shrink-0" />
                  <p className="text-sm font-medium text-orange-700 dark:text-orange-400">
                    {formatCurrency(summary.subscriptions.upcomingTotal)} dans les 7 prochains jours
                  </p>
                </div>

                {summary.subscriptions.upcoming.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 p-3 dark:bg-slate-800"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-white dark:bg-slate-700 flex items-center justify-center overflow-hidden border border-slate-200 dark:border-slate-600">
                        {sub.logoUrl ? (
                          <img src={sub.logoUrl} alt={sub.name} className="h-full w-full object-cover" />
                        ) : (
                          <span className="text-sm font-bold text-slate-400">
                            {sub.name[0]}
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-sm">{sub.name}</p>
                        <p className="text-xs text-slate-500">
                          {sub.daysUntil === 0 ? "Aujourd'hui" :
                           sub.daysUntil === 1 ? 'Demain' :
                           `Dans ${sub.daysUntil} jours`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-semibold text-sm">{formatCurrency(sub.amount)}</span>
                      <Badge
                        variant="secondary"
                        className={`block mt-1 text-[10px] ${
                          sub.daysUntil <= 1 ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'
                        }`}
                      >
                        {sub.daysUntil <= 1 ? 'Imminent' : `J-${sub.daysUntil}`}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Répartition par catégorie */}
      {Object.keys(summary.subscriptions.byCategory).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Répartition par catégorie</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {Object.entries(summary.subscriptions.byCategory)
                .sort((a, b) => b[1].amount - a[1].amount)
                .map(([category, data]) => {
                  const catInfo = CATEGORY_LABELS[category] || CATEGORY_LABELS.OTHER;
                  const totalAmount = Object.values(summary!.subscriptions.byCategory)
                    .reduce((sum, d) => sum + d.amount, 0);
                  const percentage = totalAmount > 0 ? (data.amount / totalAmount * 100) : 0;

                  return (
                    <div key={category}>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span>{catInfo.emoji}</span>
                          <span className="text-sm text-slate-700 dark:text-slate-300">{catInfo.label}</span>
                          <span className="text-xs text-slate-400">({data.count})</span>
                        </div>
                        <span className="text-sm font-semibold">{formatCurrency(data.amount)}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-indigo-400 transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Actions rapides</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Button variant="outline" className="h-auto flex-col gap-2 py-4" asChild>
              <Link href="/messages">
                <Mail className="h-6 w-6 text-blue-600" />
                <span>Voir les emails</span>
              </Link>
            </Button>
            <Button variant="outline" className="h-auto flex-col gap-2 py-4" asChild>
              <Link href="/connections">
                <RefreshCw className="h-6 w-6 text-indigo-600" />
                <span>Synchroniser Gmail</span>
              </Link>
            </Button>
            <Button variant="outline" className="h-auto flex-col gap-2 py-4" asChild>
              <Link href="/subscriptions">
                <Search className="h-6 w-6 text-purple-600" />
                <span>Détecter abonnements</span>
              </Link>
            </Button>
            <Button variant="outline" className="h-auto flex-col gap-2 py-4" asChild>
              <Link href="/contacts">
                <Users className="h-6 w-6 text-emerald-600" />
                <span>Mes contacts</span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Banner si pas de connexion Gmail */}
      {summary.connections.active === 0 && (
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-800">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="rounded-xl bg-blue-100 dark:bg-blue-900 p-3 flex-shrink-0">
                <Zap className="h-6 w-6 text-blue-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Commencez par connecter Gmail
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Connectez votre compte Gmail pour que LifeStream puisse analyser vos emails
                  et détecter automatiquement vos abonnements.
                </p>
                <Button className="mt-3" asChild>
                  <Link href="/connections">
                    Connecter Gmail
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
