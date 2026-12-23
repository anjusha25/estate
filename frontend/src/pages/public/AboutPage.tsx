import { Building2, CheckCircle2, Layers, ShieldCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { BUSINESS_DIVISIONS } from '@/constants/divisions';
import { ROUTE_PATHS } from '@/routes/routePaths';

export function AboutPage() {
  const objectives = [
    'Unify approved property listings from multiple registered real estate companies, authorized independent agents, and verified property owners.',
    'Preserve source ownership and strict separation between participating companies’ private operational records.',
    'Support residential, commercial, land, industrial, and agricultural real estate with domain-appropriate fields.',
    'Deliver an enterprise-grade operational foundation spanning 11 integrated business divisions and 6 user categories.',
  ];

  const capabilities = [
    {
      icon: Building2,
      title: 'Multi-Company Ecosystem',
      description:
        'Each registered real estate firm maintains its own public profile, branch directory, and active portfolio without cross-company record mixing.',
    },
    {
      icon: Users,
      title: 'Independent Agent Network',
      description:
        'Authorized brokers showcase verified credentials, service territories, and permitted company affiliations alongside their listings.',
    },
    {
      icon: ShieldCheck,
      title: 'Approval & Governance First',
      description:
        'Only reviewed and approved listings appear in public discovery; pending or rejected records remain excluded from marketplace search.',
    },
    {
      icon: Layers,
      title: '11-Division Architecture',
      description:
        'Designed to connect public discovery directly to CRM, transactions, rentals, construction, finance, marketing, and operations in upcoming phases.',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs
        items={[
          { label: 'Home', path: ROUTE_PATHS.HOME },
          { label: 'About Us' },
        ]}
      />

      {/* Introduction */}
      <section className="rounded-2xl border border-border bg-[#0C2136] p-8 text-white sm:p-12">
        <Badge variant="secondary" className="bg-[#B47B38]/25 text-[#F3D5A8]">
          About Keystone
        </Badge>
        <h1 className="mt-4 max-w-3xl font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          One Centralized Platform for Real Estate Discovery and Operations
        </h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-300">
          Keystone is a modern Real Estate Management Platform engineered to connect the public
          property marketplace with full-scale enterprise real estate administration across
          companies, employees, independent agents, property owners, and customers.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild variant="secondary">
            <Link to={ROUTE_PATHS.MARKETPLACE}>Explore Marketplace</Link>
          </Button>
          <Button asChild variant="outline" className="border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white">
            <Link to={ROUTE_PATHS.CONTACT}>Contact Our Team</Link>
          </Button>
        </div>
      </section>

      {/* Main Objectives */}
      <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <h2 className="font-display text-2xl font-bold text-foreground">Main Objectives</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Our platform bridges fragmented property discovery and internal real estate management
            while upholding transparency, data separation, and role-based governance.
          </p>
        </div>
        <div className="space-y-3 lg:col-span-7">
          {objectives.map((item) => (
            <div
              key={item}
              className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <p className="text-sm text-foreground">{item}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Platform Capabilities */}
      <section className="space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-foreground">Platform Capabilities</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Core capabilities powering the public marketplace and future operational modules.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map((cap) => {
            const Icon = cap.icon;
            return (
              <Card key={cap.title}>
                <CardContent className="p-5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-foreground">
                    {cap.title}
                  </h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{cap.description}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Services Overview across 11 Divisions */}
      <section className="space-y-5">
        <div>
          <h2 className="font-display text-2xl font-bold text-foreground">
            Services Overview Across 11 Business Divisions
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Keystone is architected to support the complete lifecycle of real estate operations.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BUSINESS_DIVISIONS.map((div) => (
            <div
              key={div.id}
              className="rounded-xl border border-border bg-surface p-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-secondary tabular-nums">
                  Division {String(div.order).padStart(2, '0')}
                </span>
              </div>
              <h3 className="mt-1 font-display text-sm font-semibold text-foreground">{div.name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{div.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
