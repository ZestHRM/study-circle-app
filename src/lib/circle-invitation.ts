import * as SecureStore from "expo-secure-store";
import { circleId } from "@/services/circles-service";
const KEY = "studycircle.pending_circle";
export async function pendingCircle(id?: string | null) {
  if (id === null) {
    await SecureStore.deleteItemAsync(KEY);
    return;
  }
  if (id !== undefined) {
    if (circleId(id)) await SecureStore.setItemAsync(KEY, id);
    return;
  }
  return circleId(await SecureStore.getItemAsync(KEY));
}
