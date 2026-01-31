/**
 * POST /api/notifications/read - Marquer une notification comme lue
 * Body: { id: string }
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { markAsRead } from '@/lib/services/notification.service';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }

    const { id } = await request.json();
    if (!id) {
      return NextResponse.json({ error: 'ID requis' }, { status: 400 });
    }

    await markAsRead(id, session.user.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Erreur POST /api/notifications/read:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
