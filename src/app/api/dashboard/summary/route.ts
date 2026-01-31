/**
 * LIFESTREAM - API Dashboard Summary
 * 
 * GET /api/dashboard/summary - Résumé pour le tableau de bord
 * Retourne toutes les données agrégées nécessaires au dashboard
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db/prisma';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    
    const userId = session.user.id;
    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    
    // =========================================================================
    // 1. CONNEXIONS
    // =========================================================================
    
    const connections = await prisma.connection.findMany({
      where: { userId },
      select: {
        id: true,
        type: true,
        status: true,
        lastSyncAt: true,
        accountEmail: true,
        _count: {
          select: { emails: true },
        },
      },
    });
    
    const activeConnections = connections.filter(c => c.status === 'ACTIVE');
    const totalEmails = connections.reduce((sum, c) => sum + c._count.emails, 0);
    
    // =========================================================================
    // 2. EMAILS - Stats & récents
    // =========================================================================
    
    const gmailConnection = connections.find(c => c.type === 'GMAIL');
    
    let emailStats = { total: 0, subscriptions: 0, receipts: 0, newsletters: 0, unprocessed: 0 };
    let recentEmails: any[] = [];
    
    if (gmailConnection) {
      const [totalCount, subCount, receiptCount, newsletterCount, unprocessedCount] = await Promise.all([
        prisma.email.count({ where: { connectionId: gmailConnection.id } }),
        prisma.email.count({ where: { connectionId: gmailConnection.id, isSubscription: true } }),
        prisma.email.count({ where: { connectionId: gmailConnection.id, isReceipt: true } }),
        prisma.email.count({ where: { connectionId: gmailConnection.id, isNewsletter: true } }),
        prisma.email.count({ where: { connectionId: gmailConnection.id, isProcessed: false } }),
      ]);
      
      emailStats = {
        total: totalCount,
        subscriptions: subCount,
        receipts: receiptCount,
        newsletters: newsletterCount,
        unprocessed: unprocessedCount,
      };
      
      // 5 emails les plus récents
      recentEmails = await prisma.email.findMany({
        where: { connectionId: gmailConnection.id },
        orderBy: { receivedAt: 'desc' },
        take: 5,
        select: {
          id: true,
          fromEmail: true,
          fromName: true,
          subject: true,
          snippet: true,
          receivedAt: true,
          isSubscription: true,
          isReceipt: true,
          isNewsletter: true,
        },
      });
    }
    
    // =========================================================================
    // 3. ABONNEMENTS
    // =========================================================================
    
    const subscriptions = await prisma.subscription.findMany({
      where: { userId, status: 'ACTIVE' },
      select: {
        id: true,
        name: true,
        provider: true,
        amount: true,
        currency: true,
        billingCycle: true,
        nextBillingDate: true,
        category: true,
        logoUrl: true,
        isUserConfirmed: true,
      },
    });
    
    // Calcul total mensuel (normaliser les cycles)
    let totalMonthly = 0;
    subscriptions.forEach(sub => {
      const amount = Number(sub.amount);
      switch (sub.billingCycle) {
        case 'DAILY': totalMonthly += amount * 30; break;
        case 'WEEKLY': totalMonthly += amount * 4.33; break;
        case 'BIWEEKLY': totalMonthly += amount * 2.17; break;
        case 'MONTHLY': totalMonthly += amount; break;
        case 'QUARTERLY': totalMonthly += amount / 3; break;
        case 'BIANNUAL': totalMonthly += amount / 6; break;
        case 'YEARLY': totalMonthly += amount / 12; break;
        default: totalMonthly += amount; break;
      }
    });
    
    // Prochains prélèvements (7 jours)
    const upcomingSubscriptions = subscriptions
      .filter(sub => sub.nextBillingDate && new Date(sub.nextBillingDate) <= sevenDaysFromNow && new Date(sub.nextBillingDate) >= now)
      .map(sub => ({
        ...sub,
        amount: Number(sub.amount),
        daysUntil: Math.ceil((new Date(sub.nextBillingDate!).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)),
      }))
      .sort((a, b) => a.daysUntil - b.daysUntil);
    
    const upcomingTotal = upcomingSubscriptions.reduce((sum, sub) => sum + sub.amount, 0);
    
    // Répartition par catégorie
    const categoryBreakdown: Record<string, { count: number; amount: number }> = {};
    subscriptions.forEach(sub => {
      const cat = sub.category || 'OTHER';
      if (!categoryBreakdown[cat]) {
        categoryBreakdown[cat] = { count: 0, amount: 0 };
      }
      categoryBreakdown[cat].count++;
      categoryBreakdown[cat].amount += Number(sub.amount);
    });
    
    // Abonnements non confirmés
    const unconfirmedCount = subscriptions.filter(sub => !sub.isUserConfirmed).length;
    
    // =========================================================================
    // 4. CONTACTS (basic stats)
    // =========================================================================
    
    const contactCount = await prisma.contact.count({ where: { userId } });
    const importantContacts = await prisma.contact.count({ where: { userId, isImportant: true } });
    
    // =========================================================================
    // 5. NOTIFICATIONS
    // =========================================================================
    
    const unreadNotifications = await prisma.notification.count({
      where: { userId, status: { in: ['PENDING', 'SENT', 'DELIVERED'] } },
    });
    
    // =========================================================================
    // RÉPONSE
    // =========================================================================
    
    return NextResponse.json({
      summary: {
        // Connexions
        connections: {
          total: connections.length,
          active: activeConnections.length,
          lastSync: gmailConnection?.lastSyncAt || null,
          gmailEmail: gmailConnection?.accountEmail || null,
        },
        
        // Emails
        emails: {
          ...emailStats,
          recent: recentEmails,
        },
        
        // Abonnements
        subscriptions: {
          total: subscriptions.length,
          totalMonthly: Math.round(totalMonthly * 100) / 100,
          totalYearly: Math.round(totalMonthly * 12 * 100) / 100,
          unconfirmed: unconfirmedCount,
          upcoming: upcomingSubscriptions,
          upcomingTotal: Math.round(upcomingTotal * 100) / 100,
          upcomingCount: upcomingSubscriptions.length,
          byCategory: categoryBreakdown,
        },
        
        // Contacts
        contacts: {
          total: contactCount,
          important: importantContacts,
        },
        
        // Notifications
        notifications: {
          unread: unreadNotifications,
        },
      },
    });
    
  } catch (error) {
    console.error('Erreur GET /api/dashboard/summary:', error);
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}
