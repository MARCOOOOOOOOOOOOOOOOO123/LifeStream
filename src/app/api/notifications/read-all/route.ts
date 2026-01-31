/**
 * POST /api/notifications/read-all - Marquer toutes comme lues
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { markAllAsRead } from '@/lib/services/notification.service';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const result = await markAllAsRead(session.user.id);
    return NextResponse.json({ success: true, count: result.count });
  } catch (error) {
    console.error('Erreur POST /api/notifications/read-all:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
