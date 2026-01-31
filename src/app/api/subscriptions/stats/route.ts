/**
 * LIFESTREAM - API Subscription Stats
 * 
 * 🎯 BUT : Fournir des statistiques sur les abonnements
 * 
 * GET /api/subscriptions/stats - Récupère les statistiques
 */

import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getSubscriptionStats } from '@/lib/services/subscription-detector.service';
import { prisma } from '@/lib/db/prisma';

/**
 * GET /api/subscriptions/stats
 * Récupère les statistiques d'abonnements
 */
export async function GET() {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    
    // Stats de base
    const stats = await getSubscriptionStats(session.user.id);
    
    // Prochains prélèvements (7 jours)
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
    
    const upcoming = await prisma.subscription.findMany({
      where: {
        userId: session.user.id,
        status: 'ACTIVE',
        nextBillingDate: {
          gte: new Date(),
          lte: sevenDaysFromNow,
        },
      },
      orderBy: {
        nextBillingDate: 'asc',
      },
      select: {
        id: true,
        name: true,
        amount: true,
        currency: true,
        nextBillingDate: true,
        logoUrl: true,
      },
    });
    
    // Formater les prochains prélèvements
    const upcomingFormatted = upcoming.map(sub => ({
      id: sub.id,
      name: sub.name,
      amount: Number(sub.amount),
      currency: sub.currency,
      nextBillingDate: sub.nextBillingDate,
      logoUrl: sub.logoUrl,
      daysUntil: sub.nextBillingDate 
        ? Math.ceil((sub.nextBillingDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
        : null,
    }));
    
    // Total des prochains prélèvements
    const upcomingTotal = upcomingFormatted.reduce((sum, sub) => sum + sub.amount, 0);
    
    return NextResponse.json({
      stats: {
        ...stats,
        upcoming: {
          count: upcomingFormatted.length,
          total: Math.round(upcomingTotal * 100) / 100,
          subscriptions: upcomingFormatted,
        },
      },
    });
    
  } catch (error) {
    console.error('Erreur GET /api/subscriptions/stats:', error);
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}
