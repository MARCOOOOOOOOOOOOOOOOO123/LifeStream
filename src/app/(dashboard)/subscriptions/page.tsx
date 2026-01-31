'use client';

import { useState, useEffect } from 'react';
import { 
  CreditCard, 
  TrendingUp, 
  Calendar,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Loader2,
  Plus,
  Search,
  Filter,
  RefreshCw,
  Trash2,
  Edit,
  ExternalLink,
  Sparkles
} from 'lucide-react';

// ============================================================================
// TYPES
// ============================================================================

interface Subscription {
  id: string;
  name: string;
  provider: string;
  amount: number;
  currency: string;
  billingCycle: string;
  nextBillingDate: string | null;
  lastBillingDate: string | null;
  status: string;
  category: string;
  logoUrl: string | null;
  isAutoDetected: boolean;
  isUserConfirmed: boolean;
}

interface Stats {
  totalCount: number;
  totalMonthly: number;
  totalYearly: number;
  byCategory: Record<string, { count: number; amount: number }>;
  upcoming?: {
    count: number;
    total: number;
    subscriptions: Array<{
      id: string;
      name: string;
      amount: number;
      nextBillingDate: string;
      daysUntil: number;
    }>;
  };
}

// ============================================================================
// CONSTANTES
// ============================================================================

const CATEGORY_LABELS: Record<string, { label: string; emoji: string; color: string }> = {
  STREAMING: { label: 'Streaming', emoji: '🎬', color: 'bg-purple-100 text-purple-800' },
  SOFTWARE: { label: 'Logiciels', emoji: '💻', color: 'bg-blue-100 text-blue-800' },
  GAMING: { label: 'Gaming', emoji: '🎮', color: 'bg-green-100 text-green-800' },
  NEWS_MEDIA: { label: 'Médias', emoji: '📰', color: 'bg-yellow-100 text-yellow-800' },
  CLOUD_STORAGE: { label: 'Cloud', emoji: '☁️', color: 'bg-cyan-100 text-cyan-800' },
  FINANCE: { label: 'Finance', emoji: '🏦', color: 'bg-emerald-100 text-emerald-800' },
  TELECOM: { label: 'Télécom', emoji: '📱', color: 'bg-orange-100 text-orange-800' },
  UTILITIES: { label: 'Énergie', emoji: '⚡', color: 'bg-amber-100 text-amber-800' },
  HEALTH_FITNESS: { label: 'Sport & Santé', emoji: '💪', color: 'bg-red-100 text-red-800' },
  EDUCATION: { label: 'Éducation', emoji: '📚', color: 'bg-indigo-100 text-indigo-800' },
  SHOPPING: { label: 'Shopping', emoji: '🛒', color: 'bg-pink-100 text-pink-800' },
  FOOD_DELIVERY: { label: 'Livraison', emoji: '🍔', color: 'bg-rose-100 text-rose-800' },
  TRANSPORTATION: { label: 'Transport', emoji: '🚆', color: 'bg-slate-100 text-slate-800' },
  OTHER: { label: 'Autre', emoji: '📦', color: 'bg-gray-100 text-gray-800' },
};

const BILLING_CYCLE_LABELS: Record<string, string> = {
  DAILY: 'Quotidien',
  WEEKLY: 'Hebdomadaire',
  BIWEEKLY: 'Bi-hebdomadaire',
  MONTHLY: 'Mensuel',
  QUARTERLY: 'Trimestriel',
  BIANNUAL: 'Semestriel',
  YEARLY: 'Annuel',
  ONE_TIME: 'Unique',
};

// ============================================================================
// COMPOSANT PRINCIPAL
// ============================================================================

export default function SubscriptionsPage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [detecting, setDetecting] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [filter, setFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Charger les données
  useEffect(() => {
    fetchSubscriptions();
    fetchStats();
  }, []);
  
  // Auto-hide notification
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);
  
  async function fetchSubscriptions() {
    try {
      const response = await fetch('/api/subscriptions?status=ALL');
      const data = await response.json();
      setSubscriptions(data.subscriptions || []);
    } catch (error) {
      console.error('Erreur fetch subscriptions:', error);
    } finally {
      setLoading(false);
    }
  }
  
  async function fetchStats() {
    try {
      const response = await fetch('/api/subscriptions/stats');
      const data = await response.json();
      setStats(data.stats);
    } catch (error) {
      console.error('Erreur fetch stats:', error);
    }
  }
  
  async function handleDetect() {
    setDetecting(true);
    try {
      const response = await fetch('/api/subscriptions/detect', { method: 'POST' });
      const data = await response.json();
      
      if (data.success) {
        setNotification({ 
          type: 'success', 
          message: data.message 
        });
        // Recharger les données
        fetchSubscriptions();
        fetchStats();
      } else {
        setNotification({ type: 'error', message: data.error || 'Erreur de détection' });
      }
    } catch (error) {
      setNotification({ type: 'error', message: 'Erreur lors de la détection' });
    } finally {
      setDetecting(false);
    }
  }
  
  async function handleConfirm(id: string) {
    try {
      const response = await fetch(`/api/subscriptions/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isUserConfirmed: true }),
      });
      
      if (response.ok) {
        setSubscriptions(subs => 
          subs.map(s => s.id === id ? { ...s, isUserConfirmed: true } : s)
        );
        setNotification({ type: 'success', message: 'Abonnement confirmé !' });
      }
    } catch (error) {
      setNotification({ type: 'error', message: 'Erreur lors de la confirmation' });
    }
  }
  
  async function handleDelete(id: string) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet abonnement ?')) return;
    
    try {
      const response = await fetch(`/api/subscriptions/${id}`, { method: 'DELETE' });
      
      if (response.ok) {
        setSubscriptions(subs => subs.filter(s => s.id !== id));
        fetchStats();
        setNotification({ type: 'success', message: 'Abonnement supprimé' });
      }
    } catch (error) {
      setNotification({ type: 'error', message: 'Erreur lors de la suppression' });
    }
  }
  
  function formatCurrency(amount: number, currency: string = 'EUR') {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency,
    }).format(amount);
  }
  
  function formatDate(dateString: string | null) {
    if (!dateString) return '-';
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(dateString));
  }
  
  function getDaysUntil(dateString: string | null): number | null {
    if (!dateString) return null;
    const diff = new Date(dateString).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }
  
  // Filtrer les abonnements
  const filteredSubscriptions = subscriptions.filter(sub => {
    const matchesFilter = filter === 'ALL' || sub.category === filter;
    const matchesSearch = searchQuery === '' || 
      sub.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sub.provider.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });
  
  // Séparer les abonnements actifs et annulés
  const activeSubscriptions = filteredSubscriptions.filter(s => s.status === 'ACTIVE');
  const cancelledSubscriptions = filteredSubscriptions.filter(s => s.status !== 'ACTIVE');
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Abonnements</h1>
          <p className="text-gray-600 mt-1">
            Gérez vos abonnements détectés automatiquement ou ajoutés manuellement.
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <button
            onClick={handleDetect}
            disabled={detecting}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:from-purple-700 hover:to-blue-700 disabled:opacity-50 transition-all shadow-md"
          >
            {detecting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {detecting ? 'Détection...' : 'Détecter automatiquement'}
          </button>
          
          <button
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Ajouter
          </button>
        </div>
      </div>
      
      {/* Notification */}
      {notification && (
        <div className={`p-4 rounded-lg flex items-center gap-3 ${
          notification.type === 'success' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
        }`}>
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          ) : (
            <XCircle className="w-5 h-5 flex-shrink-0" />
          )}
          <span>{notification.message}</span>
        </div>
      )}
      
      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Total mensuel */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <CreditCard className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total mensuel</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(stats.totalMonthly)}
                </p>
              </div>
            </div>
          </div>
          
          {/* Total annuel */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <TrendingUp className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total annuel</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(stats.totalYearly)}
                </p>
              </div>
            </div>
          </div>
          
          {/* Nombre d'abonnements */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <RefreshCw className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Abonnements actifs</p>
                <p className="text-2xl font-bold text-gray-900">
                  {stats.totalCount}
                </p>
              </div>
            </div>
          </div>
          
          {/* Prochains prélèvements */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-lg">
                <Calendar className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Cette semaine</p>
                <p className="text-2xl font-bold text-gray-900">
                  {stats.upcoming ? formatCurrency(stats.upcoming.total) : '-'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Prochains prélèvements */}
      {stats?.upcoming && stats.upcoming.subscriptions.length > 0 && (
        <div className="bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200 rounded-xl p-6">
          <h3 className="font-semibold text-orange-900 flex items-center gap-2 mb-4">
            <AlertCircle className="w-5 h-5" />
            Prochains prélèvements (7 jours)
          </h3>
          <div className="flex flex-wrap gap-3">
            {stats.upcoming.subscriptions.map(sub => (
              <div 
                key={sub.id}
                className="bg-white rounded-lg px-4 py-2 border border-orange-200 flex items-center gap-3"
              >
                <span className="font-medium">{sub.name}</span>
                <span className="text-orange-600 font-bold">{formatCurrency(sub.amount)}</span>
                <span className="text-sm text-gray-500">
                  dans {sub.daysUntil} jour{sub.daysUntil > 1 ? 's' : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      
      {/* Filtres */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Rechercher..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>
        
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-400" />
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="ALL">Toutes catégories</option>
            {Object.entries(CATEGORY_LABELS).map(([key, { label, emoji }]) => (
              <option key={key} value={key}>{emoji} {label}</option>
            ))}
          </select>
        </div>
      </div>
      
      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      )}
      
      {/* Liste des abonnements */}
      {!loading && (
        <>
          {activeSubscriptions.length === 0 && cancelledSubscriptions.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CreditCard className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                Aucun abonnement détecté
              </h3>
              <p className="text-gray-500 mb-6">
                Cliquez sur "Détecter automatiquement" pour analyser vos emails<br />
                ou ajoutez un abonnement manuellement.
              </p>
              <button
                onClick={handleDetect}
                disabled={detecting}
                className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Sparkles className="w-5 h-5" />
                Lancer la détection
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Abonnements actifs */}
              {activeSubscriptions.map(subscription => (
                <SubscriptionCard
                  key={subscription.id}
                  subscription={subscription}
                  onConfirm={() => handleConfirm(subscription.id)}
                  onDelete={() => handleDelete(subscription.id)}
                  formatCurrency={formatCurrency}
                  formatDate={formatDate}
                  getDaysUntil={getDaysUntil}
                />
              ))}
              
              {/* Abonnements annulés */}
              {cancelledSubscriptions.length > 0 && (
                <>
                  <h3 className="text-lg font-semibold text-gray-500 mt-8">
                    Abonnements annulés ({cancelledSubscriptions.length})
                  </h3>
                  {cancelledSubscriptions.map(subscription => (
                    <SubscriptionCard
                      key={subscription.id}
                      subscription={subscription}
                      onConfirm={() => handleConfirm(subscription.id)}
                      onDelete={() => handleDelete(subscription.id)}
                      formatCurrency={formatCurrency}
                      formatDate={formatDate}
                      getDaysUntil={getDaysUntil}
                    />
                  ))}
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ============================================================================
// COMPOSANT SUBSCRIPTION CARD
// ============================================================================

function SubscriptionCard({
  subscription,
  onConfirm,
  onDelete,
  formatCurrency,
  formatDate,
  getDaysUntil,
}: {
  subscription: Subscription;
  onConfirm: () => void;
  onDelete: () => void;
  formatCurrency: (amount: number, currency?: string) => string;
  formatDate: (date: string | null) => string;
  getDaysUntil: (date: string | null) => number | null;
}) {
  const category = CATEGORY_LABELS[subscription.category] || CATEGORY_LABELS.OTHER;
  const daysUntil = getDaysUntil(subscription.nextBillingDate);
  const isUpcoming = daysUntil !== null && daysUntil <= 7 && daysUntil >= 0;
  const isCancelled = subscription.status !== 'ACTIVE';
  
  return (
    <div className={`bg-white rounded-xl border p-6 shadow-sm transition-all ${
      isCancelled ? 'opacity-60 border-gray-200' : 
      isUpcoming ? 'border-orange-300 ring-1 ring-orange-100' : 'border-gray-200'
    }`}>
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-4">
          {/* Logo ou placeholder */}
          <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center overflow-hidden">
            {subscription.logoUrl ? (
              <img 
                src={subscription.logoUrl} 
                alt={subscription.name}
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <span className="text-2xl">{category.emoji}</span>
            )}
          </div>
          
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-gray-900">{subscription.name}</h3>
              
              {/* Badge catégorie */}
              <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${category.color}`}>
                {category.label}
              </span>
              
              {/* Badge non confirmé */}
              {subscription.isAutoDetected && !subscription.isUserConfirmed && (
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                  À confirmer
                </span>
              )}
              
              {/* Badge annulé */}
              {isCancelled && (
                <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
                  Annulé
                </span>
              )}
            </div>
            
            <p className="text-sm text-gray-500 mt-1">
              {subscription.provider} • {BILLING_CYCLE_LABELS[subscription.billingCycle] || subscription.billingCycle}
            </p>
            
            {subscription.nextBillingDate && !isCancelled && (
              <p className={`text-sm mt-1 ${isUpcoming ? 'text-orange-600 font-medium' : 'text-gray-500'}`}>
                Prochain prélèvement : {formatDate(subscription.nextBillingDate)}
                {isUpcoming && ` (dans ${daysUntil} jour${daysUntil !== 1 ? 's' : ''})`}
              </p>
            )}
          </div>
        </div>
        
        <div className="flex items-center gap-4">
          {/* Montant */}
          <div className="text-right">
            <p className="text-2xl font-bold text-gray-900">
              {formatCurrency(subscription.amount, subscription.currency)}
            </p>
            <p className="text-sm text-gray-500">
              /{BILLING_CYCLE_LABELS[subscription.billingCycle]?.toLowerCase().slice(0, 4) || 'mois'}
            </p>
          </div>
          
          {/* Actions */}
          <div className="flex items-center gap-1">
            {subscription.isAutoDetected && !subscription.isUserConfirmed && (
              <button
                onClick={onConfirm}
                className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                title="Confirmer"
              >
                <CheckCircle2 className="w-5 h-5" />
              </button>
            )}
            
            <button
              className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
              title="Modifier"
            >
              <Edit className="w-5 h-5" />
            </button>
            
            <button
              onClick={onDelete}
              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
              title="Supprimer"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
