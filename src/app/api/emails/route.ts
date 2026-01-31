/**
 * LIFESTREAM - API Emails
 * 
 * GET /api/emails - Liste les emails synchronisés
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/db/prisma';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
    }
    
    // Paramètres de requête
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const filter = searchParams.get('filter') || 'all'; // all, subscriptions, receipts, newsletters
    const sort = searchParams.get('sort') || 'date'; // date, sender, subject
    const order = searchParams.get('order') || 'desc'; // asc, desc
    
    // Récupérer la connexion Gmail de l'utilisateur
    const connection = await prisma.connection.findFirst({
      where: {
        userId: session.user.id,
        type: 'GMAIL',
        status: 'ACTIVE',
      },
    });
    
    if (!connection) {
      return NextResponse.json({
        emails: [],
        total: 0,
        page,
        totalPages: 0,
        hasConnection: false,
      });
    }
    
    // Construire les filtres
    const where: any = {
      connectionId: connection.id,
    };
    
    // Filtre par type
    if (filter === 'subscriptions') {
      where.isSubscription = true;
    } else if (filter === 'receipts') {
      where.isReceipt = true;
    } else if (filter === 'newsletters') {
      where.isNewsletter = true;
    }
    
    // Recherche texte
    if (search) {
      where.OR = [
        { subject: { contains: search, mode: 'insensitive' } },
        { fromEmail: { contains: search, mode: 'insensitive' } },
        { fromName: { contains: search, mode: 'insensitive' } },
        { snippet: { contains: search, mode: 'insensitive' } },
      ];
    }
    
    // Ordre de tri
    let orderBy: any = {};
    switch (sort) {
      case 'sender':
        orderBy = { fromEmail: order };
        break;
      case 'subject':
        orderBy = { subject: order };
        break;
      case 'date':
      default:
        orderBy = { receivedAt: order };
        break;
    }
    
    // Compter le total
    const total = await prisma.email.count({ where });
    const totalPages = Math.ceil(total / limit);
    
    // Récupérer les emails avec pagination
    const emails = await prisma.email.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        externalId: true,
        threadId: true,
        fromEmail: true,
        fromName: true,
        toEmail: true,
        subject: true,
        snippet: true,
        isSubscription: true,
        isReceipt: true,
        isNewsletter: true,
        isProcessed: true,
        extractedData: true,
        confidence: true,
        receivedAt: true,
        createdAt: true,
      },
    });
    
    // Calculer les stats
    const stats = await prisma.email.groupBy({
      by: ['isSubscription', 'isReceipt', 'isNewsletter'],
      where: { connectionId: connection.id },
      _count: true,
    });
    
    const totalEmails = await prisma.email.count({
      where: { connectionId: connection.id },
    });
    
    const subscriptionCount = await prisma.email.count({
      where: { connectionId: connection.id, isSubscription: true },
    });
    
    const receiptCount = await prisma.email.count({
      where: { connectionId: connection.id, isReceipt: true },
    });
    
    const newsletterCount = await prisma.email.count({
      where: { connectionId: connection.id, isNewsletter: true },
    });
    
    return NextResponse.json({
      emails,
      total,
      page,
      totalPages,
      limit,
      hasConnection: true,
      stats: {
        total: totalEmails,
        subscriptions: subscriptionCount,
        receipts: receiptCount,
        newsletters: newsletterCount,
      },
    });
    
  } catch (error) {
    console.error('Erreur GET /api/emails:', error);
    return NextResponse.json(
      { error: 'Erreur serveur' },
      { status: 500 }
    );
  }
}
