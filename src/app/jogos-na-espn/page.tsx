import {
  buildChannelMetadata,
  ChannelSchedulePage,
} from "@/components/ChannelSchedulePage";

export async function generateMetadata() {
  return buildChannelMetadata("espn");
}

export default function EspnPage() {
  return <ChannelSchedulePage channelId="espn" />;
}
