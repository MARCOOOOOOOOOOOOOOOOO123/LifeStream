'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { 
  Mail, 
  Calendar, 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  AlertCircle,
  Loader2,
  Trash2,
  Plus,
  ExternalLink
} from 'lucide-react';

// Types
interface Connection {
  id: string;
  type: 'GMAIL' | 'GOOGLE_CALENDAR' | 'OUTLOOK' | 'BANK_ACCOUNT';
  status: 'ACTIVE' | 'EXPIRED' | 'ERROR' | 'REVOKED' | 'PENDING';
  accountEmail: string | null;
  lastSyncAt: string | null;
  lastSyncError: string | null;
  emailCount: number;
  createdAt: string;
}

interface SyncResult {
  success: boolean;
  stats?: {
    emailsProcessed: number;
    emailsCreated: number;
    emailsSkipped: number;
    subscriptionsDetected: number;
  };
  error?: string;
}

// Constantes
const CONNECTION_CONFIG = {
  GMAIL: {
    name: 'Gmail',
    icon: Mail,
    color: 'text-red-500',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
    description: 'Connectez votre Gmail pour détecter automatiquement vos abonnements depuis vos emails de factures.',
  },
  GOOGLE_CALENDAR: {
    name: 'Google Calendar',
    icon: Calendar,
    color: 'text-blue-500',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
    description: 'Connectez votre calendrier pour suivre vos rendez-vous et deadlines.',
  },
  OUTLOOK: {
    name: 'Outlook',
    icon: Mail,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
    description: 'Connectez votre Outlook pour détecter vos abonnements.',
  },
  BANK_ACCOUNT: {
    name: 'Compte Bancaire',
    icon: Calendar,
    color: 'text-green-500',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200',
    description: 'Connectez votre banque pour un suivi automatique de vos dépenses.',
  },
};

const STATUS_CONFIG = {
  ACTIVE: { label: 'Actif', color: 'text-green-600', bgColor: 'bg-green-100', icon: CheckCircle2 },
  EXPIRED: { label: 'Expiré', color: 'text-yellow-600', bgColor: 'bg-yellow-100', icon: AlertCircle },
  ERROR: { label: 'Erreur', color: 'text-red-600', bgColor: 'bg-red-100', icon: XCircle },
  REVOKED: { label: 'Révoqué', color: 'text-gray-600', bgColor: 'bg-gray-100', icon: XCircle },
  PENDING: { label: 'En attente', color: 'text-blue-600', bgColor: 'bg-blue-100', icon: Loader2 },
};

export default function ConnectionsPage() {
  const searchParams = useSearchParams();
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  
  // Charger les connexions
  useEffect(() => {
    fetchConnections();
  }, []);
  
  // Gérer les paramètres URL (succès/erreur OAuth)
  useEffect(() => {
    const success = searchParams.get('success');
    const error = searchParams.get('error');
    
    if (success === 'gmail_connected') {
      setNotification({ type: 'success', message: 'Gmail connecté avec succès ! Lancement de la synchronisation...' });
      fetchConnections().then(() => {
        // Lancer la sync automatiquement
        const connectionId = searchParams.get('id');
        if (connectionId) {
          handleSync(connectionId);
        }
      });
    } else if (error) {
      const errorMessages: Record<string, string> = {
        oauth_denied: 'Vous avez refusé l\'autorisation',
        missing_params: 'Paramètres manquants',
        user_not_found: 'Utilisateur non trouvé',
        no_access_token: 'Impossible d\'obtenir le token d\'accès',
        callback_failed: 'Erreur lors de la connexion',
      };
      setNotification({ type: 'error', message: errorMessages[error] || 'Erreur inconnue' });
    }
    
    // Nettoyer l'URL
    if (success || error) {
      window.history.replaceState({}, '', '/connections');
    }
  }, [searchParams]);
  
  // Auto-hide notification
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);
  
  async function fetchConnections() {
    try {
      const response = await fetch('/api/connections');
      const data = await response.json();
      setConnections(data.connections || []);
    } catch (error) {
      console.error('Erreur fetch connections:', error);
    } finally {
      setLoading(false);
    }
  }
  
  async function handleConnectGmail() {
    setConnecting('GMAIL');
    try {
      const response = await fetch('/api/connections/gmail', { method: 'POST' });
      const data = await response.json();
      
      if (data.authUrl) {
        window.location.href = data.authUrl;
      } else {
        setNotification({ type: 'error', message: 'Impossible de générer l\'URL de connexion' });
      }
    } catch (error) {
      console.error('Erreur connexion Gmail:', error);
      setNotification({ type: 'error', message: 'Erreur lors de la connexion' });
    } finally {
      setConnecting(null);
    }
  }
  
  async function handleSync(connectionId: string) {
    setSyncing(connectionId);
    try {
      const response = await fetch(`/api/connections/${connectionId}/sync`, { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxEmails: 100 }),
      });
      
      const data: SyncResult = await response.json();
      
      if (data.success && data.stats) {
        setNotification({ 
          type: 'success', 
          message: `Synchronisation terminée ! ${data.stats.emailsCreated} nouveaux emails, ${data.stats.subscriptionsDetected} abonnements détectés.` 
        });
        fetchConnections();
      } else {
        setNotification({ type: 'error', message: data.error || 'Erreur de synchronisation' });
      }
    } catch (error) {
      console.error('Erreur sync:', error);
      setNotification({ type: 'error', message: 'Erreur lors de la synchronisation' });
    } finally {
      setSyncing(null);
    }
  }
  
  async function handleDelete(connectionId: string) {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cette connexion ? Tous les emails associés seront supprimés.')) {
      return;
    }
    
    try {
      const response = await fetch(`/api/connections/${connectionId}`, { method: 'DELETE' });
      const data = await response.json();
      
      if (data.success) {
        setNotification({ type: 'success', message: `Connexion supprimée. ${data.deletedEmails} emails supprimés.` });
        fetchConnections();
      } else {
        setNotification({ type: 'error', message: data.error || 'Erreur lors de la suppression' });
      }
    } catch (error) {
      console.error('Erreur delete:', error);
      setNotification({ type: 'error', message: 'Erreur lors de la suppression' });
    }
  }
  
  function formatDate(dateString: string | null) {
    if (!dateString) return 'Jamais';
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  }
  
  // Vérifier quelles connexions sont disponibles
  const hasGmail = connections.some(c => c.type === 'GMAIL');
  
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Connexions</h1>
        <p className="text-gray-600 mt-1">
          Connectez vos comptes pour permettre à LIFESTREAM d'analyser vos données automatiquement.
        </p>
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
      
      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      )}
      
      {!loading && (
        <>
          {/* Connexions existantes */}
          {connections.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-gray-900">Vos connexions</h2>
              
              {connections.map(connection => {
                const config = CONNECTION_CONFIG[connection.type];
                const statusConfig = STATUS_CONFIG[connection.status];
                const Icon = config.icon;
                const StatusIcon = statusConfig.icon;
                const isSyncing = syncing === connection.id;
                
                return (
                  <div 
                    key={connection.id}
                    className={`bg-white rounded-xl border ${config.borderColor} p-6 shadow-sm`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-4">
                        <div className={`p-3 rounded-lg ${config.bgColor}`}>
                          <Icon className={`w-6 h-6 ${config.color}`} />
                        </div>
                        
                        <div>
                          <div className="flex items-center gap-3">
                            <h3 className="font-semibold text-gray-900">{config.name}</h3>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${statusConfig.bgColor} ${statusConfig.color}`}>
                              <StatusIcon className="w-3 h-3" />
                              {statusConfig.label}
                            </span>
                          </div>
                          
                          {connection.accountEmail && (
                            <p className="text-sm text-gray-600 mt-1">{connection.accountEmail}</p>
                          )}
                          
                          <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
                            <span>{connection.emailCount} emails</span>
                            <span>•</span>
                            <span>Dernière sync: {formatDate(connection.lastSyncAt)}</span>
                          </div>
                          
                          {connection.lastSyncError && (
                            <p className="text-sm text-red-600 mt-2">
                              Erreur: {connection.lastSyncError}
                            </p>
                          )}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleSync(connection.id)}
                          disabled={isSyncing || connection.status !== 'ACTIVE'}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          {isSyncing ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <RefreshCw className="w-4 h-4" />
                          )}
                          {isSyncing ? 'Sync...' : 'Synchroniser'}
                        </button>
                        
                        <button
                          onClick={() => handleDelete(connection.id)}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Supprimer la connexion"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          
          {/* Connexions disponibles */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-gray-900">
              {connections.length > 0 ? 'Ajouter une connexion' : 'Connectez vos comptes'}
            </h2>
            
            <div className="grid gap-4 md:grid-cols-2">
              {/* Gmail */}
              {!hasGmail && (
                <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                  <div className="flex items-start gap-4">
                    <div className="p-3 rounded-lg bg-red-50">
                      <Mail className="w-6 h-6 text-red-500" />
                    </div>
                    
                    <div className="flex-1">
                      <h3 className="font-semibold text-gray-900">Gmail</h3>
                      <p className="text-sm text-gray-600 mt-1">
                        {CONNECTION_CONFIG.GMAIL.description}
                      </p>
                      
                      <button
                        onClick={handleConnectGmail}
                        disabled={connecting === 'GMAIL'}
                        className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50 transition-colors"
                      >
                        {connecting === 'GMAIL' ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                        Connecter Gmail
                      </button>
                    </div>
                  </div>
                </div>
              )}
              
              {/* Google Calendar - Coming soon */}
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm opacity-60">
                <div className="flex items-start gap-4">
                  <div className="p-3 rounded-lg bg-blue-50">
                    <Calendar className="w-6 h-6 text-blue-500" />
                  </div>
                  
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900">Google Calendar</h3>
                      <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">Bientôt</span>
                    </div>
                    <p className="text-sm text-gray-600 mt-1">
                      {CONNECTION_CONFIG.GOOGLE_CALENDAR.description}
                    </p>
                    
                    <button
                      disabled
                      className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-gray-200 text-gray-500 rounded-lg cursor-not-allowed"
                    >
                      <Plus className="w-4 h-4" />
                      Bientôt disponible
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          {/* Info box */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
            <h3 className="font-semibold text-blue-900 flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              Comment ça marche ?
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-blue-800">
              <li className="flex items-start gap-2">
                <span className="font-medium">1.</span>
                Connectez votre compte Gmail en autorisant LIFESTREAM à lire vos emails (lecture seule).
              </li>
              <li className="flex items-start gap-2">
                <span className="font-medium">2.</span>
                Nous analysons vos emails de factures et reçus pour détecter vos abonnements.
              </li>
              <li className="flex items-start gap-2">
                <span className="font-medium">3.</span>
                Vous recevez des alertes avant chaque prélèvement.
              </li>
            </ul>
            
            <div className="mt-4 pt-4 border-t border-blue-200">
              <p className="text-sm text-blue-700">
                🔒 <strong>Confidentialité :</strong> Nous ne stockons que les métadonnées nécessaires. 
                Vos emails restent confidentiels et vous pouvez révoquer l'accès à tout moment.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
