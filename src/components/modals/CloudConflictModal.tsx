import { CloudDownload, CloudUpload } from "lucide-react";
import { Modal } from "../Modal";

export interface CloudConflictModalProps {
  t: (zh: string, en: string) => string;
  onResolve: (choice: "merge" | "cloud" | "cancel") => void;
}

export function CloudConflictModal({ t, onResolve }: CloudConflictModalProps) {
  const onClose = () => onResolve("cancel");
  return (
    <Modal
      t={t}
      headingId="cloud-conflict-heading"
      title={t("数据冲突", "Data conflict")}
      onClose={onClose}
    >
      <p style={{ marginBottom: 16, fontSize: 13, color: "var(--muted)", lineHeight: 1.6 }}>
        {t(
          "本地有游客数据，云端也有数据。请选择如何处理：",
          "You have local guest data and cloud data. Choose how to proceed:",
        )}
      </p>
      <div className="u-col">
        <button className="button primary" onClick={() => onResolve("merge")}>
          <CloudUpload size={16} />
          {t("增量合并到云端", "Merge to cloud")}
        </button>
        <button className="button secondary" onClick={() => onResolve("cloud")}>
          <CloudDownload size={16} />
          {t("使用云端数据", "Use cloud data")}
        </button>
        <button className="button quiet" onClick={onClose}>
          {t("取消，各自保留", "Cancel, keep both")}
        </button>
      </div>
    </Modal>
  );
}
