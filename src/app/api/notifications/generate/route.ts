/**
 * POST /api/notifications/generate - Génère les alertes automatiques
 * 
 * Parcourt les abonnements actifs et crée des notifications
 * pour ceux dont le prélèvement approche.
 * 
 * À appeler manuellement ou via un cron job.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { generateSubscriptionAlerts } from '@/lib/services/notification.service';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const result = await generateSubscriptionAlerts(session.user.id);

    return NextResponse.json({
      success: result.success,
      alertsGenerated: result.alertsGenerated,
      notificationsCreated: result.notificationsCreated,
      errors: result.errors,
    });
  } catch (error) {
    console.error('Erreur POST /api/notifications/generate:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
