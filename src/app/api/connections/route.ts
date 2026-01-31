/**
 * LIFESTREAM - API Connections
 * GET /api/connections - Liste les connexions de l'utilisateur
 * POST /api/connections - Crée une nouvelle connexion (callback OAuth)
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db/prisma';

export async function GET() {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    
    const connections = await prisma.connection.findMany({
      where: { userId: session.user.id },
      select: {
        id: true,
        type: true,
        status: true,
        accountEmail: true,
        lastSyncAt: true,
        lastSyncError: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            emails: true,
            syncJobs: true,
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    
    // Formater les connexions pour le frontend
    const formattedConnections = connections.map(conn => ({
      id: conn.id,
      type: conn.type,
      status: conn.status,
      accountEmail: conn.accountEmail,
      lastSyncAt: conn.lastSyncAt,
      lastSyncError: conn.lastSyncError,
      emailCount: conn._count.emails,
      syncJobCount: conn._count.syncJobs,
      createdAt: conn.createdAt,
      updatedAt: conn.updatedAt,
    }));
    
    return NextResponse.json({ connections: formattedConnections });
    
  } catch (error) {
    console.error('Erreur GET /api/connections:', error);
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}
