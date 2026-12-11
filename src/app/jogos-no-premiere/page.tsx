import {
  buildChannelMetadata,
  ChannelSchedulePage,
} from "@/components/ChannelSchedulePage";

export async function generateMetadata() {
  return buildChannelMetadata("premiere");
}

export default function PremierePage() {
  return <ChannelSchedulePage channelId="premiere" />;
}
