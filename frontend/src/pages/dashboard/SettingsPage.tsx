import { useState } from 'react';
import { Bell, CheckCircle2, Sliders } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { useTheme } from '@/context/ThemeContext';
import { useNotifications } from '@/hooks/useNotifications';

export function SettingsPage() {
  const { density, setDensity } = useTheme();
  const { notify } = useNotifications();

  const [emailAlerts, setEmailAlerts] = useState(true);
  const [approvalAlerts, setApprovalAlerts] = useState(true);
  const [weeklyDigest, setWeeklyDigest] = useState(false);

  const handleSave = () => {
    notify(
      'Preferences Saved',
      `Interface density (${density}) and notification preferences updated locally.`,
      'success'
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Workspace Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure local display density and notification preferences for your dashboard session.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-primary" />
            <CardTitle className="text-base">Display Density</CardTitle>
          </div>
          <CardDescription>Choose your preferred spacing mode for tables and cards.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          {(['comfortable', 'compact'] as const).map((mode) => (
            <Button
              key={mode}
              type="button"
              variant={density === mode ? 'default' : 'outline'}
              size="sm"
              onClick={() => setDensity(mode)}
              className="capitalize"
            >
              {mode}
            </Button>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-secondary" />
            <CardTitle className="text-base">Notification Preferences</CardTitle>
          </div>
          <CardDescription>Frontend demonstration settings prepared for backend user profiles.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Checkbox
            label="Receive email alerts for new enquiries and assignments"
            checked={emailAlerts}
            onChange={(e) => setEmailAlerts(e.target.checked)}
          />
          <Checkbox
            label="Show approval and verification status notifications"
            checked={approvalAlerts}
            onChange={(e) => setApprovalAlerts(e.target.checked)}
          />
          <Checkbox
            label="Weekly activity summary digest"
            checked={weeklyDigest}
            onChange={(e) => setWeeklyDigest(e.target.checked)}
          />
          <div className="pt-2">
            <Button type="button" size="sm" onClick={handleSave}>
              <CheckCircle2 className="h-4 w-4" />
              Save Preferences
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
