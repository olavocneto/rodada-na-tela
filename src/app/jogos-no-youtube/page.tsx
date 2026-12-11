import {
  buildChannelMetadata,
  ChannelSchedulePage,
} from "@/components/ChannelSchedulePage";

export async function generateMetadata() {
  return buildChannelMetadata("youtube");
}

export default function YoutubePage() {
  return <ChannelSchedulePage channelId="youtube" />;
}
