import {
  buildChannelMetadata,
  ChannelSchedulePage,
} from "@/components/ChannelSchedulePage";

export async function generateMetadata() {
  return buildChannelMetadata("globo");
}

export default function GloboPage() {
  return <ChannelSchedulePage channelId="globo" />;
}
