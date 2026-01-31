/**
 * LIFESTREAM - Email Sync Service
 * Gère la synchronisation des emails depuis Gmail
 */

import { prisma } from '@/lib/db/prisma';
import { 
  listMessages, 
  getNewMessages, 
  isKnownSubscriptionSender,
  refreshAccessToken,
  GmailMessage 
} from '@/lib/api/gmail';
import { ConnectionStatus, JobStatus } from '@prisma/client';

export interface SyncResult {
  success: boolean;
  emailsProcessed: number;
  emailsCreated: number;
  emailsSkipped: number;
  subscriptionsDetected: number;
  error?: string;
}

/**
 * Récupère ou rafraîchit le token d'accès d'une connexion
 */
async function getValidAccessToken(connectionId: string): Promise<string | null> {
  const connection = await prisma.connection.findUnique({
    where: { id: connectionId },
    include: {
      user: {
        include: {
          accounts: {
            where: { provider: 'google' }
          }
        }
      }
    }
  });
  
  if (!connection) return null;
  
  // Vérifier si le token est expiré
  const now = new Date();
  if (connection.expiresAt && connection.expiresAt < now) {
    // Essayer de rafraîchir le token
    const account = connection.user.accounts[0];
    if (!account?.refresh_token) {
      await prisma.connection.update({
        where: { id: connectionId },
        data: { status: ConnectionStatus.EXPIRED }
      });
      return null;
    }
    
    const refreshed = await refreshAccessToken(account.refresh_token);
    if (!refreshed) {
      await prisma.connection.update({
        where: { id: connectionId },
        data: { status: ConnectionStatus.EXPIRED }
      });
      return null;
    }
    
    // Mettre à jour le token
    await prisma.connection.update({
      where: { id: connectionId },
      data: {
        accessToken: refreshed.accessToken,
        expiresAt: refreshed.expiresAt,
        status: ConnectionStatus.ACTIVE,
      }
    });
    
    return refreshed.accessToken;
  }
  
  return connection.accessToken;
}

/**
 * Détecte si un email est potentiellement une facture/abonnement
 */
function detectSubscriptionEmail(message: GmailMessage): boolean {
  // Vérifier l'expéditeur connu
  if (isKnownSubscriptionSender(message.from)) {
    return true;
  }
  
  // Mots-clés dans le sujet
  const subjectLower = message.subject.toLowerCase();
  const subjectKeywords = [
    'facture', 'invoice', 'receipt', 'reçu',
    'paiement', 'payment', 'prélèvement',
    'abonnement', 'subscription',
    'mensuel', 'monthly', 'annuel', 'yearly',
    'renouvellement', 'renewal',
    'confirmation de commande', 'order confirmation',
  ];
  
  if (subjectKeywords.some(kw => subjectLower.includes(kw))) {
    return true;
  }
  
  // Mots-clés dans le corps
  const bodyLower = (message.body || message.snippet).toLowerCase();
  const bodyKeywords = [
    'montant', 'amount', 'total',
    'carte bancaire', 'credit card',
    'prélèvement automatique', 'automatic payment',
    'date d\'échéance', 'due date',
    'numéro de facture', 'invoice number',
  ];
  
  const keywordCount = bodyKeywords.filter(kw => bodyLower.includes(kw)).length;
  return keywordCount >= 2;
}

/**
 * Synchronise les emails d'une connexion Gmail
 */
export async function syncGmailEmails(
  connectionId: string,
  options: {
    fullSync?: boolean;
    maxEmails?: number;
  } = {}
): Promise<SyncResult> {
  const { fullSync = false, maxEmails = 100 } = options;
  
  // Créer un job de sync
  const job = await prisma.syncJob.create({
    data: {
      connectionId,
      type: 'EMAIL_SYNC',
      status: JobStatus.RUNNING,
      startedAt: new Date(),
    }
  });
  
  try {
    // Récupérer le token d'accès valide
    const accessToken = await getValidAccessToken(connectionId);
    if (!accessToken) {
      throw new Error('Token d\'accès invalide ou expiré');
    }
    
    // Récupérer la connexion pour la date de dernière sync
    const connection = await prisma.connection.findUnique({
      where: { id: connectionId }
    });
    
    if (!connection) {
      throw new Error('Connexion non trouvée');
    }
    
    // Récupérer les emails
    let messages: GmailMessage[];
    
    if (fullSync || !connection.lastSyncAt) {
      // Sync complète : récupérer les 90 derniers jours
      const ninetyDaysAgo = new Date();
      ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
      messages = await getNewMessages(accessToken, ninetyDaysAgo, maxEmails);
    } else {
      // Sync incrémentale : depuis la dernière sync
      messages = await getNewMessages(accessToken, connection.lastSyncAt, maxEmails);
    }
    
    let emailsCreated = 0;
    let emailsSkipped = 0;
    let subscriptionsDetected = 0;
    
    // Traiter chaque message
    for (const message of messages) {
      // Vérifier si l'email existe déjà
      const existingEmail = await prisma.email.findUnique({
        where: {
          connectionId_externalId: {
            connectionId,
            externalId: message.id,
          }
        }
      });
      
      if (existingEmail) {
        emailsSkipped++;
        continue;
      }
      
      // Détecter si c'est un email d'abonnement
      const isSubscription = detectSubscriptionEmail(message);
      
      if (isSubscription) {
        subscriptionsDetected++;
      }
      
      // Créer l'email en base
      await prisma.email.create({
        data: {
          connectionId,
          externalId: message.id,
          threadId: message.threadId,
          fromEmail: message.from,
          fromName: message.fromName,
          toEmail: message.to,
          subject: message.subject,
          snippet: message.snippet,
          bodyText: message.body,
          receivedAt: message.date,
          isSubscription,
          isProcessed: false,
        }
      });
      
      emailsCreated++;
      
      // Mettre à jour la progression
      await prisma.syncJob.update({
        where: { id: job.id },
        data: {
          itemsProcessed: emailsCreated + emailsSkipped,
          itemsCreated: emailsCreated,
          itemsSkipped: emailsSkipped,
          progress: Math.round(((emailsCreated + emailsSkipped) / messages.length) * 100),
        }
      });
    }
    
    // Mettre à jour la connexion
    await prisma.connection.update({
      where: { id: connectionId },
      data: {
        lastSyncAt: new Date(),
        lastSyncError: null,
        status: ConnectionStatus.ACTIVE,
      }
    });
    
    // Marquer le job comme terminé
    await prisma.syncJob.update({
      where: { id: job.id },
      data: {
        status: JobStatus.COMPLETED,
        completedAt: new Date(),
        itemsTotal: messages.length,
        itemsProcessed: messages.length,
        itemsCreated: emailsCreated,
        itemsSkipped: emailsSkipped,
        progress: 100,
      }
    });
    
    return {
      success: true,
      emailsProcessed: messages.length,
      emailsCreated,
      emailsSkipped,
      subscriptionsDetected,
    };
    
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Erreur inconnue';
    
    // Mettre à jour le job avec l'erreur
    await prisma.syncJob.update({
      where: { id: job.id },
      data: {
        status: JobStatus.FAILED,
        completedAt: new Date(),
        error: errorMessage,
        errorCount: 1,
      }
    });
    
    // Mettre à jour la connexion avec l'erreur
    await prisma.connection.update({
      where: { id: connectionId },
      data: {
        lastSyncError: errorMessage,
        status: ConnectionStatus.ERROR,
      }
    });
    
    return {
      success: false,
      emailsProcessed: 0,
      emailsCreated: 0,
      emailsSkipped: 0,
      subscriptionsDetected: 0,
      error: errorMessage,
    };
  }
}

/**
 * Récupère le statut de sync d'une connexion
 */
export async function getSyncStatus(connectionId: string) {
  const [connection, latestJob] = await Promise.all([
    prisma.connection.findUnique({
      where: { id: connectionId },
      select: {
        status: true,
        lastSyncAt: true,
        lastSyncError: true,
        accountEmail: true,
      }
    }),
    prisma.syncJob.findFirst({
      where: { connectionId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        progress: true,
        itemsProcessed: true,
        itemsTotal: true,
        startedAt: true,
        completedAt: true,
        error: true,
      }
    })
  ]);
  
  return {
    connection,
    latestJob,
    isRunning: latestJob?.status === JobStatus.RUNNING,
  };
}

/**
 * Compte les emails en attente de traitement
 */
export async function getPendingEmailsCount(connectionId: string): Promise<number> {
  return prisma.email.count({
    where: {
      connectionId,
      isSubscription: true,
      isProcessed: false,
    }
  });
}
