/**
 * LIFESTREAM - Connection by ID
 * GET /api/connections/[id] - Détail d'une connexion
 * DELETE /api/connections/[id] - Supprime une connexion
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db/prisma';
import { getSyncStatus } from '@/lib/services/email-sync.service';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    
    const connection = await prisma.connection.findFirst({
      where: {
        id: params.id,
        userId: session.user.id,
      },
      select: {
        id: true,
        type: true,
        status: true,
        accountEmail: true,
        lastSyncAt: true,
        lastSyncError: true,
        metadata: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            emails: true,
            syncJobs: true,
          }
        }
      }
    });
    
    if (!connection) {
      return NextResponse.json({ error: 'Connexion non trouvée' }, { status: 404 });
    }
    
    // Récupérer le statut de sync
    const syncStatus = await getSyncStatus(connection.id);
    
    return NextResponse.json({
      connection: {
        ...connection,
        emailCount: connection._count.emails,
        syncJobCount: connection._count.syncJobs,
      },
      syncStatus,
    });
    
  } catch (error) {
    console.error('Erreur GET /api/connections/[id]:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    
    // Vérifier que la connexion appartient à l'utilisateur
    const connection = await prisma.connection.findFirst({
      where: {
        id: params.id,
        userId: session.user.id,
      },
      select: {
        id: true,
        _count: {
          select: {
            emails: true,
          }
        }
      }
    });
    
    if (!connection) {
      return NextResponse.json({ error: 'Connexion non trouvée' }, { status: 404 });
    }
    
    const emailCount = connection._count.emails;
    
    // Supprimer la connexion (cascade supprime emails et syncJobs)
    await prisma.connection.delete({
      where: { id: params.id }
    });
    
    return NextResponse.json({
      success: true,
      message: 'Connexion supprimée',
      deletedEmails: emailCount,
    });
    
  } catch (error) {
    console.error('Erreur DELETE /api/connections/[id]:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
