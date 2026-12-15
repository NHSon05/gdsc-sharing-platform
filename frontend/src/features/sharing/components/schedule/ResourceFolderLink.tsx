import { ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useTranslation } from "@/core/i18n/i18n.context";

export function ResourceFolderLink() {
  const { t } = useTranslation();
  return (
    <a
      href="https://drive.google.com/drive/folders/1PLqhln9qRtL2FnZ8DOVRlsMWP7JBNzNK?usp=sharing"
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("sharing.composer.openResourceFolder")}
      className={buttonVariants({
        variant: "subtle",
        size: "sm",
        className: "px-2 sm:px-3",
      })}
    >
      <span className="hidden sm:inline">Google Drive</span>
      <ExternalLink aria-hidden="true" />
    </a>
  );
}
