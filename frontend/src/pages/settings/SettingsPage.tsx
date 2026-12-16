import React, { useEffect, useMemo, useState } from "react";
import {
  Settings,
  Store,
  Package,
  Receipt,
  Truck,
  CreditCard,
  Mail,
  UserRound,
  Save,
  ShieldCheck,
  FileText,
  MessageCircle,
  Loader2,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useSettingsStore } from "@/store";
import { StoreChangesPanel } from "@/components/settings/StoreChangesPanel";
import { InvoiceSettingsPanel } from "@/components/settings/InvoiceSettingsPanel";
import { WhatsAppSettingsPanel } from "@/components/settings/WhatsAppSettingsPanel";
import { BackendSetting } from "@/services/api";
import { getErrorMessage } from "@/utils/errors";
import { htmlToText, decodeHtml } from "@/utils/html";
import { toast } from "sonner";

/** Groups the backend allows changing; everything else (API keys, webhooks, ...) stays in WooCommerce. */
const EDITABLE_GROUPS = [
  "general",
  "products",
  "tax",
  "shipping",
  "checkout",
  "account",
  "email",
];

const GROUP_ICONS: Record<string, React.ElementType> = {
  general: Store,
  products: Package,
  tax: Receipt,
  shipping: Truck,
  checkout: CreditCard,
  account: UserRound,
  email: Mail,
};

type Draft = Record<string, string | boolean>;

const EMPTY = "__empty__";

/** The extra tab that controls whether this panel may change the live store. */
const STORE_CHANGES = "store-changes";
const INVOICE_TAB = "invoice";
const WHATSAPP_TAB = "whatsapp";

/** Settings this page can show and edit. Credentials are never shown. */
const isEditable = (s: BackendSetting) =>
  !s.redacted &&
  s.type !== "password" &&
  [
    "text",
    "email",
    "number",
    "textarea",
    "select",
    "radio",
    "checkbox",
    "color",
  ].includes(s.type);

const currentValue = (s: BackendSetting, draft: Draft): string | boolean => {
  if (s.id in draft) return draft[s.id];
  return typeof s.value === "string" ? s.value : "";
};

export function SettingsPage() {
  const { groups, settings, isLoading, fetchGroups, fetchGroup, saveGroup } =
    useSettingsStore();

  const tabs = useMemo(
    () =>
      groups
        .filter((g) => EDITABLE_GROUPS.includes(g.id))
        .map((g) => ({
          ...g,
          label: decodeHtml(g.label),
          description: g.description
            ? decodeHtml(g.description)
            : g.description,
        })),
    [groups],
  );
  const [activeTab, setActiveTab] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  useEffect(() => {
    if (!activeTab && tabs.length > 0) setActiveTab(tabs[0].id);
    // WooCommerce settings could not be loaded (not configured / unreachable): the switches stay reachable.
    if (!activeTab && tabs.length === 0 && !isLoading && groups.length === 0)
      setActiveTab(STORE_CHANGES);
  }, [tabs, activeTab, isLoading, groups.length]);

  useEffect(() => {
    if (
      activeTab &&
      activeTab !== STORE_CHANGES &&
      activeTab !== INVOICE_TAB &&
      activeTab !== WHATSAPP_TAB
    ) {
      fetchGroup(activeTab);
    }
  }, [activeTab, fetchGroup]);

  const setField = (
    groupId: string,
    settingId: string,
    value: string | boolean,
  ) =>
    setDrafts((d) => ({
      ...d,
      [groupId]: { ...(d[groupId] ?? {}), [settingId]: value },
    }));

  const handleSave = async (groupId: string) => {
    const rows = settings[groupId] ?? [];
    const draft = drafts[groupId] ?? {};

    // Send only what actually changed.
    const changes: Record<string, string | boolean> = {};
    for (const row of rows) {
      if (!(row.id in draft) || !isEditable(row)) continue;
      const original = typeof row.value === "string" ? row.value : "";
      const next = draft[row.id];
      const same =
        typeof next === "boolean"
          ? (next ? "yes" : "no") === original
          : next === original;
      if (!same) changes[row.id] = next;
    }

    if (Object.keys(changes).length === 0) {
      toast.info("No changes to save.");
      return;
    }

    setSaving(true);
    try {
      await saveGroup(groupId, changes);
      setDrafts((d) => ({ ...d, [groupId]: {} }));
      toast.success(
        `${htmlToText(tabs.find((t) => t.id === groupId)?.label ?? groupId)} settings saved.`,
      );
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const renderField = (groupId: string, s: BackendSetting) => {
    const draft = drafts[groupId] ?? {};
    const value = currentValue(s, draft);

    if (s.type === "checkbox") {
      return (
        <div key={s.id} className="flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-slate-800">
              {htmlToText(s.label)}
            </div>
            {s.description && (
              <div className="text-slate-400">{htmlToText(s.description)}</div>
            )}
          </div>
          <Switch
            checked={typeof value === "boolean" ? value : value === "yes"}
            onCheckedChange={(val) => setField(groupId, s.id, val)}
          />
        </div>
      );
    }

    return (
      <div key={s.id} className="space-y-1.5">
        <label className="font-semibold text-slate-700">
          {htmlToText(s.label)}
        </label>
        {s.type === "textarea" ? (
          <Textarea
            rows={3}
            value={String(value)}
            onChange={(e) => setField(groupId, s.id, e.target.value)}
          />
        ) : (s.type === "select" || s.type === "radio") && s.options ? (
          <Select
            value={String(value) === "" ? EMPTY : String(value)}
            onValueChange={(val) =>
              setField(groupId, s.id, val === EMPTY ? "" : val)
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(s.options).map(([key, label]) => (
                <SelectItem key={key || EMPTY} value={key === "" ? EMPTY : key}>
                  {htmlToText(label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Input
            type={
              s.type === "number"
                ? "number"
                : s.type === "email"
                  ? "email"
                  : "text"
            }
            value={String(value)}
            onChange={(e) => setField(groupId, s.id, e.target.value)}
          />
        )}
        {(s.description || s.tip) && (
          <span className="text-[11px] text-slate-400">
            {htmlToText(s.description || s.tip)}
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6 w-full pb-12">
      <Tabs
        value={activeTab || STORE_CHANGES}
        onValueChange={setActiveTab}
        className="space-y-4 sm:space-y-6"
      >
        {/* Sticky Header + Tabs */}
        <div className="sticky top-0 z-10 -mx-3 sm:-mx-6 lg:-mx-8 px-3 sm:px-6 lg:px-8 -mt-4 sm:-mt-6 pt-4 sm:pt-6 pb-2 bg-slate-50/95 backdrop-blur-sm space-y-3">
          <div>
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-slate-900">
              WooCommerce Store Settings
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              These are your live WooCommerce settings. Changes are saved straight
              to the store.
            </p>
          </div>

          {/* Horizontal scrollable tabs container for mobile, tablet, and small screens */}
          <div className="w-full overflow-x-auto pb-1 -mx-1 px-1 sm:mx-0 sm:px-0">
          <TabsList className="bg-slate-100 p-1 inline-flex w-max min-w-full sm:min-w-0 justify-start gap-1 h-auto flex-nowrap">
            {tabs.map((g) => {
              const Icon = GROUP_ICONS[g.id] ?? Settings;
              return (
                <TabsTrigger
                  key={g.id}
                  value={g.id}
                  className="gap-1.5 text-xs shrink-0 py-2 px-3 whitespace-nowrap"
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{htmlToText(g.label)}</span>
                </TabsTrigger>
              );
            })}
            <TabsTrigger
              value={WHATSAPP_TAB}
              className="gap-1.5 text-xs shrink-0 py-2 px-3 whitespace-nowrap"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>WhatsApp</span>
            </TabsTrigger>
            <TabsTrigger
              value={INVOICE_TAB}
              className="gap-1.5 text-xs shrink-0 py-2 px-3 whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Invoice Number</span>
            </TabsTrigger>
            <TabsTrigger
              value={STORE_CHANGES}
              className="gap-1.5 text-xs shrink-0 py-2 px-3 whitespace-nowrap"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Store changes</span>
            </TabsTrigger>
          </TabsList>
          </div>
        </div>

        <TabsContent value={WHATSAPP_TAB} className="mt-0">
          <WhatsAppSettingsPanel />
        </TabsContent>

        <TabsContent value={INVOICE_TAB} className="mt-0">
          <InvoiceSettingsPanel />
        </TabsContent>

        <TabsContent value={STORE_CHANGES} className="mt-0">
          <StoreChangesPanel />
        </TabsContent>

        {tabs.map((g) => {
          const rows = (settings[g.id] ?? []).filter(isEditable);
          const readOnly = (settings[g.id] ?? []).filter(
            (s) => !isEditable(s) && !s.redacted && s.type !== "password",
          );

          return (
            <TabsContent key={g.id} value={g.id} className="space-y-6 mt-0">
              <Card>
                <CardHeader className="pb-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base font-semibold">
                      {htmlToText(g.label)}
                    </CardTitle>
                    {g.description && (
                      <CardDescription className="text-xs">
                        {htmlToText(g.description)}
                      </CardDescription>
                    )}
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleSave(g.id)}
                    disabled={saving || rows.length === 0}
                    className="gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs self-start sm:self-auto"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save {htmlToText(g.label)}</span>
                  </Button>
                </CardHeader>
                <CardContent className="pt-5 space-y-5 text-xs">
                  {rows.length === 0 ? (
                    <div className="py-6 text-center text-slate-400">
                      {settings[g.id]
                        ? "No editable settings in this group."
                        : "Loading..."}
                    </div>
                  ) : (
                    rows.map((s) => renderField(g.id, s))
                  )}

                  {readOnly.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 space-y-2">
                      <div className="font-semibold text-slate-500 uppercase tracking-wider text-[10px]">
                        Read-only in this panel
                      </div>
                      {readOnly.map((s) => (
                        <div
                          key={s.id}
                          className="flex items-center justify-between gap-4 text-slate-500"
                        >
                          <span>{htmlToText(s.label)}</span>
                          <span className="text-slate-400 truncate max-w-[50%]">
                            {Array.isArray(s.value)
                              ? s.value
                                  .map((v) => htmlToText(String(v)))
                                  .join(", ")
                              : typeof s.value === "string"
                                ? htmlToText(s.value)
                                : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          );
        })}
      </Tabs>

      {/* Floating Save Button */}
      {activeTab !== STORE_CHANGES &&
        activeTab !== INVOICE_TAB &&
        activeTab !== WHATSAPP_TAB &&
        (() => {
          const activeGroup = tabs.find((t) => t.id === activeTab);
          const rows = (settings[activeTab] ?? []).filter(isEditable);
          if (!activeGroup) return null;
          return (
            <div className="fixed bottom-6 right-6 z-40 animate-in fade-in slide-in-from-bottom-3 duration-200">
              <Button
                size="default"
                onClick={() => handleSave(activeGroup.id)}
                disabled={saving || rows.length === 0}
                className="gap-2 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs sm:text-sm px-5 py-3 rounded-full shadow-2xl shadow-red-900/40 hover:scale-105 active:scale-95 transition-all flex items-center border border-red-500/30"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Save {htmlToText(activeGroup.label)}</span>
              </Button>
            </div>
          );
        })()}
    </div>
  );
}
