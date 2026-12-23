import { useState } from 'react';
import { CheckCircle2, Clock, Info, Mail, MapPin, Phone, Send } from 'lucide-react';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useNotifications } from '@/hooks/useNotifications';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { useAppDispatch } from '@/store/hooks';
import { recordLocalInteraction } from '@/store/slices/marketplaceSlice';

const ENQUIRY_CATEGORIES = [
  'General Property Enquiry',
  'Company Registration & Onboarding',
  'Independent Agent Verification',
  'Commercial & Land Advisory',
  'Technical or Platform Support',
];

export function ContactPage() {
  const dispatch = useAppDispatch();
  const { notify } = useNotifications();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState(ENQUIRY_CATEGORIES[0]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !message.trim()) {
      setError('Please enter your name, email address, and message.');
      return;
    }

    setError(null);
    dispatch(
      recordLocalInteraction({
        type: 'general_contact',
        targetName: category,
        sourceLabel: 'Keystone Contact Desk',
        senderName: fullName.trim(),
        senderEmail: email.trim(),
        summary: message.trim(),
      })
    );
    setSubmitted(true);
    notify(
      'Local Contact Preview Recorded',
      'Your enquiry has been recorded and routed to the Keystone support team.',
      'info'
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs
        items={[
          { label: 'Home', path: ROUTE_PATHS.HOME },
          { label: 'Contact Us' },
        ]}
      />

      <div>
        <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">Contact Us</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Reach our platform advisory team for marketplace assistance, brokerage partnerships, or
          general enquiries.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Contact Details */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardContent className="space-y-5 p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-foreground">Email</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    hello@keystone-estate.example
                  </p>
                  <p className="text-xs text-muted-foreground">
                    partnerships@keystone-estate.example
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Phone className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-foreground">Phone</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">+1 (800) 555-0199</p>
                  <p className="text-xs text-muted-foreground">Direct Desk: +1 (512) 555-0140</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-foreground">
                    Platform Headquarters
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    400 Congress Ave, Suite 1800, Austin, TX 78701
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-foreground">
                    Support Hours
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Monday – Friday, 8:30 AM – 6:30 PM CST
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Contact Form */}
        <div className="lg:col-span-7">
          <Card>
            <CardHeader>
              <CardTitle>Send a General Enquiry</CardTitle>
            </CardHeader>
            <CardContent>
              {submitted ? (
                <div className="rounded-xl border border-[#BAE6FD] bg-info-soft/60 p-6">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-info" />
                    <div className="space-y-2">
                      <h3 className="font-display text-base font-semibold text-foreground">
                        Local Contact Enquiry Captured (Demo Mode)
                      </h3>
                      <p className="text-sm text-muted-foreground">
                        Thank you, <span className="font-medium text-foreground">{fullName}</span>.
                        Your <span className="font-medium text-foreground">{category}</span> message
                        has been recorded and routed to our team for follow-up.
                        backend API call was executed.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSubmitted(false);
                          setFullName('');
                          setEmail('');
                          setPhone('');
                          setMessage('');
                        }}
                      >
                        Send Another Message
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {error && (
                    <p
                      role="alert"
                      className="rounded-md bg-destructive-soft px-3 py-2 text-xs font-medium text-destructive"
                    >
                      {error}
                    </p>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="contact-name">Full Name *</Label>
                      <Input
                        id="contact-name"
                        placeholder="Taylor Brooks"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="contact-email">Email Address *</Label>
                      <Input
                        id="contact-email"
                        type="email"
                        placeholder="taylor@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="contact-phone">Phone Number</Label>
                      <Input
                        id="contact-phone"
                        type="tel"
                        placeholder="+1 (555) 010-4400"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="contact-category">General Enquiry Category</Label>
                      <Select
                        id="contact-category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                      >
                        {ENQUIRY_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="contact-message">Message *</Label>
                    <Textarea
                      id="contact-message"
                      rows={4}
                      placeholder="Tell us how we can assist you..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      required
                    />
                  </div>

                  <div className="flex items-start gap-2 rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>
                      Phase 2 Frontend Demonstration: Contact submissions are handled locally and
                      will connect to the Django REST Framework backend in later phases.
                    </span>
                  </div>

                  <Button type="submit" size="lg">
                    <Send className="h-4 w-4" />
                    Submit Contact Enquiry
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
