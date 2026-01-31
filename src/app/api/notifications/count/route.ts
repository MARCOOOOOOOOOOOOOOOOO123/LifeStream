/**
 * GET /api/notifications/count - Nombre de notifications non lues
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { getNotificationCount } from '@/lib/services/notification.service';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const count = await getNotificationCount(session.user.id);
    return NextResponse.json(count);
  } catch (error) {
    console.error('Erreur GET /api/notifications/count:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
