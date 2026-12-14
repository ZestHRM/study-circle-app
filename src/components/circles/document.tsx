import { NativePracticeEntry } from "./practice";
import { useEffect, useState } from "react";
import { Modal, View } from "react-native";
import Pdf from "react-native-pdf";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { openCircleDocument } from "@/services/circle-document";
import type { CircleResource } from "./resources";
export function Document({
  circle,
  file,
  token,
  close,
  source = "circle",
}: {
  circle: string;
  file: CircleResource;
  token: string;
  close: () => void;
  source?: "circle" | "catalogue";
}) {
  const [path, setPath] = useState<string>(),
    [error, setError] = useState(false),
    [progress, setProgress] = useState(0),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setPath(undefined);
    setError(false);
    const download = openCircleDocument(
      token,
      circle,
      file.id,
      file.version,
      setProgress,
      source,
    );
    void download.ready
      .then((value) => {
        if (active) setPath(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      void download.close();
    };
  }, [token, circle, file.id, file.version, retry, source]);
  return (
    <Modal visible onRequestClose={close}>
      <View className="flex-1 bg-background p-4 gap-3">
        <Text>
          {file.title} · {file.uploadedByName}
        </Text>
        {error ? (
          <>
            <Text>Document unavailable. Access may have changed.</Text>
            <Button onPress={() => setRetry((n) => n + 1)}>
              <Text>Retry</Text>
            </Button>
          </>
        ) : path ? (
          <Pdf
            source={{ uri: `file://${path}`, cache: false }}
            trustAllCerts={false}
            style={{ flex: 1 }}
            onError={() => {
              setPath(undefined);
              setError(true);
            }}
          />
        ) : (
          <Text>Loading original… {Math.round(progress * 100)}%</Text>
        )}
        <NativePracticeEntry
          input={{
            source,
            id: file.id,
            circleId: source === "circle" ? Number(circle) : undefined,
          }}
        />
        <Button onPress={close}>
          <Text>Close document</Text>
        </Button>
      </View>
    </Modal>
  );
}
