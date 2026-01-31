'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';

// ============================================================================
// TYPES
// ============================================================================

interface Email {
  id: string;
  externalId: string;
  threadId: string | null;
  fromEmail: string;
  fromName: string | null;
  toEmail: string | null;
  subject: string;
  snippet: string | null;
  isSubscription: boolean;
  isReceipt: boolean;
  isNewsletter: boolean;
  isProcessed: boolean;
  extractedData: any;
  confidence: number | null;
  receivedAt: string;
  createdAt: string;
}

interface EmailStats {
  total: number;
  subscriptions: number;
  receipts: number;
  newsletters: number;
}

// ============================================================================
// HELPERS
// ============================================================================

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  
  if (days === 0) {
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  } else if (days === 1) {
    return 'Hier';
  } else if (days < 7) {
    return date.toLocaleDateString('fr-FR', { weekday: 'long' });
  } else {
    return date.toLocaleDateString('fr-FR', { 
      day: 'numeric', 
      month: 'short',
      year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  }
}

function getInitials(name: string | null, email: string): string {
  if (name) {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  }
  return email[0].toUpperCase();
}

function getAvatarColor(email: string): string {
  const colors = [
    'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-orange-500',
    'bg-pink-500', 'bg-teal-500', 'bg-indigo-500', 'bg-red-500',
    'bg-cyan-500', 'bg-emerald-500', 'bg-violet-500', 'bg-amber-500',
  ];
  let hash = 0;
  for (let i = 0; i < email.length; i++) {
    hash = email.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

function truncate(str: string | null, max: number): string {
  if (!str) return '';
  return str.length > max ? str.slice(0, max) + '...' : str;
}

// ============================================================================
// COMPOSANTS
// ============================================================================

function StatsBar({ stats }: { stats: EmailStats }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
            <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900">{stats.total}</p>
            <p className="text-xs text-slate-500">Total emails</p>
          </div>
        </div>
      </div>
      
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-purple-50 flex items-center justify-center">
            <svg className="w-5 h-5 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900">{stats.subscriptions}</p>
            <p className="text-xs text-slate-500">Abonnements</p>
          </div>
        </div>
      </div>
      
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center">
            <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
            </svg>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900">{stats.receipts}</p>
            <p className="text-xs text-slate-500">Reçus</p>
          </div>
        </div>
      </div>
      
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-orange-50 flex items-center justify-center">
            <svg className="w-5 h-5 text-orange-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
            </svg>
          </div>
          <div>
            <p className="text-2xl font-bold text-slate-900">{stats.newsletters}</p>
            <p className="text-xs text-slate-500">Newsletters</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function EmailRow({ email, isSelected, onSelect }: { 
  email: Email; 
  isSelected: boolean;
  onSelect: (id: string) => void;
}) {
  const badges = [];
  if (email.isSubscription) badges.push({ label: 'Abonnement', color: 'bg-purple-100 text-purple-700' });
  if (email.isReceipt) badges.push({ label: 'Reçu', color: 'bg-green-100 text-green-700' });
  if (email.isNewsletter) badges.push({ label: 'Newsletter', color: 'bg-orange-100 text-orange-700' });
  
  return (
    <div 
      className={`flex items-start gap-3 px-4 py-3 hover:bg-slate-50 cursor-pointer transition-colors border-b border-slate-100 ${
        isSelected ? 'bg-blue-50 border-l-2 border-l-blue-500' : ''
      }`}
      onClick={() => onSelect(email.id)}
    >
      {/* Avatar */}
      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-semibold flex-shrink-0 mt-0.5 ${getAvatarColor(email.fromEmail)}`}>
        {getInitials(email.fromName, email.fromEmail)}
      </div>
      
      {/* Contenu */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-900 truncate">
            {email.fromName || email.fromEmail}
          </p>
          <span className="text-xs text-slate-400 whitespace-nowrap flex-shrink-0">
            {formatDate(email.receivedAt)}
          </span>
        </div>
        
        <p className="text-sm text-slate-700 truncate mt-0.5">
          {email.subject || '(Sans objet)'}
        </p>
        
        <div className="flex items-center gap-2 mt-1">
          <p className="text-xs text-slate-400 truncate flex-1">
            {truncate(email.snippet, 80)}
          </p>
          
          {badges.length > 0 && (
            <div className="flex gap-1 flex-shrink-0">
              {badges.map((badge, i) => (
                <span key={i} className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${badge.color}`}>
                  {badge.label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EmailDetail({ email }: { email: Email }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      {/* Header */}
      <div className="flex items-start gap-4 mb-6">
        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white text-sm font-semibold ${getAvatarColor(email.fromEmail)}`}>
          {getInitials(email.fromName, email.fromEmail)}
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-bold text-slate-900">{email.subject || '(Sans objet)'}</h2>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-sm text-slate-600">
              <span className="font-medium">{email.fromName || email.fromEmail}</span>
              {email.fromName && (
                <span className="text-slate-400 ml-1">&lt;{email.fromEmail}&gt;</span>
              )}
            </p>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {new Date(email.receivedAt).toLocaleDateString('fr-FR', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>
      </div>
      
      {/* Badges */}
      <div className="flex gap-2 mb-4">
        {email.isSubscription && (
          <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-purple-100 text-purple-700">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Abonnement
          </span>
        )}
        {email.isReceipt && (
          <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-green-100 text-green-700">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
            </svg>
            Reçu
          </span>
        )}
        {email.isNewsletter && (
          <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-orange-100 text-orange-700">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
            </svg>
            Newsletter
          </span>
        )}
        {email.isProcessed && (
          <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-blue-100 text-blue-700">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            Traité
          </span>
        )}
        {email.confidence !== null && (
          <span className="text-xs text-slate-400">
            Confiance : {Math.round(email.confidence * 100)}%
          </span>
        )}
      </div>
      
      {/* Données extraites */}
      {email.extractedData && (
        <div className="bg-slate-50 rounded-lg p-4 mb-4">
          <h3 className="text-sm font-semibold text-slate-700 mb-2">Données extraites</h3>
          <div className="grid grid-cols-2 gap-2">
            {email.extractedData.amount && (
              <div>
                <span className="text-xs text-slate-400">Montant</span>
                <p className="text-sm font-semibold text-slate-900">
                  {email.extractedData.amount} {email.extractedData.currency || '€'}
                </p>
              </div>
            )}
            {email.extractedData.provider && (
              <div>
                <span className="text-xs text-slate-400">Fournisseur</span>
                <p className="text-sm font-semibold text-slate-900">{email.extractedData.provider}</p>
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* Snippet / aperçu */}
      <div className="border-t border-slate-100 pt-4">
        <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
          {email.snippet || 'Aucun aperçu disponible.'}
        </p>
      </div>
      
      {/* Metadata */}
      <div className="border-t border-slate-100 mt-4 pt-4">
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span>De : {email.fromEmail}</span>
          {email.toEmail && <span>À : {email.toEmail}</span>}
          <span>ID : {email.externalId.slice(0, 12)}...</span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PAGE PRINCIPALE
// ============================================================================

export default function MessagesPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  
  const [emails, setEmails] = useState<Email[]>([]);
  const [stats, setStats] = useState<EmailStats>({ total: 0, subscriptions: 0, receipts: 0, newsletters: 0 });
  const [loading, setLoading] = useState(true);
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [hasConnection, setHasConnection] = useState(true);
  
  // Filtres
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  
  const fetchEmails = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '20',
        filter,
        sort: 'date',
        order: 'desc',
      });
      if (search) params.set('search', search);
      
      const res = await fetch(`/api/emails?${params}`);
      const data = await res.json();
      
      if (data.emails) {
        setEmails(data.emails);
        setTotal(data.total);
        setTotalPages(data.totalPages);
        setHasConnection(data.hasConnection !== false);
        if (data.stats) {
          setStats(data.stats);
        }
      }
    } catch (error) {
      console.error('Erreur chargement emails:', error);
    } finally {
      setLoading(false);
    }
  }, [page, filter, search]);
  
  useEffect(() => {
    if (status === 'authenticated') {
      fetchEmails();
    }
  }, [status, fetchEmails]);
  
  // Debounce search
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);
  const handleSearch = (value: string) => {
    setSearch(value);
    if (searchTimeout) clearTimeout(searchTimeout);
    setSearchTimeout(setTimeout(() => {
      setPage(1);
    }, 300));
  };
  
  const handleFilterChange = (newFilter: string) => {
    setFilter(newFilter);
    setPage(1);
    setSelectedEmail(null);
  };
  
  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  
  // Pas de connexion Gmail
  if (!hasConnection && !loading) {
    return (
      <div className="max-w-2xl mx-auto py-16 text-center">
        <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-2">Aucun compte Gmail connecté</h2>
        <p className="text-slate-500 mb-6">Connectez votre compte Gmail pour voir vos messages ici.</p>
        <button
          onClick={() => router.push('/connections')}
          className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
          </svg>
          Connecter Gmail
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Messages</h1>
          <p className="text-sm text-slate-500 mt-1">
            {total} email{total > 1 ? 's' : ''} synchronisé{total > 1 ? 's' : ''} depuis Gmail
          </p>
        </div>
        <button
          onClick={fetchEmails}
          className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <svg className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Actualiser
        </button>
      </div>
      
      {/* Stats */}
      <StatsBar stats={stats} />
      
      {/* Filtres & Recherche */}
      <div className="bg-white rounded-xl border border-slate-200 p-3">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Barre de recherche */}
          <div className="relative flex-1">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Rechercher par expéditeur, objet..."
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          
          {/* Filtres */}
          <div className="flex gap-1">
            {[
              { key: 'all', label: 'Tous', count: stats.total },
              { key: 'subscriptions', label: 'Abonnements', count: stats.subscriptions },
              { key: 'receipts', label: 'Reçus', count: stats.receipts },
              { key: 'newsletters', label: 'Newsletters', count: stats.newsletters },
            ].map((f) => (
              <button
                key={f.key}
                onClick={() => handleFilterChange(f.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  filter === f.key
                    ? 'bg-blue-100 text-blue-700'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                {f.label}
                {f.count > 0 && (
                  <span className={`ml-1 ${filter === f.key ? 'text-blue-500' : 'text-slate-400'}`}>
                    ({f.count})
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
      
      {/* Contenu principal */}
      <div className="flex gap-4">
        {/* Liste des emails */}
        <div className={`bg-white rounded-xl border border-slate-200 overflow-hidden ${
          selectedEmail ? 'w-1/2' : 'w-full'
        } transition-all`}>
          {loading ? (
            <div className="divide-y divide-slate-100">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="px-4 py-3 flex items-start gap-3 animate-pulse">
                  <div className="w-9 h-9 rounded-full bg-slate-200 flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-slate-200 rounded w-1/3" />
                    <div className="h-3 bg-slate-200 rounded w-2/3" />
                    <div className="h-2 bg-slate-100 rounded w-full" />
                  </div>
                </div>
              ))}
            </div>
          ) : emails.length === 0 ? (
            <div className="py-16 text-center">
              <svg className="w-12 h-12 text-slate-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <p className="text-slate-500 text-sm">
                {search ? 'Aucun email trouvé pour cette recherche.' : 'Aucun email synchronisé.'}
              </p>
              {!search && (
                <button
                  onClick={() => router.push('/connections')}
                  className="mt-3 text-sm text-blue-600 hover:text-blue-700 font-medium"
                >
                  Synchroniser depuis Gmail →
                </button>
              )}
            </div>
          ) : (
            <>
              {emails.map((email) => (
                <EmailRow
                  key={email.id}
                  email={email}
                  isSelected={selectedEmail?.id === email.id}
                  onSelect={(id) => {
                    const found = emails.find(e => e.id === id);
                    setSelectedEmail(found || null);
                  }}
                />
              ))}
              
              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
                  <button
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 disabled:text-slate-300 disabled:cursor-not-allowed"
                  >
                    ← Précédent
                  </button>
                  <span className="text-xs text-slate-400">
                    Page {page} sur {totalPages}
                  </span>
                  <button
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page >= totalPages}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 disabled:text-slate-300 disabled:cursor-not-allowed"
                  >
                    Suivant →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
        
        {/* Détail email */}
        {selectedEmail && (
          <div className="w-1/2">
            <div className="sticky top-4">
              <div className="flex justify-end mb-2">
                <button
                  onClick={() => setSelectedEmail(null)}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  ✕ Fermer
                </button>
              </div>
              <EmailDetail email={selectedEmail} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
