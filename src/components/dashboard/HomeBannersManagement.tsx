import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Award,
  BookOpen,
  Calendar,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  Heart,
  Image as ImageIcon,
  Layers,
  Loader2,
  Megaphone,
  Moon,
  MousePointerClick,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiGatewayUrl, fetchWithAuth } from "@/lib/api";

type CampaignType = "SEASONAL" | "OFFER" | "CHARITY" | "ANNOUNCEMENT";
type LayoutStyle = "SPLIT_IMAGE_GRADIENT" | "GRADIENT_ICON" | "FULL_IMAGE";
type SlotPosition = "FIRST" | "MIDDLE" | "LAST";
type Audience = "ALL" | "NON_PREMIUM" | "PREMIUM" | "GUEST" | "AUTHENTICATED";
type ActionType = "IN_APP_ROUTE" | "EXTERNAL_URL" | "MODAL_DETAIL" | "NONE";

interface TranslationFields {
  title?: string;
  subtitle?: string;
  badgeText?: string;
  ctaLabel?: string;
  modalBody?: string;
}

interface HomeBannerItem {
  id: string;
  slug: string;
  campaignType: CampaignType;
  layoutStyle: LayoutStyle;
  slotPosition: SlotPosition;
  title: string;
  subtitle: string | null;
  badgeText: string | null;
  ctaLabel: string | null;
  modalBody: string | null;
  translations: Record<string, TranslationFields>;
  imageUrl: string | null;
  iconName: string | null;
  backgroundColor: string;
  accentColor: string;
  textColor: string;
  showTextOverlay: boolean;
  audience: Audience;
  targetLocales: string[] | null;
  targetPlatforms: string[] | null;
  minAppVersion: string | null;
  maxAppVersion: string | null;
  actionType: ActionType;
  actionTarget: string | null;
  priority: number;
  isDismissible: boolean;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  impressionsCount: number;
  clicksCount: number;
  dismissalsCount: number;
  lifecycleStatus?: "live" | "scheduled" | "paused" | "expired";
  createdAt?: string;
  updatedAt?: string;
}

interface BannerStats {
  total: number;
  liveCount: number;
  scheduledCount: number;
  pausedCount: number;
  expiredCount: number;
  totalImpressions: number;
  totalClicks: number;
}

interface BannerFormState {
  id?: string;
  slug: string;
  campaignType: CampaignType;
  layoutStyle: LayoutStyle;
  slotPosition: SlotPosition;
  title: string;
  subtitle: string;
  badgeText: string;
  ctaLabel: string;
  modalBody: string;
  translations: Record<string, TranslationFields>;
  imageUrl: string;
  iconName: string;
  backgroundColor: string;
  accentColor: string;
  textColor: string;
  showTextOverlay: boolean;
  audience: Audience;
  targetLocales: string[];
  minAppVersion: string;
  maxAppVersion: string;
  actionType: ActionType;
  actionTarget: string;
  priority: number;
  isDismissible: boolean;
  isActive: boolean;
  startsAtLocal: string;
  endsAtLocal: string;
}

const QURAPP_LOCALES = [
  { code: "ar", label: "Arabic (العربية)" },
  { code: "fr", label: "French (Français)" },
  { code: "de", label: "German (Deutsch)" },
  { code: "id", label: "Indonesian" },
  { code: "tr", label: "Turkish (Türkçe)" },
  { code: "ur", label: "Urdu (اردو)" },
  { code: "fa", label: "Farsi (فارسی)" },
  { code: "es", label: "Spanish (Español)" },
  { code: "ru", label: "Russian (Русский)" },
  { code: "bn", label: "Bengali (বাংলা)" },
  { code: "hi", label: "Hindi (हिन्दी)" },
  { code: "ha", label: "Hausa" },
  { code: "ms", label: "Malay" },
  { code: "zh", label: "Chinese (中文)" },
  { code: "ja", label: "Japanese (日本語)" },
];

const CURATED_ROUTES = [
  { label: "Premium / QurApp Plus", value: "/featured/premium" },
  { label: "Donations / Charity", value: "/featured/donation" },
  { label: "Quran Reader", value: "/featured/quran" },
  { label: "Spiritual Goals", value: "/featured/goals" },
  { label: "Prayer Times", value: "/featured/prayers" },
  { label: "Hisnul Muslim / Duas", value: "/featured/duas" },
  { label: "Hadith Collections", value: "/featured/hadith" },
  { label: "QurAI Assistant", value: "/featured/qurai" },
  { label: "Learning Center", value: "/featured/learning-center" },
  { label: "Live Rooms / Halaqat", value: "/featured/rooms" },
  { label: "Live Events", value: "/featured/events" },
  { label: "Zakat Calculator", value: "/featured/zakat" },
  { label: "Islamic Calendar", value: "/featured/calendar" },
  { label: "Streak Tracker", value: "/featured/streak-tracker" },
  { label: "Daily Inspiration", value: "/featured/daily" },
];

const ICON_OPTIONS = [
  { id: "crescent", label: "Crescent (Seasonal)" },
  { id: "sparkles", label: "Sparkles (Special)" },
  { id: "heart", label: "Heart (Charity)" },
  { id: "gift", label: "Gift (Offer)" },
  { id: "crown", label: "Crown (Premium)" },
  { id: "book", label: "Quran / Book" },
  { id: "mosque", label: "Mosque / Majlis" },
  { id: "megaphone", label: "Megaphone (Update)" },
  { id: "calendar", label: "Calendar" },
  { id: "star", label: "Star" },
];

const BANNER_PRESETS: Array<{ name: string; values: Partial<BannerFormState> }> = [
  {
    name: "Charity Relief",
    values: {
      campaignType: "CHARITY",
      layoutStyle: "SPLIT_IMAGE_GRADIENT",
      slotPosition: "MIDDLE",
      title: "Send Blankets to Gaza",
      subtitle: "",
      badgeText: "",
      ctaLabel: "Contribute",
      backgroundColor: "#062825",
      accentColor: "#76A832",
      textColor: "#FFFFFF",
      audience: "ALL",
      actionType: "IN_APP_ROUTE",
      actionTarget: "/featured/donation",
      iconName: "heart",
    },
  },
  {
    name: "Ramadan Special",
    values: {
      campaignType: "SEASONAL",
      layoutStyle: "GRADIENT_ICON",
      slotPosition: "FIRST",
      title: "Ramadan Nightly Khatmah",
      subtitle: "Join live recitations every night",
      badgeText: "Ramadan",
      ctaLabel: "Explore",
      backgroundColor: "#132B24",
      accentColor: "#D5A16D",
      textColor: "#FBF7EF",
      audience: "ALL",
      actionType: "IN_APP_ROUTE",
      actionTarget: "/featured/quran",
      iconName: "crescent",
    },
  },
  {
    name: "Non-Premium Offer",
    values: {
      campaignType: "OFFER",
      layoutStyle: "GRADIENT_ICON",
      slotPosition: "MIDDLE",
      title: "Unlock QurApp Plus",
      subtitle: "Unlimited offline audio & QurAI reflections",
      badgeText: "Special Offer",
      ctaLabel: "View Offer",
      backgroundColor: "#241911",
      accentColor: "#D5A16D",
      textColor: "#FAF7F2",
      audience: "NON_PREMIUM",
      actionType: "IN_APP_ROUTE",
      actionTarget: "/featured/premium",
      iconName: "crown",
    },
  },
  {
    name: "Feature Update",
    values: {
      campaignType: "ANNOUNCEMENT",
      layoutStyle: "GRADIENT_ICON",
      slotPosition: "LAST",
      title: "Explore Live Halaqat",
      subtitle: "Listen to scholars around the world",
      badgeText: "New",
      ctaLabel: "Browse Rooms",
      backgroundColor: "#0E1A2B",
      accentColor: "#55C49A",
      textColor: "#FFFFFF",
      audience: "ALL",
      actionType: "IN_APP_ROUTE",
      actionTarget: "/featured/rooms",
      iconName: "sparkles",
    },
  },
];

function createEmptyForm(): BannerFormState {
  return {
    slug: "",
    campaignType: "CHARITY",
    layoutStyle: "SPLIT_IMAGE_GRADIENT",
    slotPosition: "MIDDLE",
    title: "",
    subtitle: "",
    badgeText: "",
    ctaLabel: "",
    modalBody: "",
    translations: {},
    imageUrl: "",
    iconName: "sparkles",
    backgroundColor: "#062825",
    accentColor: "#76A832",
    textColor: "#FFFFFF",
    showTextOverlay: true,
    audience: "ALL",
    targetLocales: [],
    minAppVersion: "",
    maxAppVersion: "",
    actionType: "IN_APP_ROUTE",
    actionTarget: "/featured/donation",
    priority: 50,
    isDismissible: true,
    isActive: true,
    startsAtLocal: "",
    endsAtLocal: "",
  };
}

function isoToDatetimeLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function datetimeLocalToIso(localStr: string): string | null {
  if (!localStr.trim()) return null;
  const d = new Date(localStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : "#062825";
  const r = Number.parseInt(clean.slice(1, 3), 16);
  const g = Number.parseInt(clean.slice(3, 5), 16);
  const b = Number.parseInt(clean.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function renderBannerIcon(iconName: string, className = "h-5 w-5", color?: string) {
  const style = color ? { color } : undefined;
  switch (iconName) {
    case "crescent":
      return <Moon className={className} style={style} />;
    case "heart":
      return <Heart className={className} style={style} />;
    case "crown":
    case "gift":
      return <Award className={className} style={style} />;
    case "book":
      return <BookOpen className={className} style={style} />;
    case "megaphone":
      return <Megaphone className={className} style={style} />;
    case "calendar":
      return <Calendar className={className} style={style} />;
    default:
      return <Sparkles className={className} style={style} />;
  }
}

function BannerMobilePreview({
  form,
  previewTheme,
  previewDirection,
}: {
  form: Pick<
    BannerFormState,
    | "layoutStyle"
    | "title"
    | "subtitle"
    | "badgeText"
    | "imageUrl"
    | "iconName"
    | "backgroundColor"
    | "accentColor"
    | "textColor"
    | "showTextOverlay"
    | "isDismissible"
    | "translations"
  >;
  previewTheme: "light" | "dark";
  previewDirection: "ltr" | "rtl";
}) {
  const isRtl = previewDirection === "rtl";
  const activeTx = isRtl ? form.translations?.ar : undefined;
  const title = activeTx?.title || form.title || "Your Campaign Title";
  const subtitle = activeTx?.subtitle ?? form.subtitle;
  const badgeText = activeTx?.badgeText ?? form.badgeText;
  const bg = /^#[0-9A-Fa-f]{6}$/.test(form.backgroundColor) ? form.backgroundColor : "#062825";
  const accent = /^#[0-9A-Fa-f]{6}$/.test(form.accentColor) ? form.accentColor : "#76A832";
  const fg = /^#[0-9A-Fa-f]{6}$/.test(form.textColor) ? form.textColor : "#FFFFFF";

  const frameBg = previewTheme === "dark" ? "#0B1320" : "#FAF7F2";
  const frameBorder = previewTheme === "dark" ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";

  return (
    <div
      dir={previewDirection}
      className="rounded-2xl p-3 border transition-colors"
      style={{ backgroundColor: frameBg, borderColor: frameBorder }}
    >
      <div
        className="relative w-full h-[82px] rounded-2xl overflow-hidden shadow-sm border select-none"
        style={{
          backgroundColor: bg,
          borderColor: hexToRgba(accent, 0.3),
        }}
      >
        {form.layoutStyle === "SPLIT_IMAGE_GRADIENT" && (
          <>
            {/* Soft organic accent glows matching mobile reference */}
            <div
              className="absolute w-28 h-28 rounded-full pointer-events-none blur-sm"
              style={{
                background: hexToRgba(accent, 0.38),
                top: "-34px",
                [isRtl ? "left" : "right"]: "28px",
              }}
            />
            <div
              className="absolute w-24 h-24 rounded-full pointer-events-none blur-sm"
              style={{
                background: hexToRgba(accent, 0.28),
                bottom: "-38px",
                [isRtl ? "left" : "right"]: "-10px",
              }}
            />
            {/* Start-side photo + directional feather mask */}
            <div
              className="absolute inset-y-0 w-[56%] overflow-hidden"
              style={{ [isRtl ? "right" : "left"]: 0 }}
            >
              {form.imageUrl ? (
                <img
                  src={form.imageUrl}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center"
                  style={{ backgroundColor: hexToRgba(accent, 0.22) }}
                >
                  <ImageIcon className="h-6 w-6 opacity-50" style={{ color: fg }} />
                </div>
              )}
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(${isRtl ? "to left" : "to right"}, transparent 42%, ${hexToRgba(bg, 0.85)} 84%, ${bg} 100%)`,
                }}
              />
            </div>
            {/* End-side typography */}
            <div
              className="relative z-10 h-full flex items-center"
              style={{
                paddingInlineStart: "45%",
                paddingInlineEnd: form.isDismissible ? "28px" : "14px",
              }}
            >
              <div className="w-full flex flex-col items-center text-center justify-center min-w-0">
                {badgeText && (
                  <span
                    className="inline-block px-2 py-0.5 mb-1 rounded-full text-[9px] font-bold uppercase tracking-wider truncate max-w-full"
                    style={{
                      backgroundColor: hexToRgba(accent, 0.25),
                      color: fg,
                    }}
                  >
                    {badgeText}
                  </span>
                )}
                <p
                  className="font-extrabold leading-[1.15] line-clamp-2"
                  style={{
                    color: fg,
                    fontSize: subtitle ? "13.5px" : "15.5px",
                  }}
                >
                  {title}
                </p>
                {subtitle && (
                  <p
                    className="text-[11px] font-medium truncate max-w-full mt-0.5"
                    style={{ color: hexToRgba(fg, 0.84) }}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
          </>
        )}

        {form.layoutStyle === "GRADIENT_ICON" && (
          <div
            className="relative w-full h-full flex items-center gap-3 px-4"
            style={{
              background: `linear-gradient(${isRtl ? "to left" : "to right"}, ${bg}, ${hexToRgba(accent, 0.45)})`,
              paddingInlineEnd: form.isDismissible ? "32px" : "16px",
            }}
          >
            <div
              className="h-10 w-10 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: hexToRgba(accent, 0.24) }}
            >
              {renderBannerIcon(form.iconName || "sparkles", "h-5 w-5", fg)}
            </div>
            <div className="flex-1 min-w-0">
              {badgeText && (
                <span
                  className="inline-block px-2 py-0.5 mb-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider"
                  style={{ backgroundColor: hexToRgba(accent, 0.3), color: fg }}
                >
                  {badgeText}
                </span>
              )}
              <p className="text-[14px] font-bold truncate leading-tight" style={{ color: fg }}>
                {title}
              </p>
              {subtitle && (
                <p className="text-[11.5px] truncate mt-0.5" style={{ color: hexToRgba(fg, 0.82) }}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>
        )}

        {form.layoutStyle === "FULL_IMAGE" && (
          <>
            {form.imageUrl ? (
              <img src={form.imageUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center"
                style={{ backgroundColor: bg }}
              >
                <ImageIcon className="h-6 w-6 opacity-50" style={{ color: fg }} />
              </div>
            )}
            {form.showTextOverlay && (
              <div
                className="absolute inset-0 flex flex-col justify-end px-4 py-2.5"
                style={{
                  background: "linear-gradient(to top, rgba(0,0,0,0.72), rgba(0,0,0,0.12))",
                  paddingInlineEnd: form.isDismissible ? "30px" : "16px",
                }}
              >
                <p className="text-[14px] font-extrabold text-white truncate leading-tight">
                  {title}
                </p>
                {subtitle && (
                  <p className="text-[11px] text-white/85 truncate">{subtitle}</p>
                )}
              </div>
            )}
          </>
        )}

        {form.isDismissible && (
          <div
            className="absolute top-1.5 h-5 w-5 rounded-full bg-black/40 flex items-center justify-center text-white z-20"
            style={{ [isRtl ? "left" : "right"]: "6px" }}
          >
            <X className="h-3 w-3" />
          </div>
        )}
      </div>
    </div>
  );
}

export function HomeBannersManagement() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [banners, setBanners] = useState<HomeBannerItem[]>([]);
  const [stats, setStats] = useState<BannerStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [dialogOpen, setDialogOpen] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [form, setForm] = useState<BannerFormState>(createEmptyForm);
  const [previewTheme, setPreviewTheme] = useState<"light" | "dark">("dark");
  const [previewDirection, setPreviewDirection] = useState<"ltr" | "rtl">("ltr");
  const [activeLocaleEdit, setActiveLocaleEdit] = useState<string>("ar");
  const [useCustomRoute, setUseCustomRoute] = useState<boolean>(false);
  const [deleteTarget, setDeleteTarget] = useState<HomeBannerItem | null>(null);

  const loadBanners = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (typeFilter !== "all") params.set("campaignType", typeFilter);
      if (searchQuery.trim()) params.set("q", searchQuery.trim());

      const res = await fetchWithAuth(
        `${apiGatewayUrl}/api/v1/banners/admin?${params.toString()}`,
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || `Failed (${res.status})`);
      }
      const data = await res.json();
      setBanners(data.banners || []);
      setStats(data.stats || null);
    } catch (err: unknown) {
      toast({
        title: "Failed to load Home Banners",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, searchQuery, toast]);

  useEffect(() => {
    loadBanners();
  }, [loadBanners]);

  const openCreateModal = () => {
    setForm(createEmptyForm());
    setUseCustomRoute(false);
    setDialogOpen(true);
  };

  const openEditModal = (item: HomeBannerItem, duplicate = false) => {
    const isCurated = CURATED_ROUTES.some((r) => r.value === (item.actionTarget || ""));
    setUseCustomRoute(Boolean(item.actionTarget && !isCurated && item.actionType === "IN_APP_ROUTE"));
    setForm({
      id: duplicate ? undefined : item.id,
      slug: duplicate ? `${item.slug}-copy-${Date.now().toString(36).slice(-4)}` : item.slug,
      campaignType: item.campaignType,
      layoutStyle: item.layoutStyle,
      slotPosition: item.slotPosition,
      title: duplicate ? `${item.title} (Copy)` : item.title,
      subtitle: item.subtitle || "",
      badgeText: item.badgeText || "",
      ctaLabel: item.ctaLabel || "",
      modalBody: item.modalBody || "",
      translations: item.translations || {},
      imageUrl: item.imageUrl || "",
      iconName: item.iconName || "sparkles",
      backgroundColor: item.backgroundColor || "#062825",
      accentColor: item.accentColor || "#76A832",
      textColor: item.textColor || "#FFFFFF",
      showTextOverlay: item.showTextOverlay !== false,
      audience: item.audience || "ALL",
      targetLocales: item.targetLocales || [],
      minAppVersion: item.minAppVersion || "",
      maxAppVersion: item.maxAppVersion || "",
      actionType: item.actionType || "NONE",
      actionTarget: item.actionTarget || "",
      priority: item.priority ?? 10,
      isDismissible: item.isDismissible !== false,
      isActive: duplicate ? false : item.isActive,
      startsAtLocal: isoToDatetimeLocal(item.startsAt),
      endsAtLocal: isoToDatetimeLocal(item.endsAt),
    });
    setDialogOpen(true);
  };

  const handleToggleActive = async (item: HomeBannerItem) => {
    const nextActive = !item.isActive;
    setBanners((prev) =>
      prev.map((b) => (b.id === item.id ? { ...b, isActive: nextActive } : b)),
    );
    try {
      const res = await fetchWithAuth(
        `${apiGatewayUrl}/api/v1/banners/admin/${item.id}/toggle`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: nextActive }),
        },
      );
      if (!res.ok) throw new Error("Failed to toggle banner status");
      toast({
        title: nextActive ? "Banner activated" : "Banner paused",
        description: `"${item.title}" is now ${nextActive ? "live on mobile Home" : "paused"}.`,
      });
      await loadBanners();
    } catch (err: unknown) {
      setBanners((prev) =>
        prev.map((b) => (b.id === item.id ? { ...b, isActive: item.isActive } : b)),
      );
      toast({
        title: "Toggle failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetchWithAuth(
        `${apiGatewayUrl}/api/v1/banners/admin/${deleteTarget.id}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("Failed to delete banner");
      toast({
        title: "Banner deleted",
        description: `"${deleteTarget.title}" was removed.`,
      });
      setDeleteTarget(null);
      await loadBanners();
    } catch (err: unknown) {
      toast({
        title: "Delete failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    }
  };

  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({
        title: "Unsupported file",
        description: "Please select a PNG, JPEG, or WebP image.",
        variant: "destructive",
      });
      return;
    }

    setUploadingImage(true);
    try {
      const initRes = await fetchWithAuth(`${apiGatewayUrl}/api/v1/gallery/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          size: file.size,
          category: "home-banners",
          title: form.title.trim() || file.name,
          isGallery: false,
        }),
      });
      if (!initRes.ok) throw new Error("Failed to initialize upload URL");
      const { uploadUrl, file: fileRecord } = await initRes.json();

      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok && putRes.status !== 204) {
        throw new Error(`Storage upload failed (${putRes.status})`);
      }

      const finRes = await fetchWithAuth(`${apiGatewayUrl}/api/v1/upload/finalize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileId: fileRecord.id,
          storageKey: fileRecord.storage_key,
        }),
      });
      if (!finRes.ok) throw new Error("Failed to finalize upload");
      const finData = await finRes.json();
      const cdnUrl = finData.links?.cdnUrl || `${apiGatewayUrl}/v/${fileRecord.id}/img`;

      setForm((prev) => ({ ...prev, imageUrl: cdnUrl }));
      toast({
        title: "Banner artwork uploaded",
        description: "Uploaded to Cloudflare R2 and attached to the banner.",
      });
    } catch (err: unknown) {
      toast({
        title: "Image upload failed",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast({
        title: "Headline required",
        description: "Please enter a banner title before saving.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        slug: form.slug.trim() || undefined,
        campaignType: form.campaignType,
        layoutStyle: form.layoutStyle,
        slotPosition: form.slotPosition,
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        badgeText: form.badgeText.trim() || null,
        ctaLabel: form.ctaLabel.trim() || null,
        modalBody: form.modalBody.trim() || null,
        translations: form.translations,
        imageUrl: form.imageUrl.trim() || null,
        iconName: form.iconName.trim() || null,
        backgroundColor: form.backgroundColor,
        accentColor: form.accentColor,
        textColor: form.textColor,
        showTextOverlay: form.showTextOverlay,
        audience: form.audience,
        targetLocales: form.targetLocales.length > 0 ? form.targetLocales : null,
        minAppVersion: form.minAppVersion.trim() || null,
        maxAppVersion: form.maxAppVersion.trim() || null,
        actionType: form.actionType,
        actionTarget: form.actionType === "NONE" ? null : form.actionTarget.trim() || null,
        priority: Number(form.priority) || 0,
        isDismissible: form.isDismissible,
        isActive: form.isActive,
        startsAt: datetimeLocalToIso(form.startsAtLocal),
        endsAt: datetimeLocalToIso(form.endsAtLocal),
      };

      const isEdit = Boolean(form.id);
      const url = isEdit
        ? `${apiGatewayUrl}/api/v1/banners/admin/${form.id}`
        : `${apiGatewayUrl}/api/v1/banners/admin`;
      const res = await fetchWithAuth(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.message || `Save failed (${res.status})`);
      }

      toast({
        title: isEdit ? "Banner updated" : "Banner published",
        description: `"${payload.title}" is saved and live-synced to clients.`,
      });
      setDialogOpen(false);
      await loadBanners();
    } catch (err: unknown) {
      toast({
        title: "Could not save banner",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const ctr = useMemo(() => {
    if (!stats?.totalImpressions) return "0.0%";
    return `${((stats.totalClicks / stats.totalImpressions) * 100).toFixed(1)}%`;
  }, [stats]);

  const currentTx = form.translations[activeLocaleEdit] || {};

  const updateTranslationField = (field: keyof TranslationFields, val: string) => {
    setForm((prev) => {
      const nextLocaleObj: TranslationFields = {
        ...(prev.translations[activeLocaleEdit] || {}),
        [field]: val,
      };
      if (!val.trim()) delete nextLocaleObj[field];
      const nextTranslations = { ...prev.translations };
      if (Object.keys(nextLocaleObj).length === 0) {
        delete nextTranslations[activeLocaleEdit];
      } else {
        nextTranslations[activeLocaleEdit] = nextLocaleObj;
      }
      return { ...prev, translations: nextTranslations };
    });
  };

  const toggleLocaleTarget = (code: string) => {
    setForm((prev) => {
      const exists = prev.targetLocales.includes(code);
      return {
        ...prev,
        targetLocales: exists
          ? prev.targetLocales.filter((c) => c !== code)
          : [...prev.targetLocales, code],
      };
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Home Banners & Campaigns
            </h2>
            <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              100% Zero Third-Party Ads • First-Party Only
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Programmatically publish seasonal notices, relief campaigns, and upgrade offers into the mobile Home Essentials carousel without an app update.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={loadBanners} disabled={loading}>
            <RefreshCw className={`h-4 w-4 me-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button onClick={openCreateModal} className="gap-1.5">
            <Plus className="h-4 w-4" />
            New Banner
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Live Now</p>
              <p className="text-2xl font-bold mt-1">{stats?.liveCount ?? 0}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <Activity className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Scheduled</p>
              <p className="text-2xl font-bold mt-1">{stats?.scheduledCount ?? 0}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Calendar className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Impressions</p>
              <p className="text-2xl font-bold mt-1">
                {(stats?.totalImpressions ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <Eye className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Clicks (CTR)</p>
              <p className="text-2xl font-bold mt-1">
                {(stats?.totalClicks ?? 0).toLocaleString()}{" "}
                <span className="text-xs font-normal text-muted-foreground">({ctr})</span>
              </p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <MousePointerClick className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="relative flex-1">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search banners by title, slug, or badge..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="ps-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full md:w-44">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="live">Live</SelectItem>
              <SelectItem value="scheduled">Scheduled</SelectItem>
              <SelectItem value="paused">Paused</SelectItem>
              <SelectItem value="expired">Expired</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-full md:w-44">
              <SelectValue placeholder="Campaign Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="SEASONAL">Seasonal</SelectItem>
              <SelectItem value="OFFER">Offer (Plus)</SelectItem>
              <SelectItem value="CHARITY">Charity / Relief</SelectItem>
              <SelectItem value="ANNOUNCEMENT">Announcement</SelectItem>
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Banner List */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin me-2" />
          Loading banners...
        </div>
      ) : banners.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center space-y-3">
            <Megaphone className="h-10 w-10 mx-auto text-muted-foreground/60" />
            <h3 className="font-semibold text-lg">No Home Banners yet</h3>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Create your first Ramadan greeting, relief drive, or non-premium QurApp Plus banner. Active banners appear seamlessly inside the Home Essentials carousel.
            </p>
            <Button onClick={openCreateModal} className="mt-2 gap-1.5">
              <Plus className="h-4 w-4" />
              Create First Banner
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {banners.map((item) => {
            const itemCtr =
              item.impressionsCount > 0
                ? `${((item.clicksCount / item.impressionsCount) * 100).toFixed(1)}%`
                : "0%";
            return (
              <Card key={item.id} className="overflow-hidden border-border/60">
                <CardHeader className="pb-3 flex flex-row items-start justify-between gap-3 space-y-0">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        variant={
                          item.lifecycleStatus === "live"
                            ? "default"
                            : item.lifecycleStatus === "scheduled"
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {(item.lifecycleStatus || (item.isActive ? "live" : "paused")).toUpperCase()}
                      </Badge>
                      <Badge variant="outline">{item.campaignType}</Badge>
                      <Badge variant="outline">{item.audience}</Badge>
                      <Badge variant="outline">Slot: {item.slotPosition}</Badge>
                    </div>
                    <CardTitle className="text-base truncate pt-1">{item.title}</CardTitle>
                    <CardDescription className="text-xs font-mono truncate">
                      /{item.slug} • Priority {item.priority}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Switch
                      checked={item.isActive}
                      onCheckedChange={() => handleToggleActive(item)}
                      aria-label={`Toggle ${item.title}`}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <BannerMobilePreview
                    form={{
                      layoutStyle: item.layoutStyle,
                      title: item.title,
                      subtitle: item.subtitle || "",
                      badgeText: item.badgeText || "",
                      imageUrl: item.imageUrl || "",
                      iconName: item.iconName || "sparkles",
                      backgroundColor: item.backgroundColor,
                      accentColor: item.accentColor,
                      textColor: item.textColor,
                      showTextOverlay: item.showTextOverlay,
                      isDismissible: item.isDismissible,
                      translations: item.translations || {},
                    }}
                    previewTheme="dark"
                    previewDirection="ltr"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground pt-1">
                    <div className="flex items-center gap-4">
                      <span>{item.impressionsCount.toLocaleString()} views</span>
                      <span>{item.clicksCount.toLocaleString()} clicks ({itemCtr})</span>
                      <span>{item.dismissalsCount.toLocaleString()} dismissed</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditModal(item, false)}
                      >
                        <Edit3 className="h-3.5 w-3.5 me-1" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditModal(item, true)}
                      >
                        <Copy className="h-3.5 w-3.5 me-1" />
                        Duplicate
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "Edit Home Banner" : "Create Home Banner"}</DialogTitle>
            <DialogDescription>
              Configure visual design, audience targeting, scheduling, and translations. Changes propagate immediately without requiring an app update.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-6">
            {/* Sticky Mobile Preview */}
            <div className="space-y-2 rounded-xl border p-3 bg-muted/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5" /> Live Mobile Carousel Preview (82px Card)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs gap-1"
                    onClick={() =>
                      setPreviewTheme((t) => (t === "dark" ? "light" : "dark"))
                    }
                  >
                    {previewTheme === "dark" ? (
                      <Sun className="h-3.5 w-3.5" />
                    ) : (
                      <Moon className="h-3.5 w-3.5" />
                    )}
                    {previewTheme === "dark" ? "Dark" : "Light"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-xs"
                    onClick={() =>
                      setPreviewDirection((d) => (d === "ltr" ? "rtl" : "ltr"))
                    }
                  >
                    {previewDirection.toUpperCase()} {previewDirection === "rtl" ? "(AR)" : "(EN)"}
                  </Button>
                </div>
              </div>
              <BannerMobilePreview
                form={form}
                previewTheme={previewTheme}
                previewDirection={previewDirection}
              />
            </div>

            {/* Quick Presets */}
            {!form.id && (
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Quick Start Templates</Label>
                <div className="flex flex-wrap gap-2">
                  {BANNER_PRESETS.map((preset) => (
                    <Button
                      key={preset.name}
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          ...preset.values,
                        }))
                      }
                    >
                      {preset.name}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Content Section */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="banner-title">Headline *</Label>
                <Input
                  id="banner-title"
                  placeholder="e.g. Send Blankets to Gaza"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  maxLength={160}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="banner-subtitle">Subtitle (optional)</Label>
                <Input
                  id="banner-subtitle"
                  placeholder="Short supporting line"
                  value={form.subtitle}
                  onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                  maxLength={240}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="banner-badge">Micro Badge (optional)</Label>
                <Input
                  id="banner-badge"
                  placeholder="e.g. Ramadan, Urgent, Plus"
                  value={form.badgeText}
                  onChange={(e) => setForm((p) => ({ ...p, badgeText: e.target.value }))}
                  maxLength={48}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="banner-slug">Slug (optional)</Label>
                <Input
                  id="banner-slug"
                  placeholder="auto-generated-from-title"
                  value={form.slug}
                  onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                />
              </div>

              <div className="space-y-2">
                <Label>Campaign Category</Label>
                <Select
                  value={form.campaignType}
                  onValueChange={(v) =>
                    setForm((p) => ({ ...p, campaignType: v as CampaignType }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SEASONAL">Seasonal (Ramadan / Eid / Jumu&apos;ah)</SelectItem>
                    <SelectItem value="OFFER">Special Offer (Non-Premium / Plus)</SelectItem>
                    <SelectItem value="CHARITY">Charity / Relief Drive</SelectItem>
                    <SelectItem value="ANNOUNCEMENT">Announcement / Community</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Artwork & Theme */}
            <div className="space-y-4 border-t pt-4">
              <h4 className="text-sm font-semibold">Layout & Visual Theme</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Layout Style</Label>
                  <Select
                    value={form.layoutStyle}
                    onValueChange={(v) =>
                      setForm((p) => ({ ...p, layoutStyle: v as LayoutStyle }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SPLIT_IMAGE_GRADIENT">Split Photo + Gradient Blend</SelectItem>
                      <SelectItem value="GRADIENT_ICON">Gradient + Icon Card</SelectItem>
                      <SelectItem value="FULL_IMAGE">Full-Bleed Image</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {form.layoutStyle === "GRADIENT_ICON" ? (
                  <div className="space-y-2">
                    <Label>Card Icon</Label>
                    <Select
                      value={form.iconName}
                      onValueChange={(v) => setForm((p) => ({ ...p, iconName: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ICON_OPTIONS.map((opt) => (
                          <SelectItem key={opt.id} value={opt.id}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <Label>Banner Artwork (Cloudflare R2 or HTTPS URL)</Label>
                    <div className="flex gap-2">
                      <Input
                        placeholder="https://..."
                        value={form.imageUrl}
                        onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                      />
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={handleImageFileSelected}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        disabled={uploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {uploadingImage ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Background</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#[0-9A-Fa-f]{6}$/.test(form.backgroundColor) ? form.backgroundColor : "#062825"}
                      onChange={(e) => setForm((p) => ({ ...p, backgroundColor: e.target.value.toUpperCase() }))}
                      className="h-9 w-10 rounded border bg-transparent cursor-pointer"
                    />
                    <Input
                      value={form.backgroundColor}
                      onChange={(e) => setForm((p) => ({ ...p, backgroundColor: e.target.value }))}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Accent Glow</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#[0-9A-Fa-f]{6}$/.test(form.accentColor) ? form.accentColor : "#76A832"}
                      onChange={(e) => setForm((p) => ({ ...p, accentColor: e.target.value.toUpperCase() }))}
                      className="h-9 w-10 rounded border bg-transparent cursor-pointer"
                    />
                    <Input
                      value={form.accentColor}
                      onChange={(e) => setForm((p) => ({ ...p, accentColor: e.target.value }))}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Text Color</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={/^#[0-9A-Fa-f]{6}$/.test(form.textColor) ? form.textColor : "#FFFFFF"}
                      onChange={(e) => setForm((p) => ({ ...p, textColor: e.target.value.toUpperCase() }))}
                      className="h-9 w-10 rounded border bg-transparent cursor-pointer"
                    />
                    <Input
                      value={form.textColor}
                      onChange={(e) => setForm((p) => ({ ...p, textColor: e.target.value }))}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              {form.layoutStyle === "FULL_IMAGE" && (
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <Label className="text-sm">Show Headline Scrim Overlay</Label>
                    <p className="text-xs text-muted-foreground">
                      Disable if your full-bleed banner artwork already contains baked-in typography.
                    </p>
                  </div>
                  <Switch
                    checked={form.showTextOverlay}
                    onCheckedChange={(v) => setForm((p) => ({ ...p, showTextOverlay: v }))}
                  />
                </div>
              )}
            </div>

            {/* Tap Action */}
            <div className="space-y-4 border-t pt-4">
              <h4 className="text-sm font-semibold">Tap Action</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Action Behavior</Label>
                  <Select
                    value={form.actionType}
                    onValueChange={(v) =>
                      setForm((p) => ({ ...p, actionType: v as ActionType }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="IN_APP_ROUTE">Open In-App Screen</SelectItem>
                      <SelectItem value="MODAL_DETAIL">Open Detail Bottom Sheet</SelectItem>
                      <SelectItem value="EXTERNAL_URL">Open HTTPS Link Externally</SelectItem>
                      <SelectItem value="NONE">Display Only (No Action)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {form.actionType === "IN_APP_ROUTE" && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Target Screen</Label>
                      <button
                        type="button"
                        className="text-xs text-primary underline"
                        onClick={() => setUseCustomRoute((c) => !c)}
                      >
                        {useCustomRoute ? "Use presets" : "Custom route"}
                      </button>
                    </div>
                    {useCustomRoute ? (
                      <Input
                        placeholder="/featured/donation"
                        value={form.actionTarget}
                        onChange={(e) => setForm((p) => ({ ...p, actionTarget: e.target.value }))}
                      />
                    ) : (
                      <Select
                        value={
                          CURATED_ROUTES.some((r) => r.value === form.actionTarget)
                            ? form.actionTarget
                            : CURATED_ROUTES[0].value
                        }
                        onValueChange={(v) => setForm((p) => ({ ...p, actionTarget: v }))}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CURATED_ROUTES.map((r) => (
                            <SelectItem key={r.value} value={r.value}>
                              {r.label} ({r.value})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                )}

                {form.actionType === "EXTERNAL_URL" && (
                  <div className="space-y-2">
                    <Label>Destination URL (HTTPS only)</Label>
                    <div className="relative">
                      <ExternalLink className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        className="ps-9"
                        placeholder="https://qurapp.com/ramadan"
                        value={form.actionTarget}
                        onChange={(e) => setForm((p) => ({ ...p, actionTarget: e.target.value }))}
                      />
                    </div>
                  </div>
                )}

                {form.actionType === "MODAL_DETAIL" && (
                  <>
                    <div className="space-y-2">
                      <Label>Modal CTA Button Label</Label>
                      <Input
                        placeholder="e.g. Support Relief Drive"
                        value={form.ctaLabel}
                        onChange={(e) => setForm((p) => ({ ...p, ctaLabel: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label>Modal Body Message</Label>
                      <Textarea
                        rows={3}
                        placeholder="Full announcement text shown when user taps the banner..."
                        value={form.modalBody}
                        onChange={(e) => setForm((p) => ({ ...p, modalBody: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2 sm:col-span-2">
                      <Label>Optional Modal CTA Target (In-App Route or HTTPS URL)</Label>
                      <Input
                        placeholder="/featured/donation or https://..."
                        value={form.actionTarget}
                        onChange={(e) => setForm((p) => ({ ...p, actionTarget: e.target.value }))}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Targeting & Scheduling */}
            <div className="space-y-4 border-t pt-4">
              <h4 className="text-sm font-semibold">Targeting, Carousel Placement & Schedule</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Audience Segment</Label>
                  <Select
                    value={form.audience}
                    onValueChange={(v) => setForm((p) => ({ ...p, audience: v as Audience }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Users</SelectItem>
                      <SelectItem value="NON_PREMIUM">Non-Premium Users Only</SelectItem>
                      <SelectItem value="PREMIUM">Premium Members Only</SelectItem>
                      <SelectItem value="GUEST">Guest Users Only</SelectItem>
                      <SelectItem value="AUTHENTICATED">Signed-In Users Only</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Carousel Position</Label>
                  <Select
                    value={form.slotPosition}
                    onValueChange={(v) =>
                      setForm((p) => ({ ...p, slotPosition: v as SlotPosition }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="FIRST">First (Slide 1)</SelectItem>
                      <SelectItem value="MIDDLE">Middle (Between QurAI & Goals)</SelectItem>
                      <SelectItem value="LAST">Last (After Goals)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Priority (-1000 to 1000)</Label>
                  <Input
                    type="number"
                    min={-1000}
                    max={1000}
                    value={form.priority}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, priority: Number(e.target.value) || 0 }))
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label>Starts At (optional)</Label>
                  <Input
                    type="datetime-local"
                    value={form.startsAtLocal}
                    onChange={(e) => setForm((p) => ({ ...p, startsAtLocal: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Ends At (optional)</Label>
                  <Input
                    type="datetime-local"
                    value={form.endsAtLocal}
                    onChange={(e) => setForm((p) => ({ ...p, endsAtLocal: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label>App Version Range (optional)</Label>
                  <div className="flex items-center gap-1.5">
                    <Input
                      placeholder="Min e.g. 1.0.0"
                      value={form.minAppVersion}
                      onChange={(e) => setForm((p) => ({ ...p, minAppVersion: e.target.value }))}
                    />
                    <Input
                      placeholder="Max"
                      value={form.maxAppVersion}
                      onChange={(e) => setForm((p) => ({ ...p, maxAppVersion: e.target.value }))}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Restrict to Specific Languages (leave unselected to show across all 15+ languages)
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {QURAPP_LOCALES.map((loc) => {
                    const selected = form.targetLocales.includes(loc.code);
                    return (
                      <button
                        key={loc.code}
                        type="button"
                        onClick={() => toggleLocaleTarget(loc.code)}
                        className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                          selected
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted/40 text-muted-foreground border-border hover:text-foreground"
                        }`}
                      >
                        {loc.code.toUpperCase()}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <Label className="text-sm">User Dismissible</Label>
                    <p className="text-xs text-muted-foreground">Allow closing with a corner X button</p>
                  </div>
                  <Switch
                    checked={form.isDismissible}
                    onCheckedChange={(v) => setForm((p) => ({ ...p, isDismissible: v }))}
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <Label className="text-sm">Publish Immediately (Active)</Label>
                    <p className="text-xs text-muted-foreground">Pause anytime without deleting</p>
                  </div>
                  <Switch
                    checked={form.isActive}
                    onCheckedChange={(v) => setForm((p) => ({ ...p, isActive: v }))}
                  />
                </div>
              </div>
            </div>

            {/* Multilingual Translations */}
            <div className="space-y-3 border-t pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold">Localized Translations (Optional)</h4>
                  <p className="text-xs text-muted-foreground">
                    Override copy for any of QurApp&apos;s 15 supported languages. Toggle preview to RTL (AR) above to inspect Arabic.
                  </p>
                </div>
                <Select value={activeLocaleEdit} onValueChange={setActiveLocaleEdit}>
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {QURAPP_LOCALES.map((loc) => (
                      <SelectItem key={loc.code} value={loc.code}>
                        {loc.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border p-3 bg-muted/20">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label className="text-xs">
                    Translated Headline ({activeLocaleEdit.toUpperCase()})
                  </Label>
                  <Input
                    dir={activeLocaleEdit === "ar" || activeLocaleEdit === "ur" || activeLocaleEdit === "fa" ? "rtl" : "ltr"}
                    placeholder={`Override "${form.title || "title"}" in ${activeLocaleEdit.toUpperCase()}`}
                    value={currentTx.title || ""}
                    onChange={(e) => updateTranslationField("title", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    Translated Subtitle ({activeLocaleEdit.toUpperCase()})
                  </Label>
                  <Input
                    dir={activeLocaleEdit === "ar" || activeLocaleEdit === "ur" || activeLocaleEdit === "fa" ? "rtl" : "ltr"}
                    value={currentTx.subtitle || ""}
                    onChange={(e) => updateTranslationField("subtitle", e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">
                    Translated Badge ({activeLocaleEdit.toUpperCase()})
                  </Label>
                  <Input
                    dir={activeLocaleEdit === "ar" || activeLocaleEdit === "ur" || activeLocaleEdit === "fa" ? "rtl" : "ltr"}
                    value={currentTx.badgeText || ""}
                    onChange={(e) => updateTranslationField("badgeText", e.target.value)}
                  />
                </div>
                {form.actionType === "MODAL_DETAIL" && (
                  <>
                    <div className="space-y-1.5">
                      <Label className="text-xs">
                        Translated CTA ({activeLocaleEdit.toUpperCase()})
                      </Label>
                      <Input
                        dir={activeLocaleEdit === "ar" || activeLocaleEdit === "ur" || activeLocaleEdit === "fa" ? "rtl" : "ltr"}
                        value={currentTx.ctaLabel || ""}
                        onChange={(e) => updateTranslationField("ctaLabel", e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label className="text-xs">
                        Translated Modal Body ({activeLocaleEdit.toUpperCase()})
                      </Label>
                      <Textarea
                        rows={2}
                        dir={activeLocaleEdit === "ar" || activeLocaleEdit === "ur" || activeLocaleEdit === "fa" ? "rtl" : "ltr"}
                        value={currentTx.modalBody || ""}
                        onChange={(e) => updateTranslationField("modalBody", e.target.value)}
                      />
                    </div>
                  </>
                )}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin me-2" />}
                {form.id ? "Save Changes" : "Publish Banner"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Home Banner?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove &ldquo;{deleteTarget?.title}&rdquo; and its impression/click history. If you just want to hide it temporarily, pause it using the toggle switch instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDeleteConfirm}
            >
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
