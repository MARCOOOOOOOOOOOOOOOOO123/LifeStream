/**
 * LIFESTREAM - Subscription Detector Service
 * 
 * 🎯 BUT : Analyser les emails pour détecter automatiquement les abonnements
 * 
 * Ce service :
 * 1. Récupère les emails marqués comme "subscription" dans la base
 * 2. Analyse le contenu pour extraire : montant, date, fournisseur
 * 3. Crée ou met à jour les abonnements détectés
 */

import { prisma } from '@/lib/db/prisma';
import { 
  SubscriptionStatus, 
  SubscriptionCategory, 
  BillingCycle,
  Email 
} from '@prisma/client';

// ============================================================================
// TYPES
// ============================================================================

export interface ExtractedSubscription {
  name: string;
  provider: string;
  amount: number | null;
  currency: string;
  billingCycle: BillingCycle;
  category: SubscriptionCategory;
  confidence: number; // 0-1, niveau de confiance de l'extraction
}

export interface DetectionResult {
  success: boolean;
  emailsAnalyzed: number;
  subscriptionsCreated: number;
  subscriptionsUpdated: number;
  errors: string[];
}

// ============================================================================
// PATTERNS DE DÉTECTION
// ============================================================================

/**
 * Patterns pour extraire les montants des emails
 * Supporte : 12,99€ | 12.99 EUR | €12.99 | 12,99 euros
 */
const AMOUNT_PATTERNS = [
  // Format français : 12,99 €
  /(\d+[,\.]\d{2})\s*€/gi,
  // Format : € 12.99
  /€\s*(\d+[,\.]\d{2})/gi,
  // Format texte : 12,99 euros
  /(\d+[,\.]\d{2})\s*euros?/gi,
  // Format EUR : 12.99 EUR
  /(\d+[,\.]\d{2})\s*EUR/gi,
  // Format USD : $12.99 ou 12.99 USD
  /\$\s*(\d+[,\.]\d{2})/gi,
  /(\d+[,\.]\d{2})\s*USD/gi,
  // Montant total/à payer
  /(?:total|montant|à payer|amount)[:\s]*(\d+[,\.]\d{2})/gi,
];

/**
 * Mapping des domaines email vers les fournisseurs connus
 */
const PROVIDER_MAPPING: Record<string, { 
  name: string; 
  category: SubscriptionCategory;
  logoUrl?: string;
}> = {
  // Streaming Vidéo
  'netflix.com': { name: 'Netflix', category: 'STREAMING', logoUrl: 'https://logo.clearbit.com/netflix.com' },
  'disneyplus.com': { name: 'Disney+', category: 'STREAMING', logoUrl: 'https://logo.clearbit.com/disneyplus.com' },
  'primevideo.com': { name: 'Amazon Prime Video', category: 'STREAMING' },
  'amazon.com': { name: 'Amazon', category: 'SHOPPING', logoUrl: 'https://logo.clearbit.com/amazon.com' },
  'amazon.fr': { name: 'Amazon', category: 'SHOPPING', logoUrl: 'https://logo.clearbit.com/amazon.fr' },
  'hbomax.com': { name: 'HBO Max', category: 'STREAMING' },
  'youtube.com': { name: 'YouTube Premium', category: 'STREAMING', logoUrl: 'https://logo.clearbit.com/youtube.com' },
  'crunchyroll.com': { name: 'Crunchyroll', category: 'STREAMING' },
  'canalplus.com': { name: 'Canal+', category: 'STREAMING' },
  
  // Streaming Musique
  'spotify.com': { name: 'Spotify', category: 'STREAMING', logoUrl: 'https://logo.clearbit.com/spotify.com' },
  'deezer.com': { name: 'Deezer', category: 'STREAMING', logoUrl: 'https://logo.clearbit.com/deezer.com' },
  'apple.com': { name: 'Apple', category: 'SOFTWARE', logoUrl: 'https://logo.clearbit.com/apple.com' },
  
  // Software
  'adobe.com': { name: 'Adobe', category: 'SOFTWARE', logoUrl: 'https://logo.clearbit.com/adobe.com' },
  'microsoft.com': { name: 'Microsoft', category: 'SOFTWARE', logoUrl: 'https://logo.clearbit.com/microsoft.com' },
  'dropbox.com': { name: 'Dropbox', category: 'CLOUD_STORAGE', logoUrl: 'https://logo.clearbit.com/dropbox.com' },
  'notion.so': { name: 'Notion', category: 'SOFTWARE', logoUrl: 'https://logo.clearbit.com/notion.so' },
  'figma.com': { name: 'Figma', category: 'SOFTWARE', logoUrl: 'https://logo.clearbit.com/figma.com' },
  'github.com': { name: 'GitHub', category: 'SOFTWARE', logoUrl: 'https://logo.clearbit.com/github.com' },
  'slack.com': { name: 'Slack', category: 'SOFTWARE', logoUrl: 'https://logo.clearbit.com/slack.com' },
  'zoom.us': { name: 'Zoom', category: 'SOFTWARE', logoUrl: 'https://logo.clearbit.com/zoom.us' },
  'canva.com': { name: 'Canva', category: 'SOFTWARE', logoUrl: 'https://logo.clearbit.com/canva.com' },
  'openai.com': { name: 'OpenAI / ChatGPT', category: 'SOFTWARE', logoUrl: 'https://logo.clearbit.com/openai.com' },
  
  // Cloud Storage
  'google.com': { name: 'Google', category: 'CLOUD_STORAGE', logoUrl: 'https://logo.clearbit.com/google.com' },
  'icloud.com': { name: 'iCloud', category: 'CLOUD_STORAGE' },
  
  // Telecom FR
  'orange.fr': { name: 'Orange', category: 'TELECOM', logoUrl: 'https://logo.clearbit.com/orange.fr' },
  'sfr.fr': { name: 'SFR', category: 'TELECOM', logoUrl: 'https://logo.clearbit.com/sfr.fr' },
  'free.fr': { name: 'Free', category: 'TELECOM', logoUrl: 'https://logo.clearbit.com/free.fr' },
  'bouyguestelecom.fr': { name: 'Bouygues Telecom', category: 'TELECOM' },
  'sosh.fr': { name: 'Sosh', category: 'TELECOM' },
  
  // Energie FR
  'edf.fr': { name: 'EDF', category: 'UTILITIES', logoUrl: 'https://logo.clearbit.com/edf.fr' },
  'engie.fr': { name: 'Engie', category: 'UTILITIES', logoUrl: 'https://logo.clearbit.com/engie.fr' },
  'totalenergies.fr': { name: 'TotalEnergies', category: 'UTILITIES' },
  
  // Transport FR
  'sncf.com': { name: 'SNCF', category: 'TRANSPORTATION', logoUrl: 'https://logo.clearbit.com/sncf.com' },
  'oui.sncf': { name: 'SNCF', category: 'TRANSPORTATION' },
  'blablacar.fr': { name: 'BlaBlaCar', category: 'TRANSPORTATION' },
  
  // Assurances FR
  'maif.fr': { name: 'MAIF', category: 'FINANCE', logoUrl: 'https://logo.clearbit.com/maif.fr' },
  'macif.fr': { name: 'MACIF', category: 'FINANCE' },
  'axa.fr': { name: 'AXA', category: 'FINANCE', logoUrl: 'https://logo.clearbit.com/axa.fr' },
  
  // Banques FR
  'boursorama.com': { name: 'Boursorama', category: 'FINANCE', logoUrl: 'https://logo.clearbit.com/boursorama.com' },
  'fortuneo.fr': { name: 'Fortuneo', category: 'FINANCE' },
  'revolut.com': { name: 'Revolut', category: 'FINANCE', logoUrl: 'https://logo.clearbit.com/revolut.com' },
  'n26.com': { name: 'N26', category: 'FINANCE', logoUrl: 'https://logo.clearbit.com/n26.com' },
  
  // Gaming
  'playstation.com': { name: 'PlayStation Plus', category: 'GAMING', logoUrl: 'https://logo.clearbit.com/playstation.com' },
  'xbox.com': { name: 'Xbox Game Pass', category: 'GAMING', logoUrl: 'https://logo.clearbit.com/xbox.com' },
  'nintendo.com': { name: 'Nintendo Online', category: 'GAMING', logoUrl: 'https://logo.clearbit.com/nintendo.com' },
  'steampowered.com': { name: 'Steam', category: 'GAMING', logoUrl: 'https://logo.clearbit.com/steampowered.com' },
  
  // Food Delivery
  'ubereats.com': { name: 'Uber Eats', category: 'FOOD_DELIVERY', logoUrl: 'https://logo.clearbit.com/ubereats.com' },
  'deliveroo.fr': { name: 'Deliveroo', category: 'FOOD_DELIVERY', logoUrl: 'https://logo.clearbit.com/deliveroo.fr' },
  'justeat.fr': { name: 'Just Eat', category: 'FOOD_DELIVERY' },
  
  // Fitness
  'basicfit.com': { name: 'Basic-Fit', category: 'HEALTH_FITNESS', logoUrl: 'https://logo.clearbit.com/basicfit.com' },
  'fitness-park.fr': { name: 'Fitness Park', category: 'HEALTH_FITNESS' },
};

/**
 * Mots-clés indiquant une facture/abonnement
 */
const SUBSCRIPTION_KEYWORDS = [
  // Français
  'facture', 'reçu', 'paiement', 'abonnement', 'prélèvement',
  'mensuel', 'annuel', 'renouvellement', 'confirmation',
  'votre commande', 'récapitulatif', 'relevé',
  // Anglais
  'invoice', 'receipt', 'payment', 'subscription', 'billing',
  'monthly', 'yearly', 'renewal', 'confirmation', 'statement',
  'your order', 'summary', 'charged',
];

// ============================================================================
// FONCTIONS D'EXTRACTION
// ============================================================================

/**
 * Extrait le montant d'un texte
 */
function extractAmount(text: string): number | null {
  for (const pattern of AMOUNT_PATTERNS) {
    const matches = text.matchAll(pattern);
    for (const match of matches) {
      if (match[1]) {
        // Convertir en nombre (remplacer virgule par point)
        const amount = parseFloat(match[1].replace(',', '.'));
        // Filtrer les montants aberrants (< 0.50€ ou > 1000€)
        if (amount >= 0.50 && amount <= 1000) {
          return amount;
        }
      }
    }
  }
  return null;
}

/**
 * Identifie le fournisseur depuis l'email
 */
function identifyProvider(fromEmail: string, subject: string): {
  name: string;
  category: SubscriptionCategory;
  logoUrl?: string;
} | null {
  // Extraire le domaine de l'email
  const domain = fromEmail.split('@')[1]?.toLowerCase();
  
  if (!domain) return null;
  
  // Chercher dans le mapping
  for (const [providerDomain, info] of Object.entries(PROVIDER_MAPPING)) {
    if (domain.includes(providerDomain) || domain.endsWith(providerDomain)) {
      return info;
    }
  }
  
  // Si pas trouvé, utiliser le domaine comme nom
  const domainName = domain.split('.')[0];
  return {
    name: domainName.charAt(0).toUpperCase() + domainName.slice(1),
    category: 'OTHER' as SubscriptionCategory,
  };
}

/**
 * Détermine le cycle de facturation depuis le texte
 */
function detectBillingCycle(text: string): BillingCycle {
  const textLower = text.toLowerCase();
  
  if (textLower.includes('annuel') || textLower.includes('yearly') || textLower.includes('annual') || textLower.includes('/an')) {
    return 'YEARLY';
  }
  if (textLower.includes('trimestriel') || textLower.includes('quarterly') || textLower.includes('3 mois')) {
    return 'QUARTERLY';
  }
  if (textLower.includes('hebdomadaire') || textLower.includes('weekly') || textLower.includes('/semaine')) {
    return 'WEEKLY';
  }
  
  // Par défaut : mensuel
  return 'MONTHLY';
}

/**
 * Calcule un score de confiance pour la détection
 */
function calculateConfidence(
  hasAmount: boolean,
  hasKnownProvider: boolean,
  hasKeywords: boolean
): number {
  let score = 0;
  
  if (hasAmount) score += 0.4;
  if (hasKnownProvider) score += 0.4;
  if (hasKeywords) score += 0.2;
  
  return Math.min(score, 1);
}

/**
 * Vérifie si un texte contient des mots-clés d'abonnement
 */
function hasSubscriptionKeywords(text: string): boolean {
  const textLower = text.toLowerCase();
  return SUBSCRIPTION_KEYWORDS.some(keyword => textLower.includes(keyword));
}

// ============================================================================
// FONCTION PRINCIPALE
// ============================================================================

/**
 * Analyse un email et extrait les informations d'abonnement
 */
export function analyzeEmail(email: Email): ExtractedSubscription | null {
  const textToAnalyze = `${email.subject} ${email.snippet || ''} ${email.bodyText || ''}`;
  
  // Vérifier si c'est potentiellement une facture
  if (!hasSubscriptionKeywords(textToAnalyze) && !email.isSubscription) {
    return null;
  }
  
  // Identifier le fournisseur
  const provider = identifyProvider(email.fromEmail, email.subject);
  if (!provider) return null;
  
  // Extraire le montant
  const amount = extractAmount(textToAnalyze);
  
  // Détecter le cycle de facturation
  const billingCycle = detectBillingCycle(textToAnalyze);
  
  // Calculer la confiance
  const confidence = calculateConfidence(
    amount !== null,
    PROVIDER_MAPPING[email.fromEmail.split('@')[1]?.toLowerCase()] !== undefined,
    hasSubscriptionKeywords(textToAnalyze)
  );
  
  // Ne retourner que si confiance suffisante
  if (confidence < 0.3) return null;
  
  return {
    name: provider.name,
    provider: provider.name,
    amount,
    currency: 'EUR',
    billingCycle,
    category: provider.category,
    confidence,
  };
}

/**
 * Lance la détection d'abonnements pour un utilisateur
 */
export async function detectSubscriptions(userId: string): Promise<DetectionResult> {
  const errors: string[] = [];
  let subscriptionsCreated = 0;
  let subscriptionsUpdated = 0;
  
  try {
    // Récupérer les emails non traités
    const emails = await prisma.email.findMany({
      where: {
        connection: {
          userId,
        },
        isProcessed: false,
      },
      orderBy: {
        receivedAt: 'desc',
      },
      take: 200, // Limiter pour éviter de surcharger
    });
    
    console.log(`📧 Analyse de ${emails.length} emails pour l'utilisateur ${userId}`);
    
    // Grouper les détections par fournisseur pour éviter les doublons
    const detectionsByProvider = new Map<string, {
      extraction: ExtractedSubscription;
      email: Email;
    }>();
    
    for (const email of emails) {
      try {
        const extraction = analyzeEmail(email);
        
        if (extraction) {
          // Garder la détection avec le montant le plus élevé pour chaque fournisseur
          const existing = detectionsByProvider.get(extraction.provider);
          if (!existing || (extraction.amount && (!existing.extraction.amount || extraction.amount > existing.extraction.amount))) {
            detectionsByProvider.set(extraction.provider, { extraction, email });
          }
        }
        
        // Marquer l'email comme traité
        await prisma.email.update({
          where: { id: email.id },
          data: {
            isProcessed: true,
            processedAt: new Date(),
            extractedData: extraction ? {
              provider: extraction.provider,
              amount: extraction.amount,
              confidence: extraction.confidence,
            } : null,
          },
        });
        
      } catch (emailError) {
        errors.push(`Erreur email ${email.id}: ${emailError}`);
      }
    }
    
    // Créer ou mettre à jour les abonnements
    for (const [provider, { extraction, email }] of detectionsByProvider) {
      try {
        // Vérifier si l'abonnement existe déjà
        const existingSubscription = await prisma.subscription.findFirst({
          where: {
            userId,
            provider: extraction.provider,
          },
        });
        
        if (existingSubscription) {
          // Mettre à jour si on a un nouveau montant
          if (extraction.amount && extraction.amount !== Number(existingSubscription.amount)) {
            await prisma.subscription.update({
              where: { id: existingSubscription.id },
              data: {
                amount: extraction.amount,
                lastBillingDate: email.receivedAt,
              },
            });
            subscriptionsUpdated++;
          }
        } else {
          // Créer un nouvel abonnement
          await prisma.subscription.create({
            data: {
              userId,
              name: extraction.name,
              provider: extraction.provider,
              amount: extraction.amount || 0,
              currency: extraction.currency,
              billingCycle: extraction.billingCycle,
              category: extraction.category,
              status: 'ACTIVE',
              isAutoDetected: true,
              isUserConfirmed: false,
              emailId: email.id,
              lastBillingDate: email.receivedAt,
              // Calculer la prochaine date de facturation
              nextBillingDate: calculateNextBillingDate(email.receivedAt, extraction.billingCycle),
            },
          });
          subscriptionsCreated++;
        }
        
      } catch (subError) {
        errors.push(`Erreur création abonnement ${provider}: ${subError}`);
      }
    }
    
    console.log(`✅ Détection terminée: ${subscriptionsCreated} créés, ${subscriptionsUpdated} mis à jour`);
    
    return {
      success: true,
      emailsAnalyzed: emails.length,
      subscriptionsCreated,
      subscriptionsUpdated,
      errors,
    };
    
  } catch (error) {
    console.error('Erreur détection abonnements:', error);
    return {
      success: false,
      emailsAnalyzed: 0,
      subscriptionsCreated: 0,
      subscriptionsUpdated: 0,
      errors: [String(error)],
    };
  }
}

/**
 * Calcule la prochaine date de facturation
 */
function calculateNextBillingDate(lastDate: Date, cycle: BillingCycle): Date {
  const next = new Date(lastDate);
  
  switch (cycle) {
    case 'DAILY':
      next.setDate(next.getDate() + 1);
      break;
    case 'WEEKLY':
      next.setDate(next.getDate() + 7);
      break;
    case 'BIWEEKLY':
      next.setDate(next.getDate() + 14);
      break;
    case 'MONTHLY':
      next.setMonth(next.getMonth() + 1);
      break;
    case 'QUARTERLY':
      next.setMonth(next.getMonth() + 3);
      break;
    case 'BIANNUAL':
      next.setMonth(next.getMonth() + 6);
      break;
    case 'YEARLY':
      next.setFullYear(next.getFullYear() + 1);
      break;
    default:
      next.setMonth(next.getMonth() + 1);
  }
  
  return next;
}

/**
 * Récupère les statistiques d'abonnements pour un utilisateur
 */
export async function getSubscriptionStats(userId: string) {
  const subscriptions = await prisma.subscription.findMany({
    where: {
      userId,
      status: 'ACTIVE',
    },
  });
  
  const totalMonthly = subscriptions.reduce((sum, sub) => {
    const amount = Number(sub.amount);
    switch (sub.billingCycle) {
      case 'YEARLY':
        return sum + amount / 12;
      case 'QUARTERLY':
        return sum + amount / 3;
      case 'WEEKLY':
        return sum + amount * 4;
      case 'DAILY':
        return sum + amount * 30;
      default:
        return sum + amount;
    }
  }, 0);
  
  const byCategory = subscriptions.reduce((acc, sub) => {
    const category = sub.category;
    if (!acc[category]) {
      acc[category] = { count: 0, amount: 0 };
    }
    acc[category].count++;
    acc[category].amount += Number(sub.amount);
    return acc;
  }, {} as Record<string, { count: number; amount: number }>);
  
  return {
    totalCount: subscriptions.length,
    totalMonthly: Math.round(totalMonthly * 100) / 100,
    totalYearly: Math.round(totalMonthly * 12 * 100) / 100,
    byCategory,
  };
}
