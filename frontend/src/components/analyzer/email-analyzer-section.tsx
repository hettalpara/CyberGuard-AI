"use client";

import React from "react";
import { Mail, Shield } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export function EmailAnalyzerSection() {
  return (
    <div className="flex justify-center py-4 sm:py-6">
      <Card className="w-full max-w-xl border border-[#E5E7EB] ring-0 bg-white bg-gradient-to-b from-[#F4F8FF] via-white to-white rounded-xl shadow-sm">
        <CardContent className="px-6 py-10 sm:px-10 sm:py-12 flex flex-col items-center text-center">
          {/* Minimal envelope with shield icon */}
          <div
            aria-hidden="true"
            className="relative mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-blue-100 bg-blue-50/80 text-blue-600"
          >
            <Mail className="h-7 w-7 stroke-[1.75]" />
            <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-blue-100 bg-white text-blue-600 shadow-xs">
              <Shield className="h-3.5 w-3.5 stroke-[2]" />
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A]">
            Email Threat Detection
          </h2>

          <span className="mt-3 inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            Coming Soon
          </span>

          <p className="mt-4 max-w-md text-sm leading-relaxed text-[#64748B]">
            Email threat detection is currently under development. Features such
            as phishing email detection, sender spoofing analysis, and
            email-header inspection will be introduced in a future update.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
