"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import SpecIcon from "@/components/ui/SpecIcon";
import Reveal from "@/components/ui/Reveal";
import { useApp } from "@/hooks/useApp";

export default function Specializations() {
  const { data } = useApp();
  return (
    <section id="specializations" className="container-x scroll-mt-28 py-10">
      <div className="mb-8 text-center">
        <p className="eyebrow">Departments &amp; Specializations</p>
        <h2 className="section-title mt-2">Care for every need</h2>
        <p className="mt-1 text-sm text-muted">Explore all {data.specializations.length} medical departments and {data.doctors.length} specialists in one place.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.specializations.map((s, i) => {
          const n = data.doctors.filter((d) => d.specialization === s.name).length;
          return (
            <Reveal key={s.id} delay={(i % 4) * 50}>
              <Link href={`/doctors?spec=${encodeURIComponent(s.name)}`} className="card card-hover group block h-full p-5">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/15 text-primary transition group-hover:bg-primary group-hover:text-primary-fg"><SpecIcon name={s.icon} className="h-6 w-6" /></span>
                <h3 className="mt-4 font-display text-lg font-bold">{s.name}</h3>
                <p className="mt-1 text-sm text-muted">{s.description}</p>
                <p className="mt-3 flex items-center justify-between text-sm font-semibold text-primary">{n} doctor{n === 1 ? "" : "s"} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></p>
              </Link>
            </Reveal>
          );
        })}
        <Reveal delay={150}>
          <Link href="/inside" aria-label="Explore MEDIVANCE Hospital" className="card card-hover group relative block h-full min-h-[180px] overflow-hidden !rounded-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/promo-care.jpg" alt="Advanced Medical Care with a Human Touch" className="h-full w-full object-cover object-center transition duration-500 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent p-5 flex flex-col justify-end text-white">
              <p className="font-display text-lg font-bold leading-snug">Explore Our Hospital</p>
              <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-sky-300">Tour all 18 spaces <ArrowRight className="h-3.5 w-3.5" /></span>
            </div>
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
