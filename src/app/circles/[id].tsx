import { CircleMembership } from "@/components/circles/membership";
import { circleId } from "@/services/circles-service";
import { useLocalSearchParams } from "expo-router";
import { Text } from "@/components/ui/text";
export default function CircleScreen() {
  const id = circleId(useLocalSearchParams().id);
  return id ? <CircleMembership key={id} id={id} /> : <Text>Invalid Circle link.</Text>;
}
