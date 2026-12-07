import { useState } from "react";
import { Button } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { Download } from "lucide-react";

export function DownloadPdfButton({
  label,
  onDownload,
}: {
  label: string;
  onDownload: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const download = async () => {
    setLoading(true);
    try {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      onDownload();
      notifications.show({
        title: "PDF gerado",
        message: "O documento foi baixado para impressão.",
        color: "green",
      });
    } catch {
      notifications.show({
        title: "Falha ao gerar PDF",
        message: "Os dados foram preservados. Tente novamente.",
        color: "red",
      });
    } finally {
      setLoading(false);
    }
  };
  return (
    <Button
      variant="light"
      leftSection={<Download size={15} />}
      loading={loading}
      onClick={download}
    >
      {label}
    </Button>
  );
}
