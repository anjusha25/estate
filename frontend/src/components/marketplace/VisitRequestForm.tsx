import { useState } from 'react';
import { Calendar, CheckCircle2, Info, LogIn } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useNotifications } from '@/hooks/useNotifications';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { platformApi } from '@/services/platformApiService';
import type { ApiError } from '@/services/types';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { recordLocalInteraction } from '@/store/slices/marketplaceSlice';

interface VisitRequestFormProps {
  propertyId: string;
  propertyTitle: string;
  sourceLabel: string;
}

export function VisitRequestForm({
  propertyId,
  propertyTitle,
  sourceLabel,
}: VisitRequestFormProps) {
  const dispatch = useAppDispatch();
  const { notify } = useNotifications();
  const location = useLocation();
  const auth = useAppSelector((state) => state.auth);
  const loginReturnUrl = `${ROUTE_PATHS.AUTH.LOGIN}?redirect=${encodeURIComponent(location.pathname)}`;

  const [visitorName, setVisitorName] = useState(auth.userName ?? '');
  const [visitorEmail, setVisitorEmail] = useState(auth.email ?? '');
  const [visitDate, setVisitDate] = useState('');
  const [timeSlot, setTimeSlot] = useState('10:00 AM – 11:00 AM');
  const [visitType, setVisitType] = useState('In-Person Tour');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [recorded, setRecorded] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitorName.trim() || !visitorEmail.trim() || !visitDate) {
      setError('Please enter your name, email, and preferred visit date.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const numericId = /^\d+$/.test(propertyId) ? Number(propertyId) : null;
      if (numericId !== null) {
        await platformApi.marketplace.createVisitRequest({
          listing: numericId,
          visitor_name: visitorName.trim(),
          visitor_email: visitorEmail.trim(),
          preferred_date: visitDate,
          preferred_time: timeSlot,
          notes: `${visitType}${notes ? ` — ${notes}` : ''}`,
        });
      }
      dispatch(
        recordLocalInteraction({
          type: 'visit_request',
          targetId: propertyId,
          targetName: propertyTitle,
          sourceLabel,
          senderName: visitorName.trim(),
          senderEmail: visitorEmail.trim(),
          summary: `${visitType} requested for ${visitDate} (${timeSlot})${notes ? ` — ${notes}` : ''}`,
        })
      );
      setRecorded(true);
      notify(
        'Visit Request Submitted',
        `Visit request for ${propertyTitle} on ${visitDate} has been submitted.`,
        'success'
      );
    } catch (err) {
      setError((err as ApiError)?.message || 'Unable to submit visit request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (recorded) {
    return (
      <div className="rounded-lg border border-[#BAE6FD] bg-info-soft/60 p-4 text-sm">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-info" />
          <div className="space-y-1.5">
            <p className="font-semibold text-foreground">Visit Request Submitted</p>
            <p className="text-xs text-muted-foreground">
              Preferred slot: <span className="font-medium text-foreground">{visitDate}</span> ({timeSlot},{' '}
              {visitType}) with <span className="font-medium text-foreground">{sourceLabel}</span>.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => setRecorded(false)}
            >
              Request Another Slot
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      {error && (
        <p role="alert" className="rounded-md bg-destructive-soft px-3 py-2 text-xs font-medium text-destructive">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="visit-date">Preferred Date *</Label>
          <Input
            id="visit-date"
            type="date"
            value={visitDate}
            onChange={(e) => setVisitDate(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="visit-slot">Time Slot</Label>
          <Select id="visit-slot" value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)}>
            <option value="09:00 AM – 10:00 AM">09:00 AM – 10:00 AM</option>
            <option value="10:00 AM – 11:00 AM">10:00 AM – 11:00 AM</option>
            <option value="01:00 PM – 02:00 PM">01:00 PM – 02:00 PM</option>
            <option value="03:00 PM – 04:00 PM">03:00 PM – 04:00 PM</option>
            <option value="05:00 PM – 06:00 PM">05:00 PM – 06:00 PM</option>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="visit-type">Tour Format</Label>
        <Select id="visit-type" value={visitType} onChange={(e) => setVisitType(e.target.value)}>
          <option value="In-Person Tour">In-Person Tour</option>
          <option value="Live Video Walkthrough">Live Video Walkthrough</option>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="visit-name">Your Name *</Label>
          <Input
            id="visit-name"
            placeholder="Alex Morgan"
            value={visitorName}
            onChange={(e) => setVisitorName(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="visit-email">Email *</Label>
          <Input
            id="visit-email"
            type="email"
            placeholder="alex@example.com"
            value={visitorEmail}
            onChange={(e) => setVisitorEmail(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="visit-notes">Notes (Optional)</Label>
        <Textarea
          id="visit-notes"
          rows={2}
          placeholder="Any access instructions or specific areas to inspect..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="flex items-start justify-between gap-2 rounded-md bg-muted/60 p-2.5 text-[11px] text-muted-foreground">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
          <span>
            {auth.isAuthenticated
              ? `Signed in as ${auth.userName}. Your visit request will be scheduled with our property coordinator.`
              : 'Sign in as a Customer / Property Owner to track scheduled visits and return directly to this property.'}
          </span>
        </div>
        {!auth.isAuthenticated && (
          <Link
            to={loginReturnUrl}
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary hover:underline"
          >
            <LogIn className="h-3 w-3" />
            Sign In
          </Link>
        )}
      </div>

      <Button type="submit" variant="secondary" className="w-full" disabled={submitting}>
        <Calendar className="h-4 w-4" />
        {submitting ? 'Submitting...' : 'Request Property Visit'}
      </Button>
    </form>
  );
}
