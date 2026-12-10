import { ChevronDown, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  CATEGORY_SHOWCASE,
  FAQ_ITEMS,
  GOOGLE_STACK_FEATURES,
  ILLUSTRATIVE_STORIES,
} from '../../data/landingContent';
import { Badge } from '../ui/Badge';
import { buttonClassNames } from '../ui/Button';
import { Card } from '../ui/Card';

interface LandingLowerSectionsProps {
  t: (englishText: string) => string;
}

export function LandingLowerSections({ t }: LandingLowerSectionsProps) {
  return (
    <>
      {/* Browse by Category Showcase */}
      <section className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <Badge variant="blue">Quick Category Access</Badge>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437]">
                {t('Browse by Category')}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Jump straight into filtered community listings across all 8 canonical item categories.
              </p>
            </div>
            <Link
              to="/browse"
              className="text-sm font-semibold text-blue-700 hover:underline"
            >
              View All Categories →
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORY_SHOWCASE.map((cat) => {
              const Icon = cat.icon;
              return (
                <Link
                  key={cat.name}
                  to={`/browse?category=${encodeURIComponent(cat.name)}`}
                  className="group block rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
                >
                  <div
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${cat.tint}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3 text-base font-bold text-[#0B1437] group-hover:text-blue-700">
                    {cat.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">{cat.desc}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Powered by Google Services */}
      <section className="border-y border-slate-200/80 bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <Badge variant="violet">Google Ecosystem Architecture</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437]">
              {t('Powered by Google Services')}
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Practical, deeply integrated Google AI and productivity workflows available to every visitor.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {GOOGLE_STACK_FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <Link
                  key={feat.title}
                  to={feat.href}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 transition-all hover:border-violet-300 hover:shadow-md"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <Badge variant="navy">{feat.badge}</Badge>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-[#0B1437]">
                    {feat.title}
                  </h3>
                  <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-600">
                    {feat.description}
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Community Recovery Section */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Badge variant="blue">Community Recovery</Badge>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437]">
                Built for Campuses, Transit Hubs &amp; Local Neighborhoods
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                Good Samaritans need a fast, safe way to log found items without
                sharing personal contact details publicly. Lost &amp; Found Detective
                gives finders and owners one secure recovery workspace.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              <Card className="bg-slate-50/80">
                <Users className="h-6 w-6 text-blue-600" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  Community Sightings &amp; Map Discovery
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Browse clustered OpenStreetMap zones and submit secure sightings on
                  public listings.
                </p>
              </Card>
              <Card className="bg-slate-50/80">
                <ShieldCheck className="h-6 w-6 text-violet-600" aria-hidden="true" />
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  Hidden Identifier Protection
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Private distinguishing traits and secondary photographs stay
                  protected for owner verification.
                </p>
              </Card>
            </div>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {ILLUSTRATIVE_STORIES.map((story) => (
              <Card
                key={story.title}
                className="flex flex-col justify-between border-slate-200 bg-slate-50/70"
              >
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-blue-700 uppercase">
                    {story.tag}
                  </p>
                  <h3 className="mt-2 text-base font-bold text-[#0B1437]">
                    {story.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {story.summary}
                  </p>
                </div>
                <div className="mt-4 border-t border-slate-200 pt-3">
                  <Badge variant="emerald">{story.metric}</Badge>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Accessible FAQ Section */}
      <section className="border-t border-slate-200/80 bg-slate-50 py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <Badge variant="navy">Quick Answers</Badge>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#0B1437]">
              {t('Frequently Asked Questions')}
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {FAQ_ITEMS.map((faq) => (
              <details
                key={faq.q}
                className="group rounded-2xl border border-slate-200 bg-white px-5 py-4 open:border-blue-300 open:shadow-sm"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-[#0B1437] sm:text-base">
                  <span>{faq.q}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="mt-3 border-t border-slate-100 pt-3 text-sm leading-relaxed text-slate-600">
                  {faq.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <Card className="border-blue-200/80 bg-linear-to-r from-blue-50 via-white to-violet-50 p-8 text-center sm:p-12">
            <h2 className="text-2xl font-bold tracking-tight text-[#0B1437] sm:text-3xl">
              {t('Start Recovering Lost Belongings Today')}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              File a lost or found report in seconds without logging in, run live
              Google Gemini AI matching, or explore community zones.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/report-lost"
                className={buttonClassNames({ variant: 'primary', size: 'lg' })}
              >
                {t('Report Lost Item')}
              </Link>
              <Link
                to="/ai-detective"
                className={buttonClassNames({ variant: 'secondary', size: 'lg' })}
              >
                {t('Try AI Detective')}
              </Link>
              <Link
                to="/browse"
                className={buttonClassNames({ variant: 'outline', size: 'lg' })}
              >
                Browse Public Items
              </Link>
            </div>
          </Card>
        </div>
      </section>
    </>
  );
}
