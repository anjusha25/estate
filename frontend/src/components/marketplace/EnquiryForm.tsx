import { useState } from 'react';
import { CheckCircle2, Info, LogIn, Send } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useNotifications } from '@/hooks/useNotifications';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { platformApi } from '@/services/platformApiService';
import type { ApiError } from '@/services/types';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { recordLocalInteraction } from '@/store/slices/marketplaceSlice';
import type { LocalMockInteraction } from '@/types/marketplace';

interface EnquiryFormProps {
  interactionType: LocalMockInteraction['type'];
  targetId?: string;
  targetName: string;
  sourceLabel?: string;
  defaultMessage?: string;
  submitLabel?: string;
  onSuccess?: () => void;
}

export function EnquiryForm({
  interactionType,
  targetId,
  targetName,
  sourceLabel,
  defaultMessage = '',
  submitLabel = 'Send Enquiry',
  onSuccess,
}: EnquiryFormProps) {
  const dispatch = useAppDispatch();
  const { notify } = useNotifications();
  const location = useLocation();
  const auth = useAppSelector((state) => state.auth);
  const loginReturnUrl = `${ROUTE_PATHS.AUTH.LOGIN}?redirect=${encodeURIComponent(location.pathname)}`;

  const [name, setName] = useState(auth.userName ?? '');
  const [email, setEmail] = useState(auth.email ?? '');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState(defaultMessage);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError('Please complete your name, email address, and message.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const numericId = targetId && /^\d+$/.test(targetId) ? Number(targetId) : null;
      if (numericId !== null) {
        await platformApi.marketplace.createEnquiry({
          listing: numericId,
          enquirer_name: name.trim(),
          enquirer_email: email.trim(),
          enquirer_phone: phone.trim(),
          message: message.trim(),
        });
      }
      dispatch(
        recordLocalInteraction({
          type: interactionType,
          targetId,
          targetName,
          sourceLabel,
          senderName: name.trim(),
          senderEmail: email.trim(),
          summary: message.trim(),
        })
      );
      setSubmitted(true);
      notify(
        'Enquiry Submitted',
        `Your enquiry for ${targetName} has been sent to the Keystone team.`,
        'success'
      );
      onSuccess?.();
    } catch (err) {
      setError((err as ApiError)?.message || 'Unable to submit enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-lg border border-[#BAE6FD] bg-info-soft/60 p-4 text-sm">
        <div className="flex items-start gap-2.5">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-info" />
          <div className="space-y-1.5">
            <p className="font-semibold text-foreground">Enquiry Submitted</p>
            <p className="text-xs text-muted-foreground">
              Your enquiry for <span className="font-medium text-foreground">{targetName}</span>
              {sourceLabel ? ` (${sourceLabel})` : ''} has been recorded and routed to our sales team.
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSubmitted(false);
                  setMessage(defaultMessage);
                }}
              >
                Send Another Enquiry
              </Button>
              {!auth.isAuthenticated && (
                <Button asChild size="sm">
                  <Link to={loginReturnUrl}>
                    <LogIn className="h-3.5 w-3.5" />
                    Sign In to Track Enquiry
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      {sourceLabel && (
        <div className="rounded-md border border-border bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
          Recipient: <span className="font-semibold text-foreground">{sourceLabel}</span>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-md bg-destructive-soft px-3 py-2 text-xs font-medium text-destructive">
          {error}
        </p>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`enq-name-${targetId ?? 'gen'}`}>Full Name *</Label>
        <Input
          id={`enq-name-${targetId ?? 'gen'}`}
          placeholder="Jordan Ellis"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`enq-email-${targetId ?? 'gen'}`}>Email *</Label>
          <Input
            id={`enq-email-${targetId ?? 'gen'}`}
            type="email"
            placeholder="jordan@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`enq-phone-${targetId ?? 'gen'}`}>Phone</Label>
          <Input
            id={`enq-phone-${targetId ?? 'gen'}`}
            type="tel"
            placeholder="+91 98765 43210"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`enq-msg-${targetId ?? 'gen'}`}>Message *</Label>
        <Textarea
          id={`enq-msg-${targetId ?? 'gen'}`}
          rows={3}
          placeholder="Share your questions, timeline, or financing details..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
        />
      </div>

      <div className="flex items-start gap-2 rounded-md bg-muted/60 p-2.5 text-[11px] text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
        <span>
          Enquiries are routed directly to the Keystone sales &amp; CRM team.
        </span>
      </div>

      <Button type="submit" className="w-full" disabled={submitting}>
        <Send className="h-4 w-4" />
        {submitting ? 'Sending...' : submitLabel}
      </Button>
    </form>
  );
}
