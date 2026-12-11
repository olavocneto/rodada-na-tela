import {
  buildChannelMetadata,
  ChannelSchedulePage,
} from "@/components/ChannelSchedulePage";

export async function generateMetadata() {
  return buildChannelMetadata("prime-video");
}

export default function PrimeVideoPage() {
  return <ChannelSchedulePage channelId="prime-video" />;
}
