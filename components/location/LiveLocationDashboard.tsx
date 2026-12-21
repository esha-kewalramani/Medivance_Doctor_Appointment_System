"use client";
import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  MapPin,
  Navigation,
  Search,
  RotateCw,
  Building2,
  Stethoscope,
  Pill,
  Activity,
  Layers,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Compass,
  ArrowRight,
  ChevronRight,
  Star,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  X,
  ExternalLink,
  Car,
  Footprints,
  Crosshair,
} from "lucide-react";
import { DEFAULT_CENTER, EMERGENCY_HOSPITALS, directionsHref, distanceKm } from "@/lib/emergency";

export type FacilityCategory = "hospitals" | "doctors" | "pharmacies" | "clinics";

export interface HealthcareFacility {
  id: string;
  name: string;
  category: FacilityCategory;
  speciality?: string;
  rating: number;
  reviewsCount?: string;
  distanceKm: number;
  lat: number;
  lng: number;
  address: string;
  status: string;
  image: string;
  phone?: string;
  doctorId?: string;
  mapPos: { left: number; top: number };
}

const HOSPITAL_META: Record<string, { rating: number; reviewsCount: string; distanceKm: number; image: string; mapPos: { left: number; top: number } }> = {
  "hosp-1": { rating: 4.8, reviewsCount: "2.5k reviews", distanceKm: 1.2, image: "/images/nearby/hosp-citycare.jpg", mapPos: { left: 34, top: 38 } },
  "hosp-2": { rating: 4.9, reviewsCount: "3.1k reviews", distanceKm: 2.1, image: "/images/nearby/hosp-medivance.jpg", mapPos: { left: 58, top: 35 } },
  "hosp-3": { rating: 4.7, reviewsCount: "1.8k reviews", distanceKm: 3.4, image: "/images/nearby/hosp-elite.jpg", mapPos: { left: 74, top: 48 } },
};

const DEFAULT_FACILITIES: HealthcareFacility[] = [
  ...EMERGENCY_HOSPITALS.map((h) => ({
    id: h.id,
    name: h.name,
    category: "hospitals" as const,
    ...HOSPITAL_META[h.id],
    lat: h.lat,
    lng: h.lng,
    address: h.address,
    status: h.note.replace(" - ", " • "),
    phone: h.phone,
  })),
  {
    id: "doc-1",
    name: "Dr. Ayesha Khan",
    category: "doctors",
    speciality: "Cardiologist",
    rating: 4.9,
    distanceKm: 1.5,
    lat: 24.872,
    lng: 67.021,
    address: "Cardiology Wing, Medivance Hospital",
    status: "Available Today • 10:00 AM - 1:00 PM",
    image: "/images/nearby/doc-ayesha.jpg",
    doctorId: "d1",
    mapPos: { left: 41, top: 69 },
  },
  {
    id: "doc-2",
    name: "Dr. Hassan Raza",
    category: "doctors",
    speciality: "General Physician",
    rating: 4.8,
    distanceKm: 2.3,
    lat: 24.864,
    lng: 67.031,
    address: "City Care Outpatient Clinic",
    status: "Available Today • 2:00 PM - 6:00 PM",
    image: "/images/nearby/doc-hassan.jpg",
    doctorId: "d2",
    mapPos: { left: 26, top: 61 },
  },
  {
    id: "doc-3",
    name: "Dr. Sara Ahmed",
    category: "doctors",
    speciality: "Dermatologist",
    rating: 4.7,
    distanceKm: 2.8,
    lat: 24.856,
    lng: 67.037,
    address: "Skin & Laser Center, Elite Medical",
    status: "Available Tomorrow • 11:00 AM - 3:00 PM",
    image: "/images/nearby/doc-sara.jpg",
    doctorId: "d3",
    mapPos: { left: 72, top: 64 },
  },
  {
    id: "pharm-1",
    name: "HealthPlus Pharmacy",
    category: "pharmacies",
    rating: 4.8,
    reviewsCount: "940 reviews",
    distanceKm: 1.1,
    lat: 24.867,
    lng: 67.018,
    address: "Main Commercial Area, Block 2, Karachi",
    status: "Open 24 Hours • Free Home Delivery",
    image: "/images/nearby/pharm-healthplus.jpg",
    phone: "+92 21 3537 9900",
    mapPos: { left: 64, top: 74 },
  },
  {
    id: "pharm-2",
    name: "CarePlus Chemist",
    category: "pharmacies",
    rating: 4.7,
    reviewsCount: "620 reviews",
    distanceKm: 2.2,
    lat: 24.874,
    lng: 67.033,
    address: "Shop 4, Hospital Road, Karachi",
    status: "Open Now • Closes 12:00 AM",
    image: "/facilities/11.jpg",
    phone: "+92 21 3452 7711",
    mapPos: { left: 53, top: 78 },
  },
  {
    id: "clinic-1",
    name: "Al-Shifa Family Clinic",
    category: "clinics",
    rating: 4.8,
    reviewsCount: "430 reviews",
    distanceKm: 1.4,
    lat: 24.862,
    lng: 67.024,
    address: "Plot 12-C, Medical Lane, Karachi",
    status: "Open Now • General & Pediatric OPD",
    image: "/facilities/04.jpg",
    phone: "+92 21 3521 8899",
    mapPos: { left: 29, top: 47 },
  },
  {
    id: "clinic-2",
    name: "Apex Diagnostic Clinic",
    category: "clinics",
    rating: 4.9,
    reviewsCount: "810 reviews",
    distanceKm: 2.9,
    lat: 24.882,
    lng: 67.039,
    address: "Apex Tower, Ground Floor, Karachi",
    status: "Open Now • Ultrasound & Lab Services",
    image: "/facilities/09.jpg",
    phone: "+92 21 3499 6600",
    mapPos: { left: 66, top: 27 },
  },
];

const CATEGORIES = [
  { id: "all", label: "All", icon: Layers },
  { id: "hospitals", label: "Hospitals", icon: Building2 },
  { id: "doctors", label: "Doctors", icon: Stethoscope },
  { id: "pharmacies", label: "Pharmacies", icon: Pill },
  { id: "clinics", label: "Clinics", icon: Activity },
] as const;

const PIN_STYLE: Record<FacilityCategory, { bg: string; icon: typeof Building2 }> = {
  hospitals: { bg: "bg-blue-600", icon: Building2 },
  doctors: { bg: "bg-rose-500", icon: Stethoscope },
  pharmacies: { bg: "bg-emerald-500", icon: Pill },
  clinics: { bg: "bg-amber-500", icon: Activity },
};

const FEATURES = [
  { icon: MapPin, title: "Real-Time", sub: "Location Tracking" },
  { icon: Building2, title: "Find Nearest", sub: "Hospitals & Doctors" },
  { icon: Navigation, title: "Get Directions", sub: "Instantly" },
  { icon: ShieldCheck, title: "Safe & Secure", sub: "Navigation" },
];

const YOU_POS = { left: 46, top: 54 };

export default function LiveLocationDashboard() {
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [cityName, setCityName] = useState("Karachi, Pakistan");
  const [permissionStatus, setPermissionStatus] = useState<"idle" | "requesting" | "granted" | "denied">("idle");
  const [locationError, setLocationError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<"all" | FacilityCategory>("all");

  const [mapType, setMapType] = useState<"map" | "satellite" | "live">("map");
  const [zoomLevel, setZoomLevel] = useState(14);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [selectedFacility, setSelectedFacility] = useState<HealthcareFacility | null>(DEFAULT_FACILITIES[1]);
  const [directionsFacility, setDirectionsFacility] = useState<HealthcareFacility | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (directionsFacility) setDirectionsFacility(null);
      else if (isFullscreen) setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [directionsFacility, isFullscreen]);

  const handleEnableLocation = () => {
    if (!navigator.geolocation) {
      setPermissionStatus("denied");
      setLocationError("Geolocation is not supported by your browser. Using default Karachi center.");
      return;
    }

    setPermissionStatus("requesting");
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setPermissionStatus("granted");
        setCityName(`${pos.coords.latitude.toFixed(3)}, ${pos.coords.longitude.toFixed(3)} (GPS)`);
      },
      (err) => {
        setPermissionStatus("denied");
        let msg = "Location permission was denied. Showing default location.";
        if (err.code === err.POSITION_UNAVAILABLE) msg = "Location information is unavailable.";
        else if (err.code === err.TIMEOUT) msg = "The request to get user location timed out.";
        setLocationError(msg);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  };

  const facilities = useMemo(() => {
    if (!userLocation) return DEFAULT_FACILITIES;
    return DEFAULT_FACILITIES.map((fac) => {
      const dist = distanceKm(userLocation.lat, userLocation.lng, fac.lat, fac.lng);
      return { ...fac, distanceKm: dist > 0.1 ? dist : fac.distanceKm };
    });
  }, [userLocation]);

  const filteredFacilities = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return facilities.filter((fac) => {
      const matchesCat = activeCategory === "all" || fac.category === activeCategory;
      const matchesSearch =
        !q ||
        fac.name.toLowerCase().includes(q) ||
        (fac.speciality && fac.speciality.toLowerCase().includes(q)) ||
        fac.address.toLowerCase().includes(q) ||
        fac.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [facilities, activeCategory, searchQuery]);

  // Keep selected facility valid and aligned with updated distances
  const activeSelected = useMemo(() => {
    if (!selectedFacility) return null;
    return filteredFacilities.find((f) => f.id === selectedFacility.id) ?? null;
  }, [filteredFacilities, selectedFacility]);

  const isFiltered = activeCategory !== "all" || searchQuery.trim().length > 0;
  const nearbyHospitals = useMemo(
    () => (isFiltered ? filteredFacilities.filter((f) => f.category === "hospitals" || f.category === "clinics") : facilities.filter((f) => f.category === "hospitals")).slice(0, 4),
    [filteredFacilities, facilities, isFiltered]
  );
  const nearbyDoctors = useMemo(() => filteredFacilities.filter((f) => f.category === "doctors").slice(0, 3), [filteredFacilities]);
  const nearbyPharmacies = useMemo(
    () => filteredFacilities.filter((f) => f.category === "pharmacies" || (isFiltered && f.category === "clinics")).slice(0, 3),
    [filteredFacilities, isFiltered]
  );

  const handleRefresh = () => {
    if (userLocation) {
      handleEnableLocation();
    } else {
      setUserLocation(null);
      setCityName("Karachi, Pakistan");
      setPermissionStatus("idle");
      setLocationError(null);
      setSearchQuery("");
      setActiveCategory("all");
      setSelectedFacility(DEFAULT_FACILITIES[1]);
      setZoomLevel(14);
    }
  };

  const mapScale = 1 + (zoomLevel - 14) * 0.12;
  const routeFrom = `${YOU_POS.left}%`;
  const routeFromY = `${YOU_POS.top}%`;

  return (
    <div className="container-x space-y-6 pt-3 pb-16">
      {/* SECTION A: MAIN BANNER */}
      <section className="card relative isolate overflow-hidden !rounded-3xl border border-line/40 bg-surface/40 shadow-lg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/live-location-hero.jpg" alt="Healthcare Closer to You - Live Medical Location Tracking" className="loc-hero-img absolute inset-0 -z-20 h-full w-full object-cover object-right" />
        <div className="loc-hero-fade absolute inset-0 -z-10" />
        <div className="grid min-h-[300px] items-center gap-6 p-6 sm:p-8 lg:min-h-[340px] lg:grid-cols-12 lg:p-10">
          <div className="z-10 flex flex-col justify-center space-y-4 lg:col-span-6">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary backdrop-blur-md">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
              </span>
              <span>Real-Time Medical GPS Navigation</span>
            </div>

            <h1 className="font-display text-4xl font-extrabold tracking-tight text-fg sm:text-5xl lg:text-6xl">
              <span className="inline-flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/20 text-primary">
                  <MapPin className="h-7 w-7" />
                </span>
                Live Location
              </span>
            </h1>

            <p className="max-w-xl text-base text-fg/80 sm:text-lg">
              Find nearby hospitals, doctors and healthcare facilities with real-time location services.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={handleEnableLocation}
                disabled={permissionStatus === "requesting"}
                className="btn-primary inline-flex items-center gap-2 !rounded-full !px-6 !py-3 shadow-md"
              >
                <Compass className={`h-4 w-4 ${permissionStatus === "requesting" ? "animate-spin" : ""}`} />
                <span>
                  {permissionStatus === "requesting"
                    ? "Locating You..."
                    : permissionStatus === "granted"
                    ? "Update Location"
                    : "Enable Location"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>

              {permissionStatus === "granted" && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-ok/30 bg-ok/10 px-3 py-1.5 text-xs font-semibold text-ok">
                  <CheckCircle2 className="h-3.5 w-3.5" /> GPS Active
                </span>
              )}
            </div>

            {locationError && (
              <div className="mt-2 flex items-center gap-2 rounded-xl border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn" role="status">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{locationError}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* CONTROL & FILTER BAR */}
      <section className="card !rounded-2xl p-3 shadow-sm sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2.5 rounded-xl border border-line/50 bg-surface/60 px-3.5 py-2.5 sm:min-w-[240px]">
            <span className="relative flex h-3 w-3 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-ok" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted">Your Location</span>
              <p className="truncate text-xs font-bold text-fg sm:text-sm">{cityName}</p>
            </div>
            <button
              onClick={handleEnableLocation}
              title="Detect my current location"
              aria-label="Detect my current location"
              className="grid h-7 w-7 place-items-center rounded-lg bg-primary/15 text-primary transition hover:bg-primary/25"
            >
              <Navigation className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search hospitals, doctors or specialities..."
              aria-label="Search nearby facilities"
              className="input !py-2 pl-10 pr-8 text-xs sm:text-sm"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-fg"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {CATEGORIES.map(({ id, label, icon: Icon }) => {
              const active = activeCategory === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveCategory(id)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-primary text-primary-fg shadow-sm"
                      : "border border-line/50 bg-surface/50 text-muted hover:bg-primary/10 hover:text-fg"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}

            <button
              onClick={handleRefresh}
              title="Reset view and reload distances"
              className="ml-auto inline-flex items-center gap-1 rounded-xl border border-line/50 bg-surface/50 px-3 py-2 text-xs font-semibold text-muted transition hover:bg-primary/10 hover:text-fg sm:ml-0"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>
      </section>

      {/* MAIN 3-COLUMN DASHBOARD GRID */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Nearby Hospitals & Clinics */}
        <aside className="space-y-4 lg:col-span-3">
          <div className="flex items-center justify-between pb-1">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <Building2 className="h-4 w-4 text-primary" />
              {activeCategory === "clinics" ? "Nearby Clinics" : "Nearby Hospitals"}
            </h2>
            <span className="text-xs text-muted">{nearbyHospitals.length} Found</span>
          </div>

          <div className="space-y-3">
            {nearbyHospitals.length === 0 ? (
              <div className="card !rounded-2xl border border-line/40 p-4 text-center text-xs text-muted">
                No matching hospitals or clinics in this filter.
              </div>
            ) : (
              nearbyHospitals.map((hosp) => {
                const isSelected = activeSelected?.id === hosp.id;
                return (
                  <article
                    key={hosp.id}
                    onClick={() => setSelectedFacility(hosp)}
                    className={`card card-hover cursor-pointer overflow-hidden !rounded-2xl border p-3 transition-all ${
                      isSelected ? "border-primary bg-primary/10 shadow-md ring-1 ring-primary/40" : "border-line/40 hover:border-line"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-line/50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={hosp.image} alt={hosp.name} className="h-full w-full object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-semibold text-fg">{hosp.name}</h3>
                        <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                          <span className="flex items-center gap-1 font-medium text-amber-500">
                            <Star className="h-3 w-3 fill-amber-500" />
                            {hosp.rating}
                          </span>
                          {hosp.reviewsCount && <span className="truncate">({hosp.reviewsCount})</span>}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold text-primary">
                          <MapPin className="h-3 w-3" />
                          <span>{hosp.distanceKm} km</span>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedFacility(hosp);
                          setDirectionsFacility(hosp);
                        }}
                        title="View on map and get directions"
                        aria-label={`Get directions to ${hosp.name}`}
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/15 text-primary transition hover:bg-primary hover:text-primary-fg"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          <div className="pt-1">
            <button
              onClick={() => setActiveCategory(activeCategory === "hospitals" ? "all" : "hospitals")}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-line/50 bg-surface/40 py-2.5 text-xs font-semibold text-muted transition hover:bg-primary/10 hover:text-primary"
            >
              <span>{activeCategory === "hospitals" ? "Show All Categories" : "View All Nearby Hospitals"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </aside>

        {/* CENTER COLUMN: Interactive Map */}
        <main className={`relative ${isFullscreen ? "fixed inset-0 z-50 bg-bg p-4" : "lg:col-span-6"}`}>
          <div className={`card relative w-full overflow-hidden !rounded-3xl border border-line/50 shadow-md ${isFullscreen ? "h-full" : "h-[480px] sm:h-[540px]"}`}>
            {mapType === "live" ? (
              <iframe
                title="Live OpenStreetMap Healthcare View"
                className="h-full w-full border-0"
                loading="lazy"
                src={(() => {
                  const lat = activeSelected?.lat ?? userLocation?.lat ?? DEFAULT_CENTER.lat;
                  const lng = activeSelected?.lng ?? userLocation?.lng ?? DEFAULT_CENTER.lng;
                  const delta = Math.max(0.008, 0.045 - (zoomLevel - 11) * 0.005);
                  const bbox = `${(lng - delta).toFixed(4)},${(lat - delta).toFixed(4)},${(lng + delta).toFixed(4)},${(lat + delta).toFixed(4)}`;
                  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(4)},${lng.toFixed(4)}`;
                })()}
              />
            ) : (
            <div
              className="relative h-full w-full origin-center transition-transform duration-300 ease-out"
              style={{ transform: `scale(${mapScale})` }}
            >
              {/* Map Canvas Background */}
              <div
                className={`absolute inset-0 transition-all duration-500 ${
                  mapType === "satellite"
                    ? "bg-[#112233]"
                    : "bg-gradient-to-br from-[#e8f1f5] via-[#dce8ee] to-[#d0dfe8] dark:from-[#0a1832] dark:via-[#0c1f40] dark:to-[#08152c]"
                }`}
              >
                <svg className="h-full w-full opacity-60" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <pattern id="roadPattern" width="120" height="120" patternUnits="userSpaceOnUse">
                      <path
                        d="M 0 60 L 120 60 M 60 0 L 60 120 M 0 0 L 120 120 M 0 120 L 120 0"
                        stroke={mapType === "satellite" ? "#1e3a5f" : "#a8c0d2"}
                        strokeWidth="1.5"
                        strokeDasharray="6 4"
                        className="dark:stroke-[#1b3460]"
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r="25"
                        fill="none"
                        stroke={mapType === "satellite" ? "#224269" : "#bcd2e0"}
                        strokeWidth="1"
                        className="dark:stroke-[#1c3969]"
                      />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#roadPattern)" />
                </svg>

                <div
                  className="pointer-events-none absolute inset-y-0 left-0 w-2/5 opacity-40"
                  style={{
                    background:
                      mapType === "satellite"
                        ? "radial-gradient(ellipse at 0% 50%, #0d274c 0%, transparent 80%)"
                        : "radial-gradient(ellipse at 0% 50%, #89c0e2 0%, transparent 80%)",
                  }}
                />
              </div>

              {/* User Current Location Pin */}
              <div
                className="absolute z-20 -translate-x-1/2 -translate-y-1/2 transform cursor-pointer"
                style={{ left: routeFrom, top: routeFromY }}
                onClick={handleEnableLocation}
                title={`Center: ${userLocation ? `${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}` : `${DEFAULT_CENTER.lat}, ${DEFAULT_CENTER.lng}`}`}
              >
                <div className="relative flex items-center justify-center">
                  <span className="absolute h-14 w-14 animate-ping rounded-full bg-sky-400/30" />
                  <span className="absolute h-9 w-9 rounded-full bg-primary/20 ring-2 ring-primary/40" />
                  <span className="relative grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-fg shadow-lg">
                    <Crosshair className="h-4 w-4" />
                  </span>
                </div>
                <span className="mt-1 block rounded-md bg-black/75 px-1.5 py-0.5 text-center text-[9px] font-bold text-white shadow">
                  You
                </span>
              </div>

              {/* Route connecting user to selected facility */}
              {activeSelected && (
                <svg className="pointer-events-none absolute inset-0 z-10 h-full w-full" fill="none">
                  <line
                    x1={routeFrom}
                    y1={routeFromY}
                    x2={`${activeSelected.mapPos.left}%`}
                    y2={`${activeSelected.mapPos.top}%`}
                    stroke="#0284c7"
                    strokeWidth="3.5"
                    strokeDasharray="6 4"
                    className="animate-pulse"
                  />
                </svg>
              )}

              {/* Dynamic Filtered Facility Pins */}
              {filteredFacilities.map((fac) => {
                const { bg, icon: PinIcon } = PIN_STYLE[fac.category];
                const isActive = activeSelected?.id === fac.id;
                return (
                  <button
                    key={fac.id}
                    type="button"
                    onClick={() => setSelectedFacility(fac)}
                    style={{ left: `${fac.mapPos.left}%`, top: `${fac.mapPos.top}%` }}
                    className={`group absolute -translate-x-1/2 -translate-y-1/2 transform cursor-pointer text-center transition ${isActive ? "z-25 scale-110" : "z-20"}`}
                    aria-label={`Select ${fac.name}`}
                  >
                    <span className="relative flex flex-col items-center">
                      <span
                        className={`grid h-7 w-7 place-items-center rounded-full text-white shadow-md ring-2 transition group-hover:scale-110 ${bg} ${
                          isActive ? "h-8 w-8 ring-primary shadow-xl" : "ring-white/60"
                        }`}
                      >
                        <PinIcon className="h-3.5 w-3.5" />
                      </span>
                      <span className="mt-1 max-w-[110px] truncate rounded-md border border-line/40 bg-surface/90 px-1.5 py-0.5 text-[9px] font-bold shadow">
                        {fac.name}
                      </span>
                    </span>
                  </button>
                );
              })}

              {/* Active Marker Tooltip / Card */}
              {activeSelected && (
                <div
                  className="animate-fadeUp absolute z-30 -translate-x-1/2 -translate-y-full transform pb-4"
                  style={{
                    left: `${Math.min(78, Math.max(22, activeSelected.mapPos.left))}%`,
                    top: `${Math.max(24, activeSelected.mapPos.top - 2)}%`,
                  }}
                >
                  <div className="card w-60 !rounded-xl border border-primary/40 bg-surface/95 p-3 shadow-2xl backdrop-blur-md">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-fg">{activeSelected.name}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                          <span className="font-semibold text-primary">{activeSelected.distanceKm} km</span>
                          <span>•</span>
                          <span className="truncate font-medium text-ok">{activeSelected.status.split("•")[0].trim()}</span>
                        </p>
                      </div>
                      <button
                        onClick={() => setSelectedFacility(null)}
                        aria-label="Close facility card"
                        className="text-xs text-muted hover:text-fg"
                      >
                        ✕
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        onClick={() => setDirectionsFacility(activeSelected)}
                        className="btn-primary inline-flex flex-1 items-center justify-center gap-1 !px-2.5 !py-1 !text-[11px]"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>Directions</span>
                      </button>
                      {activeSelected.doctorId && (
                        <Link
                          href={`/patient/book?doctor=${activeSelected.doctorId}`}
                          className="btn-ghost !px-2.5 !py-1 !text-[11px] text-primary"
                        >
                          Book
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
            )}

            {/* Top Left: Map / Satellite / Live Street Controls */}
            <div className="absolute left-4 top-4 z-20 flex items-center rounded-xl border border-line/60 bg-surface/85 p-1 shadow-md backdrop-blur-md">
              {(["map", "satellite", "live"] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setMapType(t)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    mapType === t ? "bg-primary text-primary-fg shadow-sm" : "text-muted hover:text-fg"
                  }`}
                >
                  {t === "map" ? "Map" : t === "satellite" ? "Satellite" : "Street Map"}
                </button>
              ))}
            </div>

            {/* Top Right: Fullscreen Toggle */}
            <div className="absolute right-4 top-4 z-20 flex items-center gap-2">
              <span className="rounded-lg border border-line/60 bg-surface/85 px-2.5 py-1.5 text-[11px] font-semibold text-muted shadow-md backdrop-blur-md">
                {zoomLevel}x
              </span>
              <button
                onClick={() => setIsFullscreen(!isFullscreen)}
                title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Map"}
                aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen Map"}
                className="grid h-9 w-9 place-items-center rounded-xl border border-line/60 bg-surface/85 text-muted shadow-md backdrop-blur-md transition hover:text-fg"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>

            {/* Bottom Right: Zoom & Center GPS Controls */}
            <div className="absolute bottom-4 right-4 z-20 flex flex-col gap-1.5 rounded-xl border border-line/60 bg-surface/85 p-1 shadow-md backdrop-blur-md">
              <button
                onClick={() => setZoomLevel((z) => Math.min(18, z + 1))}
                disabled={zoomLevel >= 18}
                title="Zoom In"
                aria-label="Zoom In"
                className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-primary/15 hover:text-fg disabled:opacity-40"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                onClick={() => setZoomLevel((z) => Math.max(11, z - 1))}
                disabled={zoomLevel <= 11}
                title="Zoom Out"
                aria-label="Zoom Out"
                className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-primary/15 hover:text-fg disabled:opacity-40"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <div className="my-0.5 h-[1px] bg-line/40" />
              <button
                onClick={handleEnableLocation}
                title="Center on My Location"
                aria-label="Center on My Location"
                className="grid h-8 w-8 place-items-center rounded-lg text-primary transition hover:bg-primary/20"
              >
                <Crosshair className="h-4 w-4" />
              </button>
            </div>
          </div>
        </main>

        {/* RIGHT COLUMN: Nearby Doctors & Nearby Pharmacies */}
        <aside className="space-y-5 lg:col-span-3">
          <div className="card space-y-3 !rounded-2xl border border-line/40 p-4 shadow-sm">
            <div className="flex items-center justify-between pb-1">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                <Stethoscope className="h-4 w-4 text-primary" />
                Nearby Doctors
              </h2>
              <Link href="/doctors" className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline">
                View All <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            <div className="space-y-3">
              {nearbyDoctors.length === 0 ? (
                <p className="py-2 text-xs text-muted">No matching doctors in this filter.</p>
              ) : (
                nearbyDoctors.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between gap-3 border-b border-line/30 pb-2.5 last:border-b-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => setSelectedFacility(doc)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border border-primary/30 ring-1 ring-primary/20">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={doc.image} alt={doc.name} className="h-full w-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-fg">{doc.name}</p>
                        <p className="truncate text-[11px] text-muted">{doc.speciality}</p>
                        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted">
                          <span className="flex items-center gap-0.5 font-semibold text-amber-500">
                            <Star className="h-2.5 w-2.5 fill-amber-500" />
                            {doc.rating}
                          </span>
                          <span>•</span>
                          <span className="font-medium text-primary">{doc.distanceKm} km</span>
                        </div>
                      </div>
                    </button>
                    <Link href={`/patient/book?doctor=${doc.doctorId || "d1"}`} className="btn-primary shrink-0 !rounded-lg !px-3 !py-1.5 !text-xs">
                      Book
                    </Link>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="card space-y-3 !rounded-2xl border border-line/40 p-4 shadow-sm">
            <div className="flex items-center justify-between pb-1">
              <h2 className="flex items-center gap-2 font-display text-sm font-bold">
                <Pill className="h-4 w-4 text-emerald-500" />
                Nearby Pharmacies
              </h2>
              <button
                onClick={() => setActiveCategory(activeCategory === "pharmacies" ? "all" : "pharmacies")}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline"
              >
                {activeCategory === "pharmacies" ? "Show All" : "View All"} <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            <div className="space-y-3">
              {nearbyPharmacies.length === 0 ? (
                <p className="py-2 text-xs text-muted">No matching pharmacies in this filter.</p>
              ) : (
                nearbyPharmacies.map((pharm) => (
                  <div key={pharm.id} className="flex items-center justify-between gap-3 border-b border-line/30 pb-2.5 last:border-b-0 last:pb-0">
                    <button
                      type="button"
                      onClick={() => setSelectedFacility(pharm)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-line/50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={pharm.image} alt={pharm.name} className="h-full w-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-fg">{pharm.name}</p>
                        <div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted">
                          <span className="flex items-center gap-0.5 font-semibold text-amber-500">
                            <Star className="h-2.5 w-2.5 fill-amber-500" />
                            {pharm.rating}
                          </span>
                          <span>•</span>
                          <span className="font-medium text-primary">{pharm.distanceKm} km</span>
                        </div>
                      </div>
                    </button>
                    <button
                      onClick={() => {
                        setSelectedFacility(pharm);
                        setDirectionsFacility(pharm);
                      }}
                      className="btn-ghost shrink-0 !rounded-lg !px-3 !py-1.5 !text-xs text-emerald-500 hover:bg-emerald-500/10"
                    >
                      Visit
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </section>

      {/* BOTTOM FEATURE STRIP */}
      <section className="grid items-stretch gap-4 md:grid-cols-12">
        <div className="card grid grid-cols-2 items-center gap-4 !rounded-2xl p-4 sm:grid-cols-4 md:col-span-8">
          {FEATURES.map(({ icon: Icon, title, sub }) => (
            <div key={title} className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-bold text-fg">{title}</p>
                <p className="text-[11px] text-muted">{sub}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="card flex items-center justify-between !rounded-2xl border border-sky-400/40 bg-gradient-to-r from-[#031533] via-[#062452] to-[#041a3d] p-4 text-white shadow-lg md:col-span-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-sky-500/20 text-sky-400 ring-2 ring-sky-400/30">
              <Activity className="h-5 w-5 animate-pulse" />
            </span>
            <div>
              <p className="text-xs font-extrabold tracking-wide text-sky-200">Your Health, Our Priority</p>
              <p className="text-[11px] text-sky-300/80">Find care. Get there. Feel better.</p>
            </div>
          </div>
          <svg viewBox="0 0 60 20" className="h-6 w-14 text-sky-400 opacity-80" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M0 10h18l3-6 4 12 4-9 3 3h28" />
          </svg>
        </div>
      </section>

      {/* Safety Notice */}
      <div className="rounded-xl border border-line/30 bg-surface/30 px-4 py-3 text-center text-xs text-muted">
        <p>
          <span className="font-semibold text-fg">Sample Healthcare Directory:</span> Demonstrative medical facility listings. For acute life-threatening medical emergencies, dial your local emergency services (1122 / 911) directly.
        </p>
      </div>

      {/* DIRECTIONS MODAL */}
      {directionsFacility && (
        <div
          className="animate-fadeUp fixed inset-0 z-[250] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Directions to ${directionsFacility.name}`}
          onMouseDown={() => setDirectionsFacility(null)}
        >
          <div
            onMouseDown={(e) => e.stopPropagation()}
            className="card w-full max-w-lg space-y-4 !rounded-3xl border border-line/60 bg-surface p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
                  <Navigation className="h-3.5 w-3.5" /> Route Navigation
                </span>
                <h3 className="mt-1 font-display text-xl font-bold text-fg">Directions to {directionsFacility.name}</h3>
                <p className="text-xs text-muted">{directionsFacility.address}</p>
              </div>
              <button
                onClick={() => setDirectionsFacility(null)}
                aria-label="Close directions"
                className="grid h-8 w-8 place-items-center rounded-full border border-line/40 bg-surface text-muted hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-line/50 bg-primary/5 p-3 text-center">
              <div>
                <span className="block text-[10px] font-semibold uppercase text-muted">Total Distance</span>
                <span className="text-sm font-bold text-primary">{directionsFacility.distanceKm} km</span>
              </div>
              <div>
                <span className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase text-muted">
                  <Car className="h-3 w-3" /> By Car
                </span>
                <span className="text-sm font-bold text-fg">~{Math.max(4, Math.round(directionsFacility.distanceKm * 2.8))} mins</span>
              </div>
              <div>
                <span className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase text-muted">
                  <Footprints className="h-3 w-3" /> Walking
                </span>
                <span className="text-sm font-bold text-fg">~{Math.round(directionsFacility.distanceKm * 13)} mins</span>
              </div>
            </div>

            <div className="max-h-48 space-y-2.5 overflow-y-auto pr-1 text-xs">
              {[
                { title: "Depart from your current location", desc: "Head toward the nearest main arterial avenue." },
                { title: "Continue along Medical Express Boulevard", desc: `Drive for ${Math.round(directionsFacility.distanceKm * 0.7 * 10) / 10} km following signs toward healthcare corridor.` },
                { title: `Turn into ${directionsFacility.name} access ramp`, desc: "Clear signage for Emergency and Outpatient Parking is available on your right." },
              ].map((s, idx) => (
                <div key={s.title} className="flex items-start gap-2.5">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-primary/20 text-[10px] font-bold text-primary">{idx + 1}</span>
                  <div>
                    <p className="font-semibold text-fg">{s.title}</p>
                    <p className="text-[11px] text-muted">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <a
                href={directionsHref(directionsFacility)}
                target="_blank"
                rel="noreferrer"
                className="btn-primary inline-flex items-center justify-center gap-1.5 !rounded-xl text-xs"
              >
                <span>Google Maps</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button onClick={() => setDirectionsFacility(null)} className="btn-ghost !rounded-xl text-xs">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
