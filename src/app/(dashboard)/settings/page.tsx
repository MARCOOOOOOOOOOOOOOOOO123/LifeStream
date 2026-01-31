'use client';

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import {
  Settings,
  Bell,
  Shield,
  User,
  Save,
  Loader2,
  Check,
  Globe,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

// ============================================================================
// TYPES
// ============================================================================

interface UserSettings {
  timezone: string;
  language: string;
  currency: string;
  dateFormat: string;
  subscriptionAlertEnabled: boolean;
  subscriptionAlertDays: number;
  subscriptionAlertChannel: string;
  contactReminderEnabled: boolean;
  contactReminderDays: number;
  birthdayReminderEnabled: boolean;
  birthdayReminderDays: number;
}

const DEFAULT_SETTINGS: UserSettings = {
  timezone: 'Europe/Paris',
  language: 'fr',
  currency: 'EUR',
  dateFormat: 'DD/MM/YYYY',
  subscriptionAlertEnabled: true,
  subscriptionAlertDays: 3,
  subscriptionAlertChannel: 'IN_APP',
  contactReminderEnabled: true,
  contactReminderDays: 30,
  birthdayReminderEnabled: true,
  birthdayReminderDays: 7,
};

// ============================================================================
// COMPOSANTS
// ============================================================================

function Toggle({ checked, onChange, label, description }: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <p className="text-sm font-medium text-slate-900 dark:text-white">{label}</p>
        {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors ${
          checked ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full transition-transform shadow-sm ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

// ============================================================================
// PAGE
// ============================================================================

export default function SettingsPage() {
  const { data: session } = useSession();
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      if (res.ok) {
        const data = await res.json();
        if (data.settings) {
          setSettings({
            ...DEFAULT_SETTINGS,
            ...data.settings,
          });
        }
      }
    } catch (error) {
      console.error('Erreur chargement settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      setSaved(false);
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      }
    } catch (error) {
      console.error('Erreur sauvegarde:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const updateSetting = (key: keyof UserSettings, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-3xl">
        <div className="h-8 w-40 bg-slate-200 rounded animate-pulse" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}><CardContent className="h-40 animate-pulse" /></Card>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Paramètres
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Personnalise ton expérience LifeStream
          </p>
        </div>
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : saved ? (
            <Check className="mr-2 h-4 w-4 text-green-500" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          {saved ? 'Sauvegardé !' : 'Sauvegarder'}
        </Button>
      </div>

      {/* Profil */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-indigo-600" />
            Profil
          </CardTitle>
          <CardDescription>Informations de ton compte</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Nom</label>
            <Input value={session?.user?.name || ''} disabled className="mt-1 bg-slate-50" />
          </div>
          <div>
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Email</label>
            <Input value={session?.user?.email || ''} disabled className="mt-1 bg-slate-50" />
          </div>
        </CardContent>
      </Card>

      {/* Préférences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-indigo-600" />
            Préférences
          </CardTitle>
          <CardDescription>Langue, devise et format</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Fuseau horaire</label>
              <select
                value={settings.timezone}
                onChange={(e) => updateSetting('timezone', e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-slate-800 dark:border-slate-700"
              >
                <option value="Europe/Paris">Europe/Paris (UTC+1)</option>
                <option value="Europe/London">Europe/London (UTC)</option>
                <option value="America/New_York">America/New_York (UTC-5)</option>
                <option value="Africa/Douala">Africa/Douala (UTC+1)</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Devise</label>
              <select
                value={settings.currency}
                onChange={(e) => updateSetting('currency', e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-slate-800 dark:border-slate-700"
              >
                <option value="EUR">€ Euro (EUR)</option>
                <option value="USD">$ Dollar (USD)</option>
                <option value="GBP">£ Livre (GBP)</option>
                <option value="XAF">FCFA (XAF)</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Alertes Abonnements */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-indigo-600" />
            Alertes Abonnements
          </CardTitle>
          <CardDescription>Sois prévenu avant chaque prélèvement</CardDescription>
        </CardHeader>
        <CardContent>
          <Toggle
            checked={settings.subscriptionAlertEnabled}
            onChange={(v) => updateSetting('subscriptionAlertEnabled', v)}
            label="Activer les alertes de prélèvement"
            description="Reçois une notification avant chaque prélèvement d'abonnement"
          />

          {settings.subscriptionAlertEnabled && (
            <div className="mt-3 pl-4 border-l-2 border-indigo-200 dark:border-indigo-800 space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Prévenir combien de jours avant ?
                </label>
                <div className="flex items-center gap-3 mt-1">
                  <input
                    type="range"
                    min="1"
                    max="14"
                    value={settings.subscriptionAlertDays}
                    onChange={(e) => updateSetting('subscriptionAlertDays', parseInt(e.target.value))}
                    className="flex-1 accent-indigo-600"
                  />
                  <span className="text-sm font-bold text-indigo-600 min-w-[2rem] text-center">
                    {settings.subscriptionAlertDays}j
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Tu seras prévenu {settings.subscriptionAlertDays} jour{settings.subscriptionAlertDays > 1 ? 's' : ''} avant chaque prélèvement
                </p>
              </div>

              <div>
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Canal de notification</label>
                <div className="flex gap-2 mt-1">
                  {[
                    { value: 'IN_APP', label: '🔔 In-app' },
                    { value: 'EMAIL', label: '📧 Email' },
                    { value: 'PUSH', label: '📱 Push' },
                  ].map((channel) => (
                    <button
                      key={channel.value}
                      onClick={() => updateSetting('subscriptionAlertChannel', channel.value)}
                      className={`px-3 py-1.5 text-sm rounded-lg border transition-colors ${
                        settings.subscriptionAlertChannel === channel.value
                          ? 'bg-indigo-100 border-indigo-300 text-indigo-700 dark:bg-indigo-900 dark:border-indigo-700'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
                      }`}
                    >
                      {channel.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rappels Contacts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5 text-indigo-600" />
            Rappels Contacts
          </CardTitle>
          <CardDescription>Reste en contact avec les personnes importantes</CardDescription>
        </CardHeader>
        <CardContent>
          <Toggle
            checked={settings.contactReminderEnabled}
            onChange={(v) => updateSetting('contactReminderEnabled', v)}
            label="Rappels de reconnexion"
            description="Sois notifié quand tu n'as pas contacté quelqu'un depuis longtemps"
          />

          {settings.contactReminderEnabled && (
            <div className="mt-3 pl-4 border-l-2 border-indigo-200 dark:border-indigo-800">
              <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Délai avant rappel
              </label>
              <div className="flex items-center gap-3 mt-1">
                <input
                  type="range"
                  min="7"
                  max="90"
                  step="7"
                  value={settings.contactReminderDays}
                  onChange={(e) => updateSetting('contactReminderDays', parseInt(e.target.value))}
                  className="flex-1 accent-indigo-600"
                />
                <span className="text-sm font-bold text-indigo-600 min-w-[3rem] text-center">
                  {settings.contactReminderDays}j
                </span>
              </div>
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
            <Toggle
              checked={settings.birthdayReminderEnabled}
              onChange={(v) => updateSetting('birthdayReminderEnabled', v)}
              label="Rappels d'anniversaire"
              description="Ne rate plus aucun anniversaire"
            />

            {settings.birthdayReminderEnabled && (
              <div className="mt-3 pl-4 border-l-2 border-indigo-200 dark:border-indigo-800">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Prévenir combien de jours avant ?
                </label>
                <div className="flex items-center gap-3 mt-1">
                  <input
                    type="range"
                    min="1"
                    max="14"
                    value={settings.birthdayReminderDays}
                    onChange={(e) => updateSetting('birthdayReminderDays', parseInt(e.target.value))}
                    className="flex-1 accent-indigo-600"
                  />
                  <span className="text-sm font-bold text-indigo-600 min-w-[2rem] text-center">
                    {settings.birthdayReminderDays}j
                  </span>
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Bouton sauvegarder en bas */}
      <div className="flex justify-end pb-8">
        <Button onClick={handleSave} disabled={isSaving} size="lg">
          {isSaving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : saved ? (
            <Check className="mr-2 h-4 w-4" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          {saved ? 'Sauvegardé !' : 'Sauvegarder les paramètres'}
        </Button>
      </div>
    </div>
  );
}
