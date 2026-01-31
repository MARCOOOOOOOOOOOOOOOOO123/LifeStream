/**
 * LIFESTREAM - Notification Service
 * 
 * 🎯 BUT : Gérer les notifications et générer les alertes automatiques
 * 
 * Ce service :
 * 1. Crée des notifications (in-app, email, push)
 * 2. Génère les alertes pré-prélèvement pour les abonnements
 * 3. Marque les notifications comme lues
 * 4. Récupère les stats de notifications
 */

import { prisma } from '@/lib/db/prisma';

// ============================================================================
// TYPES
// ============================================================================

export interface CreateNotificationInput {
  userId: string;
  type: 'SUBSCRIPTION_REMINDER' | 'SUBSCRIPTION_DETECTED' | 'SUBSCRIPTION_PRICE_CHANGE' | 'TRIAL_ENDING' | 'CONTACT_REMINDER' | 'BIRTHDAY_REMINDER' | 'SYSTEM';
  title: string;
  message: string;
  channel?: 'IN_APP' | 'EMAIL' | 'PUSH' | 'SMS';
  priority?: number;
  actionUrl?: string;
  actionLabel?: string;
  metadata?: any;
  scheduledAt?: Date;
  expiresAt?: Date;
}

export interface GenerateAlertsResult {
  success: boolean;
  alertsGenerated: number;
  notificationsCreated: number;
  errors: string[];
}

// ============================================================================
// CRÉER UNE NOTIFICATION
// ============================================================================

export async function createNotification(input: CreateNotificationInput) {
  return prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      channel: input.channel || 'IN_APP',
      priority: input.priority || 1,
      actionUrl: input.actionUrl,
      actionLabel: input.actionLabel,
      metadata: input.metadata,
      scheduledAt: input.scheduledAt,
      expiresAt: input.expiresAt,
      status: input.scheduledAt && input.scheduledAt > new Date() ? 'SCHEDULED' : 'SENT',
      sentAt: !input.scheduledAt || input.scheduledAt <= new Date() ? new Date() : null,
    },
  });
}

// ============================================================================
// GÉNÉRER LES ALERTES PRÉ-PRÉLÈVEMENT
// ============================================================================

/**
 * Parcourt tous les abonnements actifs et crée des alertes
 * pour ceux dont le prélèvement approche (selon les paramètres utilisateur)
 */
export async function generateSubscriptionAlerts(userId: string): Promise<GenerateAlertsResult> {
  const result: GenerateAlertsResult = {
    success: true,
    alertsGenerated: 0,
    notificationsCreated: 0,
    errors: [],
  };

  try {
    // Récupérer les paramètres utilisateur
    const settings = await prisma.userSettings.findUnique({
      where: { userId },
    });

    const alertEnabled = settings?.subscriptionAlertEnabled ?? true;
    const alertDays = settings?.subscriptionAlertDays ?? 3;

    if (!alertEnabled) {
      return { ...result, success: true };
    }

    // Récupérer les abonnements actifs avec nextBillingDate
    const now = new Date();
    const alertWindow = new Date(now.getTime() + alertDays * 24 * 60 * 60 * 1000);

    const subscriptions = await prisma.subscription.findMany({
      where: {
        userId,
        status: 'ACTIVE',
        nextBillingDate: {
          gte: now,
          lte: alertWindow,
        },
      },
    });

    for (const sub of subscriptions) {
      try {
        // Vérifier si une alerte existe déjà pour ce prélèvement
        const existingAlert = await prisma.alert.findFirst({
          where: {
            subscriptionId: sub.id,
            alertDate: sub.nextBillingDate!,
            isSent: true,
          },
        });

        if (existingAlert) continue; // Déjà alerté

        // Calculer les jours restants
        const daysUntil = Math.ceil(
          (sub.nextBillingDate!.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        );

        const amount = Number(sub.amount);
        const formattedAmount = new Intl.NumberFormat('fr-FR', {
          style: 'currency',
          currency: sub.currency,
        }).format(amount);

        // Créer l'alerte
        const alert = await prisma.alert.create({
          data: {
            subscriptionId: sub.id,
            alertDate: sub.nextBillingDate!,
            daysBeforeBilling: daysUntil,
            isSent: true,
            sentAt: now,
          },
        });
        result.alertsGenerated++;

        // Créer la notification in-app
        const timeLabel = daysUntil === 0
          ? "aujourd'hui"
          : daysUntil === 1
          ? 'demain'
          : `dans ${daysUntil} jours`;

        const notification = await createNotification({
          userId,
          type: 'SUBSCRIPTION_REMINDER',
          title: `Prélèvement ${sub.name} ${timeLabel}`,
          message: `${formattedAmount} sera prélevé ${timeLabel} pour votre abonnement ${sub.name} (${sub.provider}).`,
          priority: daysUntil <= 1 ? 3 : 2,
          actionUrl: '/subscriptions',
          actionLabel: 'Voir mes abonnements',
          metadata: {
            subscriptionId: sub.id,
            subscriptionName: sub.name,
            amount,
            currency: sub.currency,
            billingDate: sub.nextBillingDate,
            daysUntil,
          },
        });
        result.notificationsCreated++;

        // Mettre à jour l'alerte avec l'ID de la notification
        await prisma.alert.update({
          where: { id: alert.id },
          data: { notificationId: notification.id },
        });

      } catch (error) {
        result.errors.push(`Erreur pour ${sub.name}: ${error}`);
      }
    }
  } catch (error) {
    result.success = false;
    result.errors.push(`Erreur générale: ${error}`);
  }

  return result;
}

// ============================================================================
// CRÉER NOTIFICATION "ABONNEMENT DÉTECTÉ"
// ============================================================================

export async function notifySubscriptionDetected(
  userId: string,
  subscriptionName: string,
  amount: number,
  currency: string = 'EUR'
) {
  const formattedAmount = new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency,
  }).format(amount);

  return createNotification({
    userId,
    type: 'SUBSCRIPTION_DETECTED',
    title: `Nouvel abonnement détecté : ${subscriptionName}`,
    message: `Un abonnement ${subscriptionName} de ${formattedAmount}/mois a été détecté dans vos emails. Confirmez-le pour activer les alertes.`,
    priority: 1,
    actionUrl: '/subscriptions',
    actionLabel: 'Voir et confirmer',
    metadata: { subscriptionName, amount, currency },
  });
}

// ============================================================================
// STATS
// ============================================================================

export async function getNotificationCount(userId: string) {
  const unread = await prisma.notification.count({
    where: {
      userId,
      status: { in: ['PENDING', 'SENT', 'DELIVERED'] },
      readAt: null,
    },
  });

  const total = await prisma.notification.count({
    where: { userId },
  });

  return { unread, total };
}

// ============================================================================
// MARQUER COMME LU
// ============================================================================

export async function markAsRead(notificationId: string, userId: string) {
  return prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId,
    },
    data: {
      status: 'READ',
      readAt: new Date(),
    },
  });
}

export async function markAllAsRead(userId: string) {
  return prisma.notification.updateMany({
    where: {
      userId,
      readAt: null,
    },
    data: {
      status: 'READ',
      readAt: new Date(),
    },
  });
}

// ============================================================================
// SUPPRIMER
// ============================================================================

export async function dismissNotification(notificationId: string, userId: string) {
  return prisma.notification.updateMany({
    where: {
      id: notificationId,
      userId,
    },
    data: {
      status: 'DISMISSED',
    },
  });
}

export async function deleteAllNotifications(userId: string) {
  return prisma.notification.deleteMany({
    where: { userId },
  });
}
