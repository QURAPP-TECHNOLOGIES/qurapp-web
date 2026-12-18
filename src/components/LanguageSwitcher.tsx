import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Check, RotateCcw } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { languages, type Language } from "@/i18n/types";

interface LanguageSwitcherProps {
  compact?: boolean;
}

const LanguageSwitcher = ({ compact = false }: LanguageSwitcherProps) => {
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);

  const handleSelect = (lang: Language) => {
    setLanguage(lang);
    setOpen(false);
  };

  const handleReset = () => {
    localStorage.removeItem("qurapp-language");
    const browserLang = navigator.language.split("-")[0] as Language;
    const supportedLang = languages.find((l) => l.code === browserLang);
    setLanguage(supportedLang ? browserLang : "en");
    setOpen(false);
  };

  const currentLang = languages.find((l) => l.code === language);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={compact ? "h-8 px-2 gap-1.5" : "gap-2"}
          aria-label={t.dashboard.shell.switchLanguageAria}
          title={t.dashboard.shell.switchLanguageAria}
        >
          <span className="text-lg leading-none" aria-hidden="true">
            {currentLang?.flag}
          </span>
          {!compact && (
            <span className="hidden sm:inline" dir="auto">
              {currentLang?.nativeName || "English"}
            </span>
          )}
          {compact && (
            <span className="hidden md:inline text-xs font-medium uppercase">
              {currentLang?.code || "en"}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[300px] overflow-y-auto w-56">
        {languages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => handleSelect(lang.code)}
            className="flex items-center justify-between cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span aria-hidden="true">{lang.flag}</span>
              <span dir="auto">{lang.nativeName}</span>
              <span className="text-muted-foreground text-xs">({lang.name})</span>
            </span>
            {language === lang.code && <Check className="h-4 w-4 text-primary shrink-0" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleReset}
          className="flex items-center gap-2 cursor-pointer text-muted-foreground"
        >
          <RotateCcw className="h-4 w-4 shrink-0" />
          <span>{t.dashboard.shell.resetLanguageDefault}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default LanguageSwitcher;
