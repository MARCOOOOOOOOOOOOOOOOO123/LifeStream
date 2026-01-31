/**
 * LIFESTREAM - API Subscription by ID
 * 
 * 🎯 BUT : Gérer un abonnement spécifique
 * 
 * GET /api/subscriptions/[id] - Détail d'un abonnement
 * PATCH /api/subscriptions/[id] - Modifier un abonnement
 * DELETE /api/subscriptions/[id] - Supprimer un abonnement
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db/prisma';

/**
 * GET /api/subscriptions/[id]
 * Récupère le détail d'un abonnement
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    
    const subscription = await prisma.subscription.findFirst({
      where: {
        id: params.id,
        userId: session.user.id,
      },
      include: {
        sourceEmail: {
          select: {
            id: true,
            subject: true,
            fromEmail: true,
            snippet: true,
            receivedAt: true,
          },
        },
        alerts: {
          orderBy: { alertDate: 'desc' },
          take: 5,
        },
        billingHistory: {
          orderBy: { billedAt: 'desc' },
          take: 12,
        },
      },
    });
    
    if (!subscription) {
      return NextResponse.json({ error: 'Abonnement non trouvé' }, { status: 404 });
    }
    
    return NextResponse.json({ subscription });
    
  } catch (error) {
    console.error('Erreur GET /api/subscriptions/[id]:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

/**
 * PATCH /api/subscriptions/[id]
 * Met à jour un abonnement
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    
    // Vérifier que l'abonnement appartient à l'utilisateur
    const existing = await prisma.subscription.findFirst({
      where: {
        id: params.id,
        userId: session.user.id,
      },
    });
    
    if (!existing) {
      return NextResponse.json({ error: 'Abonnement non trouvé' }, { status: 404 });
    }
    
    const body = await request.json();
    
    // Champs autorisés à modifier
    const allowedFields = [
      'name', 'provider', 'description', 'amount', 'currency',
      'billingCycle', 'nextBillingDate', 'status', 'category',
      'logoUrl', 'color', 'notes', 'cancelUrl', 'isUserConfirmed',
    ];
    
    // Construire l'objet de mise à jour
    const updateData: any = {};
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        if (field === 'nextBillingDate' && body[field]) {
          updateData[field] = new Date(body[field]);
        } else {
          updateData[field] = body[field];
        }
      }
    }
    
    // Mettre à jour
    const subscription = await prisma.subscription.update({
      where: { id: params.id },
      data: updateData,
    });
    
    return NextResponse.json({
      success: true,
      subscription,
    });
    
  } catch (error) {
    console.error('Erreur PATCH /api/subscriptions/[id]:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

/**
 * DELETE /api/subscriptions/[id]
 * Supprime un abonnement
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    
    // Vérifier que l'abonnement appartient à l'utilisateur
    const existing = await prisma.subscription.findFirst({
      where: {
        id: params.id,
        userId: session.user.id,
      },
    });
    
    if (!existing) {
      return NextResponse.json({ error: 'Abonnement non trouvé' }, { status: 404 });
    }
    
    // Supprimer
    await prisma.subscription.delete({
      where: { id: params.id },
    });
    
    return NextResponse.json({
      success: true,
      message: 'Abonnement supprimé',
    });
    
  } catch (error) {
    console.error('Erreur DELETE /api/subscriptions/[id]:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
