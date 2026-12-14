import BlobUtil from "react-native-blob-util";
import { endpoint } from "./api-client";
// Each open owns one temporary file and an abortable transfer. Never use a shared URL cache.
export function openCircleDocument(
  token: string,
  circle: string,
  id: string,
  version: number,
  progress: (fraction: number) => void,
  source: "circle" | "catalogue" = "circle",
) {
  const path = `${BlobUtil.fs.dirs.CacheDir}/circle-private-${Date.now()}-${Math.random().toString(36).slice(2)}.pdf`;
  let closed = false;
  const remove = async () => {
    if (await BlobUtil.fs.exists(path)) await BlobUtil.fs.unlink(path);
  };
  const task = BlobUtil.config({ path, trusty: false }).fetch(
    "GET",
    endpoint(
      source === "catalogue"
        ? `/pilot/catalogue/${id}/content?version=${version}`
        : `/pilot/circles/${circle}/resources/${id}/content?version=${version}`,
    ),
    { Authorization: `Bearer ${token}`, "Cache-Control": "no-store" },
  );
  task.progress((received, total) => {
    if (!closed)
      progress(Number(total) > 0 ? Number(received) / Number(total) : 0);
  });
  const ready = task
    .then(async (response) => {
      const info = response.info();
      if (closed || info.status !== 200) {
        await remove();
        throw new Error("Document unavailable");
      }
      return path;
    })
    .catch(async (error) => {
      await remove();
      throw error;
    });
  return {
    ready,
    async close() {
      closed = true;
      await task.cancel(() => {}).catch(() => {});
      await remove();
    },
  };
}
// Only this feature's disposable files; called when entering Resources to recover after app termination.
export async function clearCircleDocuments() {
  const dir = BlobUtil.fs.dirs.CacheDir;
  for (const name of await BlobUtil.fs.ls(dir))
    if (/^circle-private-[\w.-]+\.pdf$/.test(name))
      await BlobUtil.fs.unlink(`${dir}/${name}`);
}
