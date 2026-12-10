import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, MessageSquare, Send } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DemoBanner } from '../../components/ui/DemoBanner';
import { FormField, SelectInput, TextArea, TextInput } from '../../components/ui/FormFields';

interface ContactErrors {
  name?: string;
  email?: string;
  topic?: string;
  message?: string;
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<ContactErrors>({});
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: ContactErrors = {};

    if (!name.trim()) nextErrors.name = 'Please enter your name.';
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!topic) nextErrors.topic = 'Please select an inquiry topic.';
    if (message.trim().length < 10) {
      nextErrors.message = 'Please enter a message of at least 10 characters.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitted(true);
    setName('');
    setEmail('');
    setTopic('');
    setMessage('');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mx-auto max-w-2xl text-center">
        <Badge variant="blue">Support &amp; Partnerships</Badge>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0B1437] sm:text-4xl">
          Contact Lost &amp; Found Detective
        </h1>
        <p className="mt-3 text-base text-slate-600">
          Questions about campus deployment, transit hub onboarding, or feedback on the
          Phase 1 interface? Send us a message below.
        </p>
      </div>

      <div className="mx-auto mt-10 grid max-w-5xl gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Demo Support Email
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  hello@lostfound-detective.demo
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <MapPin className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Pilot Focus Areas
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Universities, commuter transit stations, libraries, and community venues.
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Phase 1 Form Notice
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Client-side validation is active; live email delivery will connect once
                  backend services are added.
                </p>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card>
            <DemoBanner
              className="mb-5"
              title="Demo Contact Form"
              message="This form validates locally in Phase 1 and does not transmit data to an external server."
            />

            {submitted && (
              <div className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-semibold">Demo Message Validated</p>
                  <p className="mt-0.5 text-emerald-800">
                    Your inquiry passed validation in this Phase 1 preview. Live ticket
                    routing will be enabled in a future phase.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <FormField
                id="contact-name"
                label="Full Name"
                required
                error={errors.name}
              >
                <TextInput
                  id="contact-name"
                  placeholder="Alex Rivera"
                  value={name}
                  hasError={Boolean(errors.name)}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                />
              </FormField>

              <FormField
                id="contact-email"
                label="Email Address"
                required
                error={errors.email}
              >
                <TextInput
                  id="contact-email"
                  type="email"
                  placeholder="alex@example.com"
                  value={email}
                  hasError={Boolean(errors.email)}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                />
              </FormField>

              <FormField
                id="contact-topic"
                label="Topic"
                required
                error={errors.topic}
              >
                <SelectInput
                  id="contact-topic"
                  value={topic}
                  hasError={Boolean(errors.topic)}
                  onChange={(e) => {
                    setTopic(e.target.value);
                    if (errors.topic) setErrors((prev) => ({ ...prev, topic: undefined }));
                  }}
                >
                  <option value="">Select a topic...</option>
                  <option value="general">General Question</option>
                  <option value="campus">Campus / Venue Partnership</option>
                  <option value="feedback">UI / UX Feedback</option>
                </SelectInput>
              </FormField>

              <FormField
                id="contact-message"
                label="Message"
                required
                error={errors.message}
              >
                <TextArea
                  id="contact-message"
                  placeholder="Tell us how we can help..."
                  value={message}
                  hasError={Boolean(errors.message)}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (errors.message) {
                      setErrors((prev) => ({ ...prev, message: undefined }));
                    }
                  }}
                />
              </FormField>

              <Button
                type="submit"
                variant="primary"
                fullWidth
                leftIcon={<Send className="h-4 w-4" />}
              >
                Send Message (Demo)
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
