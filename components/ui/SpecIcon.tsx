import { Activity, Baby, Bone, Brain, Droplets, Ear, Eye, Flower2, HeartPulse, Lightbulb, ShieldPlus, Smile, Sparkles, Stethoscope, Wind, LucideProps } from "lucide-react";
import { ComponentType } from "react";

const MAP: Record<string, ComponentType<LucideProps>> = {
  HeartPulse, Sparkles, Brain, Baby, Bone, Smile, Stethoscope, Flower2, Eye,
  Activity, Droplets, Ear, Lightbulb, ShieldPlus, Wind,
};
export default function SpecIcon({ name, ...p }: { name: string } & LucideProps) {
  const I = MAP[name] || Stethoscope;
  return <I {...p} />;
}
