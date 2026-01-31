/**
 * LIFESTREAM - API Subscription Detection
 * 
 * 🎯 BUT : Lancer l'analyse IA des emails pour détecter les abonnements
 * 
 * POST /api/subscriptions/detect - Lance la détection
 */

import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { detectSubscriptions } from '@/lib/services/subscription-detector.service';

/**
 * POST /api/subscriptions/detect
 * Lance la détection automatique d'abonnements depuis les emails
 */
export async function POST() {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    
    console.log(`🔍 Lancement détection abonnements pour ${session.user.email}`);
    
    // Lancer la détection
    const result = await detectSubscriptions(session.user.id);
    
    if (result.success) {
      return NextResponse.json({
        success: true,
        message: `Détection terminée ! ${result.subscriptionsCreated} abonnements créés, ${result.subscriptionsUpdated} mis à jour.`,
        stats: {
          emailsAnalyzed: result.emailsAnalyzed,
          subscriptionsCreated: result.subscriptionsCreated,
          subscriptionsUpdated: result.subscriptionsUpdated,
        },
        errors: result.errors.length > 0 ? result.errors : undefined,
      });
    } else {
      return NextResponse.json({
        success: false,
        error: 'Erreur lors de la détection',
        errors: result.errors,
      }, { status: 500 });
    }
    
  } catch (error) {
    console.error('Erreur POST /api/subscriptions/detect:', error);
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}
