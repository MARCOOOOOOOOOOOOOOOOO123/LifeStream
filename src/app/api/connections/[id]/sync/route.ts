/**
 * LIFESTREAM - Sync Connection
 * POST /api/connections/[id]/sync - Lance une synchronisation
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db/prisma';
import { syncGmailEmails, getSyncStatus } from '@/lib/services/email-sync.service';
import { ConnectionType, JobStatus } from '@prisma/client';

export async function POST(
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
      }
    });
    
    if (!connection) {
      return NextResponse.json({ error: 'Connexion non trouvée' }, { status: 404 });
    }
    
    // Vérifier qu'une sync n'est pas déjà en cours
    const runningJob = await prisma.syncJob.findFirst({
      where: {
        connectionId: params.id,
        status: JobStatus.RUNNING,
      }
    });
    
    if (runningJob) {
      return NextResponse.json({
        error: 'Une synchronisation est déjà en cours',
        jobId: runningJob.id,
      }, { status: 409 });
    }
    
    // Parser les options du body
    const body = await request.json().catch(() => ({}));
    const fullSync = body.fullSync === true;
    const maxEmails = Math.min(body.maxEmails || 100, 500);
    
    // Lancer la sync selon le type de connexion
    let result;
    
    switch (connection.type) {
      case ConnectionType.GMAIL:
        result = await syncGmailEmails(params.id, { fullSync, maxEmails });
        break;
        
      default:
        return NextResponse.json({
          error: `Type de connexion non supporté: ${connection.type}`
        }, { status: 400 });
    }
    
    if (result.success) {
      return NextResponse.json({
        success: true,
        message: 'Synchronisation terminée',
        stats: {
          emailsProcessed: result.emailsProcessed,
          emailsCreated: result.emailsCreated,
          emailsSkipped: result.emailsSkipped,
          subscriptionsDetected: result.subscriptionsDetected,
        }
      });
    } else {
      return NextResponse.json({
        success: false,
        error: result.error || 'Erreur de synchronisation',
      }, { status: 500 });
    }
    
  } catch (error) {
    console.error('Erreur POST /api/connections/[id]/sync:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

export async function GET(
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
      }
    });
    
    if (!connection) {
      return NextResponse.json({ error: 'Connexion non trouvée' }, { status: 404 });
    }
    
    const status = await getSyncStatus(params.id);
    
    return NextResponse.json(status);
    
  } catch (error) {
    console.error('Erreur GET /api/connections/[id]/sync:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
