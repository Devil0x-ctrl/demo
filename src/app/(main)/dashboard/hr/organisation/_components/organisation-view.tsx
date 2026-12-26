"use client";

import { useState } from "react";

import {
  Building2,
  Check,
  ChevronRight,
  Factory,
  HardHat,
  HeartHandshake,
  Scale,
  School,
  Stethoscope,
  Store,
  Users,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useHr } from "../../_components/hr-provider";

const industries = [
  {
    value: "charity",
    label: "Charities",
    description: "Non-profits, trusts and community organisations",
    icon: HeartHandshake,
  },
  {
    value: "business_consulting",
    label: "Business Consultants",
    description: "Consultancies and professional business services",
    icon: Building2,
  },
  {
    value: "construction",
    label: "Construction",
    description: "Building, trades and construction teams",
    icon: HardHat,
  },
  { value: "education", label: "Education", description: "Schools, colleges and education providers", icon: School },
  {
    value: "healthcare",
    label: "Healthcare",
    description: "Clinics, care providers and healthcare teams",
    icon: Stethoscope,
  },
  { value: "legal_services", label: "Legal Services", description: "Law firms and legal practices", icon: Scale },
] as const;

const organisationSizes = [
  {
    value: "1-10",
    label: "Micros and Startups",
    range: "1–10 employees",
    description: "A small team getting started",
    icon: Store,
  },
  {
    value: "11-50",
    label: "Medium",
    range: "11–50 employees",
    description: "A growing team with shared HR processes",
    icon: Users,
  },
  {
    value: "51-250",
    label: "Large",
    range: "51–250 employees",
    description: "A larger workforce with more structured HR",
    icon: Factory,
  },
] as const;

export function OrganisationView() {
  const { workspace, can, updateOrganisation } = useHr();
  const { organisation } = workspace;
  const [profile, setProfile] = useState({
    name: organisation.name,
    industry: organisation.industry ?? "",
    size: organisation.employee_band ?? "",
  });
  const [saving, setSaving] = useState(false);
  const complete = Boolean(profile.name.trim() && profile.industry && profile.size);

  const save = async () => {
    setSaving(true);
    await updateOrganisation(
      { name: profile.name.trim(), industry: profile.industry, employee_band: profile.size },
      "Organisation profile saved",
    );
    setSaving(false);
  };

  const selectedIndustry = industries.find((item) => item.value === profile.industry);
  const selectedSize = organisationSizes.find((item) => item.value === profile.size);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Building2 className="size-4" /> Organisation settings <ChevronRight className="size-3" /> Profile
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Organisation profile</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Tell us about your organisation so the HR workspace can be tailored to your team.
            </p>
          </div>
          <Badge variant="outline">Setup · 2 sections</Badge>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Basic details</CardTitle>
          <CardDescription>Set the organisation name shown in your HR workspace.</CardDescription>
        </CardHeader>
        <CardContent className="max-w-xl flex flex-col gap-2">
          <Label htmlFor="organisation-name">Organisation name</Label>
          <Input
            id="organisation-name"
            value={profile.name}
            onChange={(event) => {
              setProfile({ ...profile, name: event.target.value });
            }}
            placeholder="Your organisation name"
          />
        </CardContent>
      </Card>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-xl font-semibold">Which industry are you in?</h2>
          <p className="text-sm text-muted-foreground">Choose the option that best describes your organisation.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {industries.map((industry) => {
            const Icon = industry.icon;
            const active = profile.industry === industry.value;
            return (
              <button
                key={industry.value}
                type="button"
                onClick={() => {
                  setProfile({ ...profile, industry: industry.value });
                }}
                aria-pressed={active}
                className={`group rounded-xl border p-4 text-left transition hover:border-primary/60 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "border-primary bg-primary/5 ring-1 ring-primary" : "bg-card"}`}
              >
                <div className="flex items-start justify-between">
                  <span className="rounded-lg bg-muted p-2.5">
                    <Icon className="size-5" />
                  </span>
                  {active && (
                    <span className="rounded-full bg-primary p-1 text-primary-foreground">
                      <Check className="size-3" />
                    </span>
                  )}
                </div>
                <div className="mt-4 font-semibold">{industry.label}</div>
                <p className="mt-1 text-sm text-muted-foreground">{industry.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div>
          <h2 className="text-xl font-semibold">How big is your organisation?</h2>
          <p className="text-sm text-muted-foreground">Choose your current number of employees.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {organisationSizes.map((size) => {
            const Icon = size.icon;
            const active = profile.size === size.value;
            return (
              <button
                key={size.value}
                type="button"
                onClick={() => {
                  setProfile({ ...profile, size: size.value });
                }}
                aria-pressed={active}
                className={`rounded-xl border p-4 text-left transition hover:border-primary/60 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? "border-primary bg-primary/5 ring-1 ring-primary" : "bg-card"}`}
              >
                <div className="flex items-center justify-between">
                  <Icon className="size-5 text-muted-foreground" />
                  {active && <Check className="size-4 text-primary" />}
                </div>
                <div className="mt-3 font-semibold">{size.label}</div>
                <div className="mt-1 text-sm font-medium">{size.range}</div>
                <p className="mt-1 text-xs text-muted-foreground">{size.description}</p>
              </button>
            );
          })}
        </div>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Profile summary</CardTitle>
          <CardDescription>Review your selections before saving.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2 text-sm">
          <Badge variant="secondary">{profile.name || "Organisation name not set"}</Badge>
          <Badge variant="outline">{selectedIndustry?.label ?? "Industry not selected"}</Badge>
          <Badge variant="outline">{selectedSize?.range ?? "Organisation size not selected"}</Badge>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {can.admin ? "Everyone in your company sees this name." : "Only an owner or administrator can change this."}
        </p>
        <Button onClick={() => void save()} disabled={!can.admin || !complete || saving}>
          Save organisation profile
        </Button>
      </div>
    </div>
  );
}
